/* zcode-workflow
name: revloop-router
description: Thin ZCode model router for the RevLoop core bridge. It contains no review or completion logic.
args:
  requirement:
    type: string
    description: Required outcome and acceptance criteria.
    required: true
  workspace:
    type: string
    description: Absolute target repository path; launch from that repository.
    required: true
  runID:
    type: string
    description: Existing run ID returned by MCP revloop_start (ensures the HTTP bridge endpoint is live).
    required: false
*/

// TEMPLATE: replace __MODEL_A__, __MODEL_B__, and __BRIDGE_PATH__ with JSON-safe
// string literals before submission. Business rules live in @revloop/core.
interface StartResult { runID: string; status: string; existing: boolean }
interface ActionResult { runID: string; requestId: string; role: "a" | "b"; model: { providerID: string; modelID: string }; label: string; promptPath: string }
interface NextResult { runID: string; status: string; phase: string; round: number; action: ActionResult | null }
interface SubmitResult { accepted: true; requestId: string; next?: NextResult }

const requirement = typeof args.requirement === "string" ? args.requirement.trim() : "";
const workspace = typeof args.workspace === "string" ? args.workspace.trim() : "";
const providedRunID = typeof args.runID === "string" ? args.runID.trim() : "";
if (!requirement || !workspace) return { status: "configuration_error", message: "requirement and workspace are required" };

const bridge = "__BRIDGE_PATH__";
const a = agent("RevLoop A", {
  model: "__MODEL_A__",
  system: "You are RevLoop builder A. Follow the prompt file exactly. Return only the requested JSON. Never modify files in the repository workspace; write only the explicitly requested response path outside the workspace.",
});
const b = agent("RevLoop B", {
  model: "__MODEL_B__",
  system: "You are RevLoop reviewer B. Follow the prompt file exactly. Return only the requested JSON. Never modify files in the repository workspace; write only the explicitly requested response path outside the workspace.",
});

let runID = providedRunID;
if (!runID) {
  phase("启动 RevLoop 核心");
  const startRaw = await world.run("node", [
    bridge, "start", "--requirement", requirement, "--workspace", workspace,
    "--a-model", "__MODEL_A__", "--b-model", "__MODEL_B__",
  ], { timeoutMs: 30_000, output: { tail: 16_384 } });
  if (startRaw.exitCode !== 0) return { status: "configuration_error", message: startRaw.stderr || startRaw.stdout };
  const started = JSON.parse(startRaw.stdout) as StartResult;
  runID = started.runID;
}

const terminal = new Set(["completed", "completed_with_low_issues", "needs_human", "cancelled", "budget_exceeded", "failed"]);
let last: NextResult | null = null;
let idleWaitMs = 0;
let activeActions = 0;
// Exceed default verification budgets (e.g. typecheck + test = 2 x 120s = 240s, or 300s+ custom runs).
const WAIT_STEP_MS = 25_000;
const MAX_IDLE_WAIT_MS = 600_000;
const MAX_ACTIVE_ACTIONS = 200;

while (activeActions < MAX_ACTIVE_ACTIONS) {
  if (!last || (!terminal.has(last.status) && !last.action)) {
    phase("等待核心下一步动作");
    const nextRaw = await world.run("node", [
      bridge, "next", "--workspace", workspace, "--run-id", runID, "--wait-ms", String(WAIT_STEP_MS),
    ], { timeoutMs: WAIT_STEP_MS + 15_000, output: { tail: 65_536 } });
    if (nextRaw.exitCode !== 0) return { status: "bridge_error", runID, message: nextRaw.stderr || nextRaw.stdout };
    last = JSON.parse(nextRaw.stdout) as NextResult;
  }

  if (terminal.has(last.status)) break;
  const action = last.action;
  if (!action) {
    idleWaitMs += WAIT_STEP_MS;
    if (idleWaitMs >= MAX_IDLE_WAIT_MS) {
      return { status: "bridge_timeout", runID, message: `Timed out waiting ${MAX_IDLE_WAIT_MS}ms for next core action` };
    }
    continue;
  }

  idleWaitMs = 0;
  activeActions += 1;
  phase(`路由模型调用 (${action.label})`);

  // Store response next to the private prompt file under ~/.revloop/runs/<runID>/pending/, never inside workspace.
  const responsePath = action.promptPath.replace(/\.txt$/, ".response.json");
  const caller = action.role === "a" ? a : b;
  await caller.ask(
    `Read the exact system and prompt instructions from ${action.promptPath} and follow them verbatim.\n` +
    `Write your exact JSON response to ${responsePath}. ` +
    "Do not wrap it in Markdown fences. Do not modify any file inside the target workspace.",
  );
  const submitRaw = await world.run("node", [
    bridge, "submit", "--workspace", workspace, "--run-id", runID, "--request-id", action.requestId,
    "--file", responsePath, "--wait-ms", String(WAIT_STEP_MS),
  ], { timeoutMs: WAIT_STEP_MS + 15_000, output: { tail: 65_536 } });
  if (submitRaw.exitCode !== 0) return { status: "bridge_error", runID, message: submitRaw.stderr || submitRaw.stdout };
  const submitted = JSON.parse(submitRaw.stdout) as SubmitResult;
  last = submitted.next ?? null;
}

return {
  status: last?.status ?? "unknown",
  runID,
  message: last?.status === "completed" || last?.status === "completed_with_low_issues"
    ? "RevLoop core completed. See the persisted report."
    : "RevLoop core stopped; inspect the persisted report and unresolved issues.",
};

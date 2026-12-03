---
description: Run RevLoop core with two host-configured models through a thin ZCode router.
argument-hint: <requirement> | <workspace> | <model-a> | <model-b>
---

# RevLoop

Collect exactly these inputs before doing any work:

1. `requirement`: outcome and acceptance criteria.
2. `workspace`: absolute target repository path.
3. `model-a`: implementation/adjudication model.
4. `model-b`: independent review model.

Both model values must come from the current session's `ListModels` result. Use exact IDs, preferably `providerId/modelId`. Do not guess IDs, hardcode a local model, switch providers, or configure another API key.

## Preconditions

- The RevLoop MCP server must be loaded. Its tools are `revloop_start`, `revloop_status`, `revloop_submit`, and `revloop_cancel`.
- Dynamic workflow tools must be available for runtime A/B model routing. If they are unavailable, tell the user to start a new message with `/workflow`, then stop. Do not replace RevLoop with an ordinary Agent conversation.
- Launch from `workspace`; the bridge and core validate the actual working directory.

## Run

1. Call the MCP tool `revloop_start` with `requirement`, `workspace`, `aModel`, and `bModel` first. This persists the queued run, starts the authenticated loopback HTTP bridge for `workspace`, and returns `runID`.
2. Locate `workflows/revloop-router.dwf.ts` inside the installed `revloop` plugin.
3. Create a draft copy. Replace each complete quoted placeholder with a JSON-safe string literal:
   - `"__MODEL_A__"` → `JSON.stringify(model-a)`
   - `"__MODEL_B__"` → `JSON.stringify(model-b)`
   - `"__BRIDGE_PATH__"` → `JSON.stringify(absolute path to packages/zcode/dist/bridge.js)`
4. Verify no `__MODEL_A__`, `__MODEL_B__`, or `__BRIDGE_PATH__` placeholder remains.
5. Submit the draft path to `CreateWorkflow` with `requirement`, `workspace`, and `runID` args.
6. The thin router only transports model calls via `/progress`, `/action`, and `/submit`. `@revloop/core` owns Plan/Dev state, IssueLedger, coverage, sandbox patch application, verification, budget, and terminal reports.
7. After completion, report the core status, run ID, report path, unresolved issues, and whether human action is required. Never turn a failed or unrun gate into a pass.

The router template is `unvalidated` until it is compiled in the user's enabled workflow session. Compilation and run confirmation happen there.

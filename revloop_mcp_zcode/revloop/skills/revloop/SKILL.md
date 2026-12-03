---
name: revloop
description: Use for two-model Plan/Dev loops with independent review, durable issue tracking, isolated patch verification, and root-cause handoff.
---

# RevLoop

RevLoop is a host-independent core with thin host adapters. The core, not the skill or workflow, owns state transitions and quality gates.

## Required inputs

Collect `requirement`, absolute `workspace`, `model-a`, and `model-b`. Both models must be exact IDs returned by the current session's `ListModels`. Do not invent IDs, add credentials, or change providers.

## Core guarantees

- Plan and Dev have separate round counters and issue namespaces.
- Every review receives the requirement, approved plan, source context, cumulative patch, durable IssueLedger, and verification log.
- B uses durable ledger IDs for recurrence and resolution; every resolution claim requires evidence.
- Re-reporting a closed or rejected issue reopens it for adjudication.
- Severity changes are historical and evidence-backed; blocking-to-low downgrades require human escalation.
- Dev patches are applied only in an isolated sandbox/worktree. Tests run against the patched sandbox, never the original workspace.
- A passing verifier closes verification issues; B cannot close them by omission.
- All terminal states produce a persisted report, artifact manifest, status event, and done event.

## Host routing

The ZCode MCP server exposes `revloop_start`, `revloop_status`, `revloop_submit`, and `revloop_cancel`. The thin workflow in `workflows/revloop-router.dwf.ts` only routes model calls through the bridge; it contains no review, ledger, or completion logic.

The template contains `"__MODEL_A__"`, `"__MODEL_B__"`, and `"__BRIDGE_PATH__"` placeholders. Render a draft with JSON-safe string literals before submission. The template remains `unvalidated` until an enabled `/workflow` session compiles it.

If dynamic workflow tools are unavailable, stop and ask the user to start a new message with `/workflow`. Do not replace the core with an ordinary Agent conversation.

## Completion and handoff

`completed` means complete declared coverage, no unresolved high/medium issues, and passing verification in the patched sandbox. `completed_with_low_issues` is not a clean pass. `needs_human`, `failed`, `cancelled`, and `budget_exceeded` must be reported honestly with the persisted report path.

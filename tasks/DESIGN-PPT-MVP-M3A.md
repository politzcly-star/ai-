# Task Packet: DESIGN-PPT-MVP-M3A

Task ID: `DESIGN-PPT-MVP-M3A`

Parent Contract: `DESIGN-PPT-MVP-P1-2026-07-10`; prerequisites through M2B
accepted at `6b2eab9`.

## Goal

Add the internal Design Run v1 transport for PPT generation without replacing
or changing the legacy `POST /api/projects/:id/ppt-agent` contract. A client
can start a project-owned PPT generate run, consume structured SSE events,
query cancellation, and cancel before persistence/charging. M3B will consume
this API in the Studio UI.

## Risk

High: asynchronous public API, SSE lifecycle, cancellation, project files,
and paid generation. S4 milestone. No database schema or production action.

Allow Dirty Worktree: NO

## Allowed Files

- `apps/daemon/src/ai/routes/design-run-route.ts` (new)
- `apps/daemon/src/ai/tasks/design-run-store.ts` (new, in-memory only)
- `apps/daemon/src/ai/services/ppt-design-run-service.ts` (new)
- `apps/daemon/src/ai/routes/ppt-agent-route.ts` (only to reuse the existing
  generation service while preserving the legacy HTTP contract exactly)
- `apps/daemon/src/server.ts` (registration only)
- `apps/daemon/tests/design-run-route.test.ts` (new)
- `apps/daemon/tests/ppt-agent-route.test.ts` (only legacy compatibility)
- `audits/DESIGN-PPT-MVP-M3A-gate-report.md`
- `docs/design-mvp-ppt-m3a-design-run-notes.md`

## Forbidden Files and Actions

- No DB/schema/DDL/migration, generic artifact routes, M2B revision behavior,
  frontend, auth/origin/points/refund implementation, packages, lockfiles,
  deployment, production/remote access, secrets, `.env`, `.od/**`,
  `.tmp/**`, or `.codex/**`.
- Do not change the legacy PPT endpoint path, request/response fields, status
  codes, Chinese error messages, billing timing, artifact cleanup, or auth /
  ownership behavior.
- Do not persist run state to DB or files. Runs may be lost on daemon restart.
- Do not expose model raw output, prompt content, API config, token, stack,
  or internal error details in SSE payloads.

## New API Contract

- `POST /api/projects/:id/design-runs` accepts only
  `{ agentId: "ppt", action: "generate", prompt: string }`; ownership uses
  the existing project lookup. Return `202 { runId, status: "created" }`.
- `GET /api/design-runs/:runId/events` requires the same run owner and emits
  `text/event-stream` structured `WorkflowEvent` JSON. Event sequence is
  monotonic, replayable from the in-memory history, includes one terminal
  `completed`, `failed`, or `cancelled` event, and uses no model raw output.
- `POST /api/design-runs/:runId/cancel` requires the same owner. It is
  idempotent and returns the current/cancelled state.
- Generate events use safe stages: `created`, `brief_analyzed`,
  `outline_planned`, `slides_planned`, `rendered`, `quality_checked`,
  `persisted`, then terminal state.
- Cancellation before persistence produces no new artifact/revision or charge.
  If a provider cannot be physically aborted, no later persist or consume may
  occur after cancellation is observed.
- The service uses the existing PPT provider, artifact, revision, and billing
  adapters with the same `costPerCall` semantics as the legacy endpoint.

## Required Tests

- 401/cross-owner/nonexistent-project guards for start, SSE, and cancel.
- Contract validation rejects unsupported agent/action/empty prompt.
- Event stream emits monotonic safe stages and exactly one terminal event;
  reconnect/replay does not rerun business work.
- Successful run returns PPT artifacts plus initial revision and one charge.
- Insufficient points, provider failure, cancellation before persistence, and
  post-write consume race leave no retained new artifacts/revision or charge.
- Existing legacy route compatibility tests remain green byte-for-byte in
  response behavior.

## Minimum Checks

```powershell
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/design-run-route.test.ts tests/ppt-agent-route.test.ts tests/ppt-agent-revision.test.ts tests/ppt-revision-store.test.ts tests/ppt-billing.test.ts tests/ppt-workflow.test.ts
corepack pnpm --dir apps/daemon exec tsc -p tsconfig.json --noEmit --pretty false
git diff --check 6b2eab9...HEAD
git diff --name-only 6b2eab9...HEAD
```

## Gate Evidence

Record scope, direct dependency/`rg` compensation for unavailable CodeGraph,
event safety and replay proof, cancellation/billing cleanup proof, focused
checks, Luna review, parent decision, skipped checks, and residual risk.

## Rollback

Revert commits after `6b2eab9` on `feature/design-mvp-ppt`; never alter
`main` or checkpoint `55925afb174948229bceba5c9e202c88e3bbd393`.

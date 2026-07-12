# Task Packet: DESIGN-PPT-MVP-O1B

Status: `FROZEN - Human GO received 2026-07-12`

Parent contracts: `D:\ai淘龙\docs\ai-platform-architecture.md`, `D:\ai淘龙\docs\agent-observability-contract.md`, `D:\ai淘龙\docs\ppt-mvp-delivery-plan-v2.md`.

Prerequisite: O1-A GO at `8301e0f0d28f38aa05c8ac04a922c1a1922f4050`. HARNESS-56 project adoption is recorded at `D:\ai淘龙\docs\harness-capability-layer-adoption.md`.

## Classification and route

- S-level: `S3` hidden acceptance/boundary risk within the S4 PPT MVP roadmap.
- Route: `review_gated` + local `database_route`; formal Packet/Gate evidence continues from O1-A.
- Execution: one `terra_worker` implementation owner, then one read-only `luna_verifier`; root owns scope and final acceptance.
- Human GO covers local planning, source implementation, test-database migration, focused repair, and read-only review. It does not authorize production/remote database mutation, deployment/restart, secrets, paid calls, or external telemetry egress.

Allow Dirty Worktree: NO. Frozen baseline is clean `8301e0f`.

## Goal

Add the O1-B production-protection and unified audit adapter around PPT Design Run v1:

1. safe `traceId` / `spanId` propagation and an `AuditEventPort` with the frozen event taxonomy;
2. prompt/page/attachment boundaries appropriate to the current prompt-only PPT start API;
3. single-user one-active-PPT-run and single-project one-active-write-run protection in the current single-daemon SQLite model;
4. structured JSON audit logs plus local append-only audit metadata, with Langfuse adapter reserved and external forwarding disabled;
5. safe model/billing/artifact/lifecycle/boundary evidence including available token/cost metadata, without storing prompt/model output;
6. terminal run/event retention policy of 90 days and documented JSON-log retention policy of 30 days.

## Frozen assumptions

- `agent_runs` / `agent_run_events`: 90-day retention for terminal records; no deletion of active runs.
- structured JSON logs: operator retention contract 30 days; this Packet does not create a log backend.
- Langfuse: only a disabled-by-default adapter seam; no network call or config read/write.
- concurrency: one active PPT run per user and one active write run per project.
- current start API has no attachments and no explicit page-count field. Reject any additive attachment field; constrain prompt length before work; enforce generated slide count before persistence/charge using the current PPT delivery result.

## Allowed modifications

- `apps/daemon/src/db.ts`: only additive agent-run/event audit columns, narrow DAO/retention/concurrency helpers, and idempotent compatibility migration for the two O1 tables.
- `apps/daemon/src/ai/shared/audit/**` (new): taxonomy, safe metadata validation, `AuditEventPort`, structured JSON sink, disabled Langfuse adapter.
- `apps/daemon/src/ai/tasks/design-run-store.ts`: protected create/append/audit/retention integration.
- `apps/daemon/src/ai/routes/design-run-route.ts`: boundary validation, conflict mapping, trace propagation, safe audit calls; legacy routes unchanged.
- `apps/daemon/src/ai/services/ppt-design-run-service.ts`: safe step spans and pre-persistence slide-count/model/billing/artifact audit hooks only.
- focused tests: new `apps/daemon/tests/design-run-protection.test.ts`, new `apps/daemon/tests/agent-audit.test.ts`, and narrowly necessary edits to `design-run-persistence.test.ts`, `design-run-route.test.ts`, and existing PPT billing/workflow tests.
- `docs/design-mvp-ppt-o1b-protection-notes.md`, `audits/DESIGN-PPT-MVP-O1B-gate-report.md`, this Packet.

## Forbidden modifications/actions

- No changes to auth/origin/project ownership, points/refund semantics, project-file safety, artifact_versions, admin_audit_log, usage_logs, generic artifact routes, legacy `POST /ppt-agent`, revision product behavior, frontend, packages/contracts, manifests/lockfile, deployment or production config.
- No raw prompt, model output, file content, stack, credential/config/token/cookie/key persistence or logging.
- No Langfuse network call, environment/config read, external egress, Redis/PostgreSQL/queue/worker, production DB operation, deploy/restart, remote access, or secret read.
- No retention deletion against a real/production database; tests use isolated local databases only.

## Input, output, and safety contract

- Existing `{ agentId: "ppt", action: "generate", prompt, ticketId? }` remains valid.
- Prompt: trim, require non-empty, maximum 20,000 UTF-16 code units and 64 KiB UTF-8. Unknown/attachment fields remain rejected.
- Slides: successful delivery must contain 1–40 slides before persistence; violation fails with no artifact/revision/charge.
- Same ticket retains O1-A idempotency and returns the existing run even while concurrency is occupied.
- A different ticket blocked by user/project concurrency returns safe `409`, performs no provider/artifact/revision/billing work, and records a safe boundary decision without prompt content.
- SSE `WorkflowEvent` field shape stays compatible. Audit records/logs are not sent through SSE.
- Structured audit metadata is allowlisted and JSON-serializable; failure to write optional JSON/Langfuse sinks must not break the SQLite system of record or charge twice.

## Event taxonomy

Minimum categories: `lifecycle`, `boundary`, `sop`, `tool_permission`, `model_call`, `artifact`, `billing`.

Required O1-B evidence:

- lifecycle: create/start/terminal/interrupted;
- boundary: input accepted/rejected, user/project concurrency accepted/rejected, slide-count accepted/rejected;
- sop: versioned PPT generate SOP decision;
- tool_permission: provider, artifact writer, and billing adapter decisions without secrets;
- model_call: provider/model identity when configured, prompt pack reference when available, input chars/bytes, nullable input/output/cached token counts, duration, success/failure; no prompt text;
- artifact and billing: safe reference/count/points cost and decisions.

Every event has `runId`, monotonic sequence, category, eventName, decision, `traceId`, `spanId`, optional `parentSpanId`, timestamp, safe metadata, and optional duration/token/cost deltas.

## Acceptance

- Additive/idempotent migration works for a fresh test DB and an O1-A-shaped DB; existing protected tables are unchanged.
- Audit events are append-only, strictly sequenced, taxonomy-valid, safe-metadata-only, and replayable after DB reopen.
- Prompt byte/char, unknown attachment, generated slide count, user concurrency, and project concurrency failures cause no provider call where preflightable, no retained artifact/revision, and no charge.
- Same ticket retry remains idempotent and is not rejected by its own active run.
- Terminal runs older than 90 days are deleted with their events in isolated tests; active/recent runs remain. No production cleanup is executed.
- JSON logger emits one-line parseable safe objects; disabled Langfuse adapter performs no egress.
- Legacy PPT, revision, billing cleanup, Design Run SSE/replay/cancel, O1-A management queries and interrupted reconciliation remain green.
- No P0/P1 remains after independent read-only review.

## Verification

```powershell
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/agent-audit.test.ts tests/design-run-protection.test.ts tests/design-run-persistence.test.ts tests/design-run-route.test.ts tests/ppt-agent-route.test.ts tests/ppt-agent-revision.test.ts tests/ppt-revision-store.test.ts tests/ppt-billing.test.ts tests/ppt-workflow.test.ts
corepack pnpm --dir apps/daemon exec tsc -p tsconfig.json --noEmit --pretty false
git diff --check 8301e0f0d28f38aa05c8ac04a922c1a1922f4050...HEAD
git diff --name-only 8301e0f0d28f38aa05c8ac04a922c1a1922f4050...HEAD
```

CodeGraph is used only if a usable index exists; otherwise record `rg` + file tree + test-entry manual impact compensation.

## Stop conditions and rollback

Stop only for a material contract/authority expansion, unsafe verification, or the same concrete blocker after three focused repairs. Roll back O1-B commits on `feature/design-mvp-ppt`; do not modify main or old checkpoints. Production migration/deploy remains a separate Human boundary.

# Task Packet: DESIGN-PPT-MVP-O1A

Parent contracts: `D:\ai淘龙\docs\ai-platform-architecture.md`, `D:\ai淘龙\docs\agent-observability-contract.md`, and `D:\ai淘龙\docs\ppt-mvp-delivery-plan-v2.md`.

Prerequisite: M3A is GO at `30a8bc5d7cc2ff4b32acef3c12675b82677936a0`. Human GO on 2026-07-12 authorizes this local source migration and test work; it does not authorize production database access, deployment, restart, or remote mutation.

## Goal

- Replace the volatile Design Run v1 store with SQLite-backed `agent_runs` and append-only `agent_run_events`.
- Add owner-scoped run lookup, safe event replay, `ticketId` idempotency for PPT generate, and daemon-start reconciliation of incomplete runs to `interrupted`.
- Preserve M3A and legacy PPT request/response, auth/ownership, artifact, billing, file-safety, and cancellation-before-persistence semantics.

Risk: **heavy / S3** — database DDL/migration, ownership-bound state transitions, paid-run idempotency, and restart recovery.

Allow Dirty Worktree: NO (the pre-existing Task Packet commit is allowed).

## Allowed reads

- `AGENTS.md`; the three parent contracts above; M3A Task Packet and Gate Report.
- `apps/daemon/src/db.ts`, auth/project/billing/PPT route/service/store modules, Langfuse/redaction boundaries, and their directly related tests.
- `apps/daemon/scripts/**`, package scripts, and migration/test configuration required to run the listed checks.

## Allowed modifications

- `apps/daemon/src/db.ts` — only new `agent_runs` / `agent_run_events` DDL and narrow typed DAO helpers.
- `apps/daemon/src/ai/tasks/design-run-store.ts` or a focused replacement under `apps/daemon/src/ai/tasks/**`.
- `apps/daemon/src/ai/routes/design-run-route.ts` and `apps/daemon/src/server.ts` only for persisted-store composition and additive owner-scoped management query registration.
- `apps/daemon/src/ai/services/ppt-design-run-service.ts` only for ticket/trace metadata propagation; no billing-rule change.
- `apps/daemon/tests/design-run-route.test.ts`, new `apps/daemon/tests/design-run-persistence.test.ts`, and narrowly necessary existing PPT route/billing tests.
- `tasks/DESIGN-PPT-MVP-O1A.md`, `audits/DESIGN-PPT-MVP-O1A-gate-report.md`, `docs/design-mvp-ppt-o1a-observability-notes.md`.

## Forbidden modifications/actions

- Existing `admin_audit_log`, `usage_logs`, `artifact_versions`, points/refund, auth/origin/ownership implementation, project-file safety, generic artifacts, provider credentials, package manifests/lockfile, deployment, production configuration, remote access.
- Raw prompt/output persistence, secret/token/cookie/key reads, Langfuse configuration changes, production DB read/write, deploy/restart.
- M3B frontend, revision product behavior, queue/Redis/PostgreSQL introduction, retention deletion jobs, and O1-B limits/locks/tool-policy work.

## Contract

Input: existing PPT Design Run start body plus optional additive `ticketId`; owner identity is resolved by existing project lookup. A generated server ticket is returned when absent.

Output: existing safe SSE `WorkflowEvent` shape stays unchanged. Additive owner-scoped management reads may expose only run IDs, status/stage, ticket/trace IDs, timestamps, and safe event metadata—never raw prompt, model output, configuration, token, stack, or unrestricted user data.

Side effects: start atomically creates/reuses a run by `(agentId, projectId, action, ticketId)`; events are append-only by `(runId, sequence)`; daemon startup converts every non-terminal run to one `interrupted` terminal state/event without re-running, persisting artifacts, or charging.

## Acceptance criteria

- Given the same owner/project/action/ticket retry, when start is repeated before or after terminal completion, then it returns the same run and business generation/charge happens once.
- Given a persisted run, when SSE reconnects or a management read follows a process-local store recreation, then events replay in strict sequence and no business work reruns.
- Given a run from a different user or missing run, when querying events, cancelling, or management lookup, then existing owner-safe 401/404 behavior remains.
- Given a daemon restart with created/running run, when reconciliation executes, then exactly one `interrupted` terminal event is appended; completed/failed/cancelled runs are unchanged.
- Given the legacy PPT endpoint and M3A cancellation/billing failure paths, when focused regression tests run, then their prior contract and no-retained-artifact/no-charge guarantees remain.
- Given migrated empty and existing test databases, when schema initialization runs repeatedly, then it is idempotent and does not alter existing audit/usage/artifact tables.

## CodeGraph / manual impact

Run CodeGraph only if installed with a usable index. Otherwise record `SKIPPED` and manually trace: `server.ts -> registerDesignRunRoute -> store/service -> db.ts`, event/SSE callers, and PPT billing/artifact cleanup tests.

Impact symbols: `registerDesignRunRoute`, `DesignRunStore`, `createPptDesignRunService`, `getProject`, `agent_runs`, `agent_run_events`.

## Minimum checks

```powershell
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/design-run-persistence.test.ts tests/design-run-route.test.ts tests/ppt-agent-route.test.ts tests/ppt-agent-revision.test.ts tests/ppt-revision-store.test.ts tests/ppt-billing.test.ts tests/ppt-workflow.test.ts
corepack pnpm --dir apps/daemon exec tsc -p tsconfig.json --noEmit --pretty false
git diff --check 30a8bc5d7cc2ff4b32acef3c12675b82677936a0...HEAD
git diff --name-only 30a8bc5d7cc2ff4b32acef3c12675b82677936a0...HEAD
```

## Gate report and review

Record Scope, CodeGraph/manual compensation, TDD red/green evidence, Local, Security, DB-migration, and Review gates in `audits/DESIGN-PPT-MVP-O1A-gate-report.md`. Independent read-only review must happen after Scope and Local Gates pass. Parent makes final GO/No-Go.

## Rollback

Revert O1A commits on `feature/design-mvp-ppt`. The migration must be additive/idempotent and have a documented down procedure for a local/staging database; no production migration or data deletion is part of this packet.

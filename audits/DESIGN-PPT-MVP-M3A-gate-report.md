# DESIGN-PPT-MVP-M3A Gate Report

## Scope

- Base: `6b2eab9` (`docs: record M2B review acceptance`)
- Worktree: `D:\taolong-ai-worktrees\design-mvp-ppt`
- Branch: `feature/design-mvp-ppt`
- Task allowlist only: daemon Design Run route/store/service, PPT route,
  server registration, route tests, and this packet documentation.
- No schema, migration, generic artifact route, frontend, package, lockfile,
  deployment, remote, secret, or runtime-data change.

## Dependency and impact evidence

CodeGraph is unavailable in this worktree (no `codegraph` executable and no
`.codegraph` index). Manual `rg`/direct-file compensation traced:

- `server.ts` registers the legacy PPT route and is the only server change.
- `ppt-agent-route.ts` owns the legacy generate sequence and existing response
  messages.
- `ppt-workflow.ts`, `ppt-artifact-store.ts`, `ppt-revision-store.ts`, and
  `ppt-billing.ts` supply the reused provider, write, revision, and billing
  adapters.
- `ppt-agent-route.test.ts`, revision-store, billing, and workflow tests cover
  the legacy and adapter contracts affected by the extraction.

## Transport and safety evidence

- The in-memory store keeps monotonic event history and replays it on SSE
  reconnect without starting the service again.
- Events are restricted to safe stage/kind metadata; no prompt, raw output,
  configuration, token, stack, or internal error payload is serialized.
- Route tests cover start/SSE/cancel 401, cross-owner, and nonexistent
  resources; strict start input validation; replay; exactly one terminal event;
  provider failure; and insufficient-points failure.
- The service checks cancellation after provider work and immediately before
  the persistence boundary. A pre-persistence cancellation test proves no
  artifact, revision, or consume transaction is retained.
- The post-write consume-race test proves artifact and initial-revision cleanup
  with no charge when billing fails after writes.
- Existing legacy route tests retain the exact Chinese validation/configuration
  response messages and response behaviour.

## Checks

Passed:

```powershell
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/design-run-route.test.ts tests/ppt-agent-route.test.ts tests/ppt-agent-revision.test.ts tests/ppt-revision-store.test.ts tests/ppt-billing.test.ts tests/ppt-workflow.test.ts
corepack pnpm --dir apps/daemon exec tsc -p tsconfig.json --noEmit --pretty false
git diff --check
```

The focused Vitest command passed 6 files / 39 tests. Existing test harness
stderr includes its known backup scheduler-after-database-close messages; the
command still exited successfully and no M3A test failed.

The packet's base-relative diff checks passed:

```powershell
git diff --check 6b2eab9...HEAD
git diff --name-only 6b2eab9...HEAD
```

The name list contains the eight implementation/gate files above plus
`tasks/DESIGN-PPT-MVP-M3A.md`. That task packet was already present in commit
`c214137` before this worker began (the implementation commit is `ca671de`),
and was not modified by this delivery.

## Skips and residual risk

- CodeGraph Gate skipped: executable/index unavailable; manual dependency
  tracing above compensates.
- `corepack pnpm guard` was attempted and failed on pre-existing residual
  JavaScript files (`apps/daemon/esbuild.build.mjs`, service-worker files, and
  `evals/ppt-agent/*.mjs`) outside this packet's allowlist. The M3A files did
  not add a JavaScript file; no out-of-scope guard remediation was performed.
- Luna review: GO after independent read-only review of the exact worktree and
  `6b2eab9..07c1082`; no P0-P2 finding. It confirmed owner guards, safe
  monotonic replay, single terminal events, cancellation/billing cleanup,
  registration, and legacy compatibility.
- Run history is intentionally volatile across daemon restart. A provider call
  cannot be physically aborted by this transport; cancellation prevents all
  later persistence and billing once observed before the commit boundary.

## Parent Decision

GO. M3A is accepted; M3B may consume only the Design Run v1 and project-owned
PPT revision APIs.

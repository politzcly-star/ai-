# DESIGN-PPT-MVP-M2B Gate Report

## Scope and preconditions

- Worktree verified as `D:/taolong-ai-worktrees/design-mvp-ppt`.
- Branch: `feature/design-mvp-ppt`; baseline prerequisite: `c89ffb2`.
- Worktree was clean before implementation.
- Changed files are limited to the Task Packet allowlist. The new revision
  store is under an ignored `artifacts/` directory and must be force-added to
  the commit; it is nevertheless explicitly task-authorized.
- `git diff --name-only c89ffb2...HEAD` also reports
  `tasks/DESIGN-PPT-MVP-M2B.md`; it was the pre-existing task-packet commit
  `8a1ecdb`, present before this implementation. It was not modified here.
- No DDL, migration, schema change, generic artifact route, frontend, server,
  auth/origin, points/refund implementation, deployment, remote, or secret
  surface was changed.

## Manual dependency / CodeGraph compensation

The repository has no `scripts/codegraph-gate.ps1` and no local CodeGraph gate
script. Direct source inspection and `rg` traced:

`server.ts` -> `registerPptAgentRoute` -> PPT workflow, artifact store, billing
port, and existing `artifact_versions` helpers. The new route reuses the same
authenticated `getProject(db, projectId, userId)` ownership lookup and
`createPptBillingPort` preflight/post-artifact consume semantics. The new
revision store uses only existing artifact-version writes plus the narrowly
scoped delete helper.

## Frozen billing proof

- Legacy generation writes its initial snapshot before its existing post-write
  consume call.
- Revision preflights `costPerCall`, writes PPTX and preview, stores a new
  snapshot, and then invokes the same billing port with unchanged metadata
  shape and description.
- Snapshot failure and consume-race route tests prove no retained new files,
  no retained just-created version, and no additional consume transaction.
- Rollback appends a historical snapshot version without rendering or a charge.

## P1 repair after `95535f0`

- Revision now invokes the configured existing text provider with the selected
  source slide and instruction. A valid provider result must be exactly one
  `SlideSpecSlide`; only the selected snapshot entry is replaced. The
  deterministic edit remains only for provider-disabled or no-result cases.
- The route preserves all prior `POST /ppt-agent` user-visible response
  strings from `c89ffb2`; new revision-endpoint strings remain additive.
- Added focused pure and route coverage proving provider invocation, selected
  slide-only replacement, stable IDs/unselected objects, rejection of malformed
  provider output, and the restored legacy strings.

## Local checks

- PASS: `corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/ppt-agent-revision.test.ts tests/ppt-agent-route.test.ts tests/ppt-revision-store.test.ts tests/ppt-billing.test.ts tests/ppt-agent-prompt-packs.test.ts tests/ppt-workflow.test.ts`
  - 6 files, 41 tests passed.
- PASS: `corepack pnpm --dir apps/daemon exec tsc -p tsconfig.json --noEmit --pretty false`
- PASS: `git diff --check c89ffb2...HEAD`
- PASS WITH DOCUMENTED BASELINE ITEM: `git diff --name-only c89ffb2...HEAD`
  reports the ten committed implementation/gate-note files plus the
  pre-existing task packet noted above.

## Review and decision

- Luna review: GO after read-only verification of the exact worktree and
  `c89ffb2..ca32fdf`. No P0/P1 finding. It confirmed provider-backed selected
  slide replacement, stable IDs and unselected-object preservation, restored
  legacy error strings, same-price billing/cleanup, ownership isolation,
  rollback-without-charge/model, and no schema change.
- Parent Go/No-Go: GO. M2B is accepted. M3 may consume only the project-owned
  PPT revision API; it must not expose generic artifact routes.

## Skipped checks and residual risk

- Full daemon/web suites were not run: task packet specifies the focused daemon
  regression set and this task does not change web code.
- PPTX visual smoke and manual PowerPoint/WPS opening were not run: the route
  test uses delivery mocks and this milestone owns backend revision semantics.
- Existing test harness logs backup-scheduler database-close warnings after
  route tests; the focused suite still passed and this change does not touch
  scheduler or backup code.
- Provider output is validated structurally in the backend test boundary; a
  live configured provider was not called during tests.

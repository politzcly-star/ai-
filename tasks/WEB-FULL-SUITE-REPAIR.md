# Task Packet: WEB-FULL-SUITE-REPAIR

Status: FROZEN — Human GO received 2026-07-21

## Goal and route

### Daemon gate extension (Human authorization, 2026-07-21)

The Human additionally authorized the implementation owner to repair every
daemon full-suite gate failure in this worktree, including necessary
`apps/daemon/**` source, test, fixture, mock, and test-infrastructure changes.
The current checked-in `@taolong/*` product contracts are authoritative where
they demonstrate a stale historical `@open-design/*` assertion or import. This
does not authorize production, provider, credential, remote, deployment, or
database mutation outside test fixtures, and preserves the no-skip/no-weakening
requirements below.

S3 bounded Web-suite repair: make the authoritative `@taolong/web` Vitest suite
green from clean baseline `db5f52cd59f47839ab8c6775efa55e2cce23daab`, without
using historical failures as exemptions. The implementation owner has the sole
write scope in `D:\taolong-ai-worktrees\ppt-clean-geometric`; final acceptance
remains with the parent goal owner.

## Acceptance

- `corepack pnpm --filter @taolong/web exec vitest run -c vitest.config.ts`
  exits 0 with no failed tests.
- Real regressions receive minimal product fixes; stale tests change only where
  current source and the frozen contract demonstrate that their prior assertion
  is obsolete.
- No `skip`, `only`, broad exclusion, valid-test deletion, weakened assertion,
  swallowed exception, disabled guard, or type escape is introduced.
- Functional implementation commits and documentation/audit commits are
  separate and remain local (no push).

## Non-goals and authorization boundary

No production/deploy/restart, remote mutation/push, provider call, real project,
credit/points operation, secret/credential/config access, database mutation, or
other-worktree operation. The allowed changes are `apps/web/**` source and
existing tests necessary for this repair, this Packet, and its Gate Report.
No architecture change, acceptance change, or new test runner configuration is
authorized. `apps/web/AGENTS.md` is absent; root and `apps/AGENTS.md` apply.

## Compatibility and assumptions

The checked-in Web UI and its current product contracts are authoritative unless
a stronger Task Packet/source-history contract proves otherwise. Browser-facing
tests need jsdom only when they exercise browser UI; Node-only tests remain Node.
The existing pinned Corepack pnpm is `10.33.2`.

## Dirty baseline

Clean `db5f52c`; no inherited dirty files. This frozen Task Packet is the first
authorized local delta.

## Baseline failure inventory and repair priority

Authoritative baseline command: `corepack pnpm --filter @taolong/web exec vitest run -c vitest.config.ts`.
Result: exit 1; 40 failed files, 70 failed tests, 696 passed, 766 total.

| Priority | Failure files / count | Repeating signature | Responsible module / initial finding |
| --- | --- | --- | --- |
| C1 | `tests/components/SettingsDialog.execution.test.tsx` 29; `SettingsDialog.media.test.tsx` 5; `SettingsDialog.orbit.test.tsx` 1 | Expected obsolete tabs, sections, labels, saved-key UI, install snippets, library/about content; System theme leaves `data-theme` set | `src/components/SettingsDialog.tsx`, `src/state/appearance.ts`; high-fan-out settings navigation/content and appearance contract |
| C2 | `tests/providers/sse.test.ts` 9; `tests/providers/registry.test.ts` 5 | Old SSE endpoint/callback/error/header expectations; registry file fetch/cache/log object/localStorage mismatch | `src/providers/sse.ts`, `src/providers/registry.ts` and their current API contracts |
| C3 | `tests/components/App.connectors.test.tsx` 5; `App.mediaProviders.test.tsx` 2 | `useAuth must be used within AuthProvider` | `src/App.tsx`, `src/state/auth.tsx`; test render harness must meet App provider contract or product composition is incomplete |
| C4 | `tests/point-packages.test.tsx` 3; `recharge-dialog-packages.test.tsx` 1; `personal-center-packages.test.tsx` 1 | `document is not defined` while rendering React under Node suite | those browser UI/hook test files; test environment responsibility |
| C5 | `tests/state/appearance.test.ts` 2 | System mode / invalid accent does not remove explicit document theme | `src/state/appearance.ts`; shared with C1 |
| C6 | `tests/state/projects.test.ts` 1; `tests/i18n/locales.test.ts` 1; `tests/App.test.ts` 1 | Undefined persistence body; locale keys drift; latest draft onboarding-close assertion | `src/state/projects.ts`, `src/i18n/**`, `src/App.tsx` helpers |

Within each cluster, permit at most three focused repair loops, rerunning that
cluster after each loop. Re-run the authoritative full suite after C1/C2 and at
the end. If a cluster still fails after three focused loops, record the concrete
evidence and continue with other clusters unless an external uncontrollable
blocker is the only remaining condition.

## Required final gates

1. Confirm Corepack pnpm 10.33.2.
2. `corepack pnpm guard`.
3. `corepack pnpm typecheck`.
4. Web full Vitest = 0 failures.
5. Video test evidence: Web 20 + daemon 9 (29 total).
6. Daemon full Vitest.
7. Web and daemon production builds.
8. `git diff --check`, `git status --short`, and generated-artifact review.

## Daemon full-suite failure inventory (post Web repair)

Authoritative command: `corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts`.
Latest pre-repair expansion result: 391 suites, 1,831 tests; 1,669 passed, 148
failed (52 failed suites). The first daemon repair pass cleared the initial
project ownership/authentication clusters (`comment-attachments`,
`transcript-export`, `finalize-design`, `proxy-routes`, `replay-recharge`,
`server-paths`, `project-file-range`, `project-file-rename`, and
`projects-routes`). Remaining failures are frozen below for high-fan-out-first
repair; test-file counts are failed assertions unless marked as import load
failures.

| Cluster | Files / failed count | Frozen signature |
| --- | --- | --- |
| D1 legacy package/name contracts | `critique-authority`, `critique-boot-reconcile`, `critique-composer`, `critique-config`, `critique-lifecycle`, `critique-orchestrator`, `critique-panel-prompt` (load); `mcp-daemon-url`, `mcp-install-info` (load); `agents` 6 | obsolete `@open-design/*` imports and `open-design-live-artifacts` assertions while current modules expose `@taolong/*` / `taolong-live-artifacts` |
| D2 shared route authentication/config | `connection-test` 38; `connectors-routes` 25; `live-artifacts-routes` 19; `folder-import-route` 11; `desktop-import-token-gate` 13; `deploy-routes` 7 | tests predate authenticated ownership/global-config contracts and receive `401`/contract responses instead of asserted route behavior |
| D3 persistence/config drift | `app-config` 1; `db-migrations` 4; `points-export-billing` 2; `points-packages-order` 5; `points-packages-route` 2; `points-packages` 5 | current schema and config contracts differ from legacy fixture assumptions |
| D4 independent adapters/platform seams | `finalize-route-abort` (load/collection); `langfuse-bridge` 1; `langfuse-trace` 2; `linked-dirs` 1; `mcp-config` 1; `mcp-spawn` 2; `pdf-export` 1; `pi-rpc` 2 | isolated adapter expectation or platform fixture mismatch; repair after D1-D3 evidence |

## Daemon repair evidence (2026-07-21)

Machine-readable closure inventory; each entry remained within its frozen
cluster and used no skip, test exclusion, provider call, credential, remote,
production, or non-fixture database action.

| id | initial_failed | diagnosis | repair | focused_check | result |
| --- | ---: | --- | --- | --- | --- |
| D1 | 15 | historical package/import names | update stale `@open-design/*` and live-artifact expectations to current `@taolong/*` product names | affected critique/MCP/agent suites | pass |
| D2 | 113 | route fixtures did not establish authenticated owner sessions | seed scoped test users, bearer sessions, balances, and owned projects; retain production auth guards | affected connection/connectors/live-artifacts/import/deploy suites | pass |
| D3-points | 14 | points router mounted in tests as auth router; invalid FK identifiers; pre-change amount sign and package seed assumptions | mount `buildPointsRouter`; use valid user IDs/current package IDs; assert negative consume ledger rows; validate package before payment configuration | `points-packages-route`, `points-packages-order`, `points-packages`, `points-export-billing` — 18/18 | pass |
| D3-migration | 4 | migration fixture expected retired package/rate schema and omitted non-null `updated_at` | align fixture to checked-in seed/schema | `db-migrations` — 4/4 | pass |
| D4-platform | 3 | Windows symlink creation requires unavailable developer privilege | use directory junctions, preserving `realpath` escape/same-root coverage | `linked-dirs`, `pi-rpc` — 57/57 | pass |
| D4-export | 1 | PDF export fixture predated project authorization and export billing | establish owned session/project and sufficient fixture balance | `pdf-export` — 3/3 | pass |
| D4-finalize | 1 | abort fixture predated auth/billing; AbortError catch referenced a helper scoped inside `try` | authorize fixture and move idempotent refund helper outside `try` so abort path refunds correctly | `finalize-route-abort` — 1/1 | pass |
| D5-orbit | 1 | Windows EPERM prevented replacement of the activity summary, losing per-template state | preserve atomic rename normally; Windows EPERM fallback writes the prepared summary and removes the temp file | `orbit` — 13/13 | pass |

Final daemon verification:

- `corepack pnpm --filter @taolong/daemon typecheck` — pass.
- `corepack pnpm --filter @taolong/daemon test` — pass, 0 failures, 57.9 s.
- `git diff --check` — pass at the daemon closure point.

## Stop conditions

Stop only for a material contract/architecture change, a protected authority
boundary, unsafe verification, an unlisted file needed for a repair, or the same
concrete external blocker after three focused repair attempts. Gate Report:
`audits/WEB-FULL-SUITE-REPAIR-gate-report.md`.

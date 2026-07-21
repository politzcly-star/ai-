# Task Packet: WEB-FULL-SUITE-REPAIR

Status: FROZEN — Human GO received 2026-07-21

## Goal and route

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

## Stop conditions

Stop only for a material contract/architecture change, a protected authority
boundary, unsafe verification, an unlisted file needed for a repair, or the same
concrete external blocker after three focused repair attempts. Gate Report:
`audits/WEB-FULL-SUITE-REPAIR-gate-report.md`.

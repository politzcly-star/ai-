# Gate Report: Route B Video Beta local Gate closure

Task: `ROUTE-B-VIDEO-BETA-LOCAL-GATE-CLOSURE`
Classification: S3 local source/Gate repair
Decision: **PENDING / NO-GO — local sub-Gates closed, but the release Gate remains red**

## Baseline, scope, and authority

- Start baseline: `feature/ppt-clean-geometric` at
  `c5715afb910b702ccf71f7d5fad37a33fb863309`, clean worktree.
- Video comparison baseline: `5d6d5c98c5a7f65e294dc7a64f55bffa7aa5b277`.
- Functional repair commit: `d65d71eaba4679ce3b5ffb816f795f49963ddf5b`.
- Runtime: Node `v24.14.0`; Corepack selected the package-manager-pinned
  pnpm `10.33.2`. No global package manager was changed.
- No deployment, remote access/mutation, Provider call, secret access,
  production action, database mutation, restart, or push occurred.

The repair is limited to explicit Corepack command hops and the residual
JavaScript guard's exact compatibility/runtime entries. It does not add a
directory-wide exemption, exclude tests, or alter Video Beta behavior.

## Repairs

| Observed Gate failure | Minimal closure |
| --- | --- |
| Root recursive typecheck reached `@taolong/packaged`, whose script resolved PATH pnpm `11.9.0` | Root, daemon lifecycle, and packaged typecheck script hops now invoke `corepack pnpm`, which selects the root-pinned pnpm 10.33.2. |
| Guard reported 11 project-owned JavaScript paths | Added only those 11 output paths to the existing exact-path allowlist, each documented as a daemon compatibility entry, public Service Worker, or direct Node evaluation runner. |

The containerized Linux packaging bootstrap remains unchanged: its source
documents that its builder image lacks the Corepack binary and uses a pinned
`npx pnpm@<version>` inside the container.

## Isolated A/B Web baseline

Two detached read-only Git worktrees were created and installed with the same
Node `v24.14.0`, `corepack pnpm 10.33.2`, frozen lockfile, and full Web Vitest
command.

| Baseline | Full Web result |
| --- | --- |
| A — `c5715af` | exit 1; 272 files, 766 tests, 40 failed suites / 70 failed tests |
| B — `5d6d5c9` | exit 1; 272 files, 766 tests, 40 failed suites / 70 failed tests |

`git diff --name-status 5d6d5c9..c5715af` contains only the later production
NO-GO Task Packet and Gate Report. The identical failures are therefore not
introduced by the Video freeze.

The failures split across independent non-Video areas: three root UI tests
lack a jsdom environment; App connector/media tests lack `AuthProvider`;
appearance and project-state assertions have stale state contracts;
locale dictionaries/text assertions drift; provider registry/SSE assertions
drift; and Settings/App assertions expect superseded UI. These do not share a
safe one-line root cause. Repairing them would expand this Video Gate task into
unrelated product/test maintenance, so they were not weakened, excluded, or
modified.

## Commands and evidence

| Command | Result |
| --- | --- |
| `corepack pnpm --version` | 0 — `10.33.2` |
| `corepack pnpm install --frozen-lockfile` in each detached A/B baseline | 0 — same lockfile/install; only expected missing pre-build daemon bin warnings |
| `corepack pnpm guard` | 0 — residual JS, test layout, E2E layout, Web test layout, and tools layout all passed |
| `corepack pnpm typecheck` | 0 — all 12 workspace projects plus root scripts TypeScript check passed; packaged showed `corepack pnpm --filter @taolong/desktop build` |
| Full `corepack pnpm --filter @taolong/web exec vitest run -c vitest.config.ts` in A and B | 1 — identical 70-failure baseline, classified above |
| Current exact four-file Web suite (registry plus `NewProjectPanel.test.tsx`, `NewProjectPanel.media.test.tsx`, and `EntryView.mobile-create.test.tsx`) | 0 — 23/23 passed |
| Broader current Video Web supplement (the four-file Web suite plus `NewProjectPanel.test.ts`) | 0 — 24/24 passed; this is not a historical 29-test definition |
| Broader current daemon Video/recovery/persistence supplement (the named two daemon files plus `media-tasks-persistence.test.ts`) | 0 — 17/17 passed; this is not a historical 29-test definition |
| Named current 29-test candidate: `corepack pnpm --filter @taolong/web exec vitest run -c vitest.config.ts tests/components/NewProjectPanel.test.tsx tests/components/NewProjectPanel.media.test.tsx tests/components/EntryView.mobile-create.test.tsx`; then `corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/modules/video/routes.test.ts tests/media-tasks-routes.test.ts` | 0 — Web 20/20 plus daemon 9/9 = **29/29 passed**; historical provenance is not asserted |
| `corepack pnpm --filter @taolong/daemon build` | 0 |
| PowerShell equivalent Web production build: `$env:NEXT_DISABLE_TURBOPACK='1'; corepack pnpm --filter @taolong/web exec next build` | 0 — optimized build, 18 static pages and 2 exports |
| `git diff --check` | 0 |
| `git ls-files --others --exclude-standard` | only the authorized Task Packet before docs commit; no generated build artifact is tracked |

## Residual risk and next action

The full Web suite remains red for the 70 pre-existing, non-Video failures.
This report is therefore **PENDING / NO-GO**, not a conditional release
approval: it records closed local sub-Gates only and prevents any production
or paid Provider operation. The Web package `build` script itself
uses POSIX inline environment syntax and exits 1 in Windows PowerShell; the
documented PowerShell-equivalent Corepack build passed. Changing that
cross-platform script was not needed to close the pnpm fallback or Video scope
and is left for a separately authorized maintenance task.

The next action is a bounded non-Video Web test/configuration maintenance
packet that can classify and repair those independent failure families, then
repeat this report's local Gates before any new production authorization.

## Historical 29-test reconciliation

The historical final Gate records `20/20` Web and `9/9` daemon but does not
preserve its original test-file command. Therefore Git cannot exactly
reconstruct the historical 29-test selection: this is a **P1 audit-traceability
gap**, not a reason to claim the named current candidate was the historical
command.

The named current candidate has been run on this HEAD and is genuinely 29/29:
the three Web files contain 14 `NewProjectPanel` form tests, 3 media tests, and
3 mobile-entry tests; the two daemon files contain 8 Video route tests and 1
Video recovery route test. `git show 5d6d5c9:<path>` gives the same per-file
counts, and `git log 5d6d5c9..HEAD -- <those paths>` is empty. That proves the
candidate is source-compatible with the freeze, not that it was the original
recorded command.

The current exact four-file Web suite is 23/23, adding the 3 registry tests to
the named 20-test Web candidate. The separately recorded 24-Web/17-daemon
runs are broader still: Web adds `NewProjectPanel.test.ts`, and daemon adds 8
persistence tests. Keeping these labels distinct avoids manufactured totals.

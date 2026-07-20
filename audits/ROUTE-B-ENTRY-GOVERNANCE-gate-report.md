# Gate Report: Route B entry governance

Task: `ROUTE-B-ENTRY-GOVERNANCE`
Decision: **GO** — focused verification and the Packet-required independent
read-only review are complete with no unresolved P0/P1/P2 findings.

## Baseline and scope

- Packet: [Route B entry governance](../tasks/ROUTE-B-ENTRY-GOVERNANCE.md)
- Baseline: `feature/ppt-clean-geometric` at `3503fd5` with a clean worktree.
- Scope is registry declaration/order, its focused test, the authorized
  `NewProjectPanel` pure-helper test export and regression-test update, the
  authorized mobile-entry regression-test update, Route B governance
  documentation, this packet, and this report only.

## Acceptance evidence

- `PUBLIC_CREATION_CAPABILITIES` now exposes exactly prototype, deck, template,
  image, Dashboard Beta, and Word Beta in that order. Dashboard and Word are
  public Beta declarations.
- Video and audio remain declared with their model IDs but are non-public;
  live-artifact and other/freeform remain legacy non-public declarations. No
  workflow, provider, route, or project-kind behavior changed.
- `NewProjectPanel` already consumes the public registry collection directly.
  Its regression test now proves the rendered tab order and absence of video,
  audio, live-artifact, and other entries without changing the component.
- Luna P1 repair: the existing pure `buildMetadata` helper is exported solely
  for focused regression coverage. Video and audio metadata construction,
  including trimmed audio voice metadata, remains compatible even though those
  entries are not public tabs.
- Luna P2 repair: the 390px mobile-sheet regression test asserts all six
  governed entries, absence of hidden entries, and the actual CSS containment
  strategy: the mobile sheet and tab shell hide page-level overflow while the
  tab list alone uses horizontal scrolling.
- Route B maturity documentation now identifies the registry as the sole public
  entry source and records source/cache handling for deployment screenshots.

## Checks run

| Command | Exit | Result |
| --- | ---: | --- |
| `corepack pnpm --filter @taolong/web exec vitest run -c vitest.config.ts tests/capabilities/registry.test.ts` | 0 | 1 file, 3 tests: exact public IDs/entries and hidden-media compatibility. |
| `corepack pnpm --filter @taolong/web exec vitest run -c vitest.config.ts tests/capabilities/registry.test.ts tests/components/NewProjectPanel.test.tsx tests/components/EntryView.mobile-create.test.tsx` | 0 | 3 files, 20 tests: public order/hidden entries, legacy video/audio metadata construction, and 390px mobile creation coverage. |
| `corepack pnpm --filter @taolong/web typecheck` | 0 | Web TypeScript project check passed. |
| `corepack pnpm --filter @taolong/contracts typecheck` | 0 | Contracts TypeScript project check passed. |
| `corepack pnpm --filter @taolong/daemon typecheck` | 0 | Daemon TypeScript project check passed. |
| PowerShell: `$env:NEXT_DISABLE_TURBOPACK='1'; corepack pnpm --filter @taolong/web build` | 0 | Optimized web production build passed in the PowerShell environment. |
| `git diff --check` | 0 | No whitespace errors. |

## Focused repair loop

The first registry-only run found Dashboard and Word in the opposite order.
The registry declarations were reordered to the frozen product sequence, then
the registry test was rerun successfully. The first combined UI run then found
two stale media-public-entry assertions; the authorized test-only repair
replaced them with rendered governance-order and hidden-entry assertions.
Luna then identified the missing hidden-entry metadata and 390px overflow
evidence. The narrow P1/P2 repair exported the existing pure metadata helper
for compatibility tests and added mobile entry plus CSS-containment assertions.
The first CSS test used a non-file Vitest `import.meta.url`; it was repaired to
use the package working-directory CSS path. The combined focused suite passed
after each repair.

## Checks skipped and compensation

- No deployment or screenshot capture: neither is authorized. A screenshot
  anomaly must be evaluated against a fresh bundle, served commit/asset hash,
  and cache-bypassed capture before it is attributed to source or cache.
- Full web suite, provider calls, deployment, and visual capture were not run:
  this declaration-only scope is covered by focused UI regressions, typechecks,
  and the production build; the remainder is either disproportionate or outside
  the Packet's authorization boundary.

## Independent read-only review

Luna identified P1/P2, which were repaired with the focused 20-test rerun and
web typecheck above. Luna's re-review found no unresolved P0, P1, or P2 and
returned **GO** for the frozen scope.

## Residual risk

- The 390px assertion is static CSS/DOM strategy evidence, not a browser-layout
  screenshot; deployment screenshot behavior remains unverified and requires
  the documented fresh-build, served-asset-hash, and cache-bypassed procedure.

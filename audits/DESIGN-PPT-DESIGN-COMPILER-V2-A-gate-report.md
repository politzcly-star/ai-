# Gate Report: DESIGN-PPT-DESIGN-COMPILER-V2-A

Task: `DESIGN-PPT-DESIGN-COMPILER-V2`, milestone V2-A

Decision: CONDITIONAL GO — local engineering evidence is accepted; V2-B remains blocked pending the Human's close re-review of the data page and supplementary text sample.

## Human close repair — 2026-07-13

The Human accepted the cover and matrix directions, but returned a bounded close for the data/evidence page: delete the lower-left English template label, replace the uncomfortable right-side chart, and show how future prompt-derived text can fill a pure-text template. The repair keeps pages 1 and 3 intact, replaces page 2's native trend plot with an editable four-stage evidence chain, and adds one clearly marked supplementary fourth page (`narrative-core-claim`). All text on the supplementary page is native editable PowerPoint text; it has no icon, chart, or rasterized text. The original three pages remain the Gate A scoring set; page 4 is supplementary evidence only.

Close evidence: `evals/ppt-agent/.artifacts/v2-a/office-png-v2a-close/slide-1.png` through `slide-4.png`, exported from the regenerated `executive-editorial-proof.pptx` by local hidden read-only PowerPoint COM. The revised capture has four browser preview PNGs and records `expectedSlideCount: 4`; the exporter produced four 1920×1080 Office PNGs and closed/released COM in `finally`.

## Scope and baseline

- Intake baseline: `release/design-mvp-ppt@c2bdac1`, clean.
- Allowed scope used: `apps/daemon/src/ai/ppt/**` (including `executive-editorial-asset.ts`, `executive-editorial-geometry.ts`, and `executive-editorial-visual.ts`), `apps/daemon/tests/ppt-design-compiler-v2.test.ts`, `evals/ppt-agent/capture-v2-a-evidence.ts`, `evals/ppt-agent/finalize-v2-a-office-evidence.ts`, `evals/ppt-agent/export-pptx-office-png.ps1`, `evals/ppt-agent/fixtures/v2-a/**`, and V2 docs/task/audit files.
- No public API/schema/store/billing/audit/Design Run, package/lockfile, production, database, provider, secret, credential, or deployment change. One already-recorded local Pexels fixture asset is used only by the V2-A hero proof; no asset was fetched during this repair.
- Existing Q1 evidence and the user-owned dirty `D:\taolong-ai-src` main were not altered.

## Delivered evidence

1. `design-compiler.ts` defines the versioned Executive Editorial planning contract and fixed three-page proof fixture: hero cover, data/evidence page, and real 3x3 capability matrix. `executive-editorial-asset.ts`, `executive-editorial-geometry.ts`, and `executive-editorial-visual.ts` keep the local fixture/provenance, shared role geometry, and original SVG overlay separate from the planning contract. The hero records two distinct assets: a `local-licensed-photo` Pexels JPEG with manifest path, SHA-256, source page, and license; and a `local-original` `local-svg` overlay in the `original-editorial-hero-overlay` SVG zone. The corresponding local fixture files are under `evals/ppt-agent/fixtures/v2-a/**`. `local-original` native geometry remains reserved for the other two pages.
2. `SlideSpec.designCompiler` is opt-in. A missing, malformed, overlong, or over-dense V2 plan safely takes the legacy Q1 path.
3. The style centralizes colors and placeholder font tokens. The temporary Chinese font is not represented as a license decision.
4. Preview and PPTX renderers use one shared role-geometry definition for the right hero photo/overlay/credit area and the data-evidence panel, plot, value-label and stage-label rectangles. The four data values are browser HTML elements positioned from the same absolute inch rectangles as their Office text boxes, rather than SVG baseline guesses. The browser and Office output are role-geometry matched, not pixel-identical: fonts and rasterization can differ. The hero uses one disclosed Pexels-licensed local JPEG fixture plus one original local SVG overlay; it makes no copied-reference claim.
5. `capture-v2-a-evidence.ts` creates an offline evidence pack containing only HTML, PPTX, three 1920x1080 preview PNGs, and a non-sensitive manifest. It uses a disposable Edge profile and removes it in `finally`; the manifest records `temporaryProfileCleaned: true`. `finalize-v2-a-office-evidence.ts` adds hashes and the local PowerPoint COM export result to that already-captured manifest without reading profiles or network data.
6. Local artifact output is ignored and contains no retained Edge or Office profile/log. `evals/ppt-agent/export-pptx-office-png.ps1` is the repeatable Windows-only PowerPoint COM exporter: it accepts only an explicit local PPTX and an empty, controlled `evals/ppt-agent/.artifacts/v2-a/office-png*` child, rejects the artifacts root/repo-external/reparse/profile/log paths, and never deletes any directory. It opens hidden and read-only, and always closes/quits/releases COM in `finally`. It exported all three actual PPTX slides at 1920x1080. Slide order/role correspondence was manually checked; it is not a pixel-equivalence claim.

## Checks

| Command | Result |
| --- | --- |
| `corepack pnpm --dir apps/daemon exec vitest run tests/ppt-design-compiler-v2.test.ts -c vitest.config.ts` | PASS, 12/12 tests; includes shared role geometry, licensed photo/local-original SVG distinction, PPTX SVG-media truth, and value-label clearance |
| `corepack pnpm exec tsx evals/ppt-agent/capture-v2-a-evidence.ts` | PASS; rebuilt non-sensitive evidence pack with shared-geometry renderer, browser data-label parity, and asset boundary |
| hidden PowerPoint COM open/export of ignored `executive-editorial-proof.pptx` | PASS; rebuilt 3/3 PNGs, each 1920x1080; `Close`/`Quit`/COM release executed in `finally` |
| daemon source build | PASS |
| `git diff --check` | PASS |

Focused coverage includes Executive Editorial acceptance, malformed-plan fallback, title limit, density limit, and legacy no-plan fallback.

## Independent review

Luna's latest read-only check found two V2-A NO-GO issues: the PPTX contains a local SVG overlay that the plan/manifest had not truthfully registered, and the browser data labels were not geometrically equivalent to Office. Terra performed one narrow in-scope repair: the SVG zone and photo/SVG provenance are now explicit, and browser value labels use the same absolute role rectangles as Office. A final Luna read-only re-review remains required before this report can make an engineering GO claim.

## Skipped or unavailable checks

- PowerPoint COM 16.0 was used locally in hidden, read-only mode to open and export the three PPTX slides. This removes the prior “Office unavailable” limitation, but it still does not establish pixel equivalence with browser preview, final font substitution behavior on another machine, WPS compatibility, or general Office edit acceptance.
- Full daemon typecheck remains blocked by inherited contracts/test errors and an internal script path that calls global pnpm 11 instead of the repository-pinned pnpm 10.33.2. Focused V2 tests and daemon build are green; no V2 type diagnostic was reported.
- No external asset/provider check was run because the frozen V2-A boundary prohibits network/provider use.

## Residual risks and next boundary

The three original pages are an engineering proof, not a reference-quality claim. The Human must inspect the rendered cover, data/evidence page, and matrix page and mark each `pass`, `close`, or `fail` under Human Visual Gate A. A `fail` blocks V2-B; `close` permits only the exact visual repair identified by the Human. After Gate A, V2-B adds the ten-page Executive Editorial vertical slice; production deployment and database action remain NO-GO.

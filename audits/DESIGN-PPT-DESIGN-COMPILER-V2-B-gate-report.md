# DESIGN-PPT-DESIGN-COMPILER-V2-B Gate Report

Status: **NO-GO for original V2-B visual Gate; V2-B2 density-first repair in progress.**

## V2-B2 R3 Luna NO-GO repair record

An independent Luna review correctly returned **NO-GO** for the first V2-B2 implementation (`aa5f5b4`): the declared 35/24/16pt scale was not the renderer's actual scale; the visual roles still used hard-coded display strings; safe zones were predeclared rather than the geometry sent to renderers; and Office evidence showed the page-number box could be clipped/empty. R2 must not be read as proof of those claims.

The scoped R3 repair introduces one shared render-plan ledger consumed by both `preview.ts` and `pptx-renderer.ts`. Every semantic title is emitted at 35pt, unit claim/subhead at 24pt, and evidence/action at 16pt; chrome is explicitly non-semantic at 8pt. The ledger is constructed from the per-page typed `EvidenceUnit` strings, records the exact text/node/connector rectangles, rejects out-of-canvas or unallowed intersections before either branch renders, and preserves only explicit text-in-own-container intersections. Plan factories now clone fixture art/unit objects so a negative mutation cannot pollute a later run.

- Additive final R3 evidence: `evals/ppt-agent/.artifacts/v2-b2-r3-page-number-fix/`; it does not overwrite the earlier `v2-b2-r3/` capture, which retained the discovered empty-page-number evidence.
- Focused V2 test: `corepack pnpm@10.33.2 exec vitest run -c vitest.config.ts tests/ppt-design-compiler-v2.test.ts` (from `apps/daemon`) — PASS, 20/20. It asserts preview CSS values, actual PPTX XML `sz="3500"`, `sz="2400"`, and `sz="1600"`, a valid-unit mutation reaching both browser and PPTX output, and long-content fallback.
- Daemon build — PASS; `git diff --check` — PASS.
- Hidden read-only PowerPoint COM export + finalizer — PASS, 10/10 at 1920×1080, cleanup true. Direct local inspection of R3 page 9 confirms the text is exactly `09 / 10`; it is no longer absent or clipped.

This is repair evidence only. Luna re-review and Human Gate B2 remain required; no deployment, database action, push, provider call, credential access, or external asset/network activity occurred.

## V2-B2 R4 role-geometry repair evidence

R4 preserves the hard V2-B visual-role invariants in the actual shared render-plan geometry rather than only in a role label. The capability-matrix role now emits three row labels, three column labels, and nine `EvidenceUnit`-derived cells in both browser and PPTX. The process role is the documented narrow exception to the normal 2–3 information-unit rule: it emits four independent, connected stages—input, decision gate, rule/component, and output/delivery—without merging them or using text below 16pt. The synthesis role remains three separately structured layers.

- Focused V2 test: `corepack pnpm@10.33.2 exec vitest run -c vitest.config.ts tests/ppt-design-compiler-v2.test.ts` from `apps/daemon` — **PASS, 22/22**. It structurally asserts the 3×3/9-cell matrix, four process stages/three connectors, three synthesis rows, and fail-closed out-of-canvas, text/text, text/node, and text/connector mutations. It also verifies actual browser/PPTX legacy fallback for unsafe evidence input; only declared text-in-own-container containment remains permitted.
- Daemon build — **PASS** with pinned pnpm 10.33.2.
- Additive evidence pack: `evals/ppt-agent/.artifacts/v2-b2-r4-page-number-fix/`; browser/PPTX capture completed, and hidden read-only PowerPoint COM exported **10/10** PNGs at 1920×1080 with cleanup true. The finalized manifest records the actual PPTX SHA-256 and Office PNG hashes.
- Direct visual inspection of the actual Office paths `office-png-r4/slide-6.png`, `slide-7.png`, and `slide-9.png` confirms a 3×3 matrix, four labelled process stages, three synthesis rows, full light page background, and visible complete `09 / 10` page number. A previous black-looking image was a viewer-canvas interpretation, not those PNG pixel values; R4 does not retain it as a failure.

This is local engineering evidence, not Human Gate B2 approval or cross-machine/WPS pixel equivalence. No deployment, database action, push, provider call, credential access, or external asset/network activity occurred.

## Human structural close and V2-B2 replacement contract

The Human rejected the original V2-B evidence as structurally too sparse: cover and closing direction were acceptable, but the middle pages did not carry enough related information, and the process/synthesis pages were decorative rather than decision-supporting. This report must not present V2-B as visually passed.

V2-B2 keeps the palette, ten-role order, local-only asset boundary, and editable native rendering. It requires slides 2–9 to expose two or three claim/evidence/action units; role 7 becomes an input → decision gate → rule/component → output/delivery chain; role 9 becomes definition → reusable assets → organisational result/measure. It adds typed deterministic-fixture ContentBrief/ArgumentMap/EvidenceUnit seams and strict role-safe-zone validation. Minimum type is title 35pt, section/subhead 24pt, body 16pt; text is rejected/reflowed rather than shrink-to-fit, and text/node/connector overlap is a hard failure.

New V2-B2 browser/PPTX/Office proof must use a new additive evidence directory. No Gate result is available until its focused tests, build, capture, Office inspection, independent review, and Human visual review are complete.

### V2-B2 local implementation evidence

- New retained evidence: `evals/ppt-agent/.artifacts/v2-b2-r2/` (the preceding `v2-b2-r1/` pack is retained because it exposed a page-number text-box clipping defect; it was not deleted or treated as final).
- Focused V2 test: `corepack pnpm@10.33.2 exec vitest run -c vitest.config.ts tests/ppt-design-compiler-v2.test.ts` — PASS, 19/19. It includes per-role 2–3 unit checks, deterministic-fixture seam checks, and deliberately long Chinese/English input fallback checks.
- `corepack pnpm@10.33.2 --filter @taolong/daemon build` — PASS.
- `node --import tsx evals/ppt-agent/capture-v2-b2-evidence.ts` — PASS, ten browser PNGs and one ten-slide native PPTX.
- Hidden read-only PowerPoint COM export plus `finalize-v2-b2-office-evidence.ts` — PASS, 10/10 PNGs at 1920×1080, cleanup true. Visual inspection specifically confirmed that roles 7 and 9 show the required dense structures without observed text/node/connector overlap; the r2 re-export fixes the r1 page-number clipping.
- `git diff --check` — PASS. A root-directory attempt to invoke package-local Vitest was skipped as an invalid command location; the same focused test was rerun and passed from `apps/daemon`.

Residual risk remains: the conservative text-fit estimator is an admission guard, not a font-rasterization proof for every Office/WPS machine; Office evidence is local renderability, not cross-machine pixel equivalence. Independent read-only review and Human Gate B2 remain required.

## Post-review repair (V2-B admission guard)

The initial V2-B commit (`d90f1a4`) was correctly found insufficient by Luna: its admission predicate only inspected slide title/subtitle text, so it did not prove that debug/placeholder markers in the complete `DesignCompilerPlan` would choose the legacy renderer, and it had no explicit three-consecutive visual-signature guard. This report retains that finding rather than presenting the initial result as sufficient.

The scoped repair adds a strict `isExecutiveEditorialV2B` admission contract: ordered roles and slide types; brief/narrative/page/wireframe/art-direction/asset shape checks; recursive inspection of every `SlideSpec` and `DesignCompilerPlan` render-input string; and an explicit per-role `(visualFamily, structureSignature)` contract. Three consecutive equal signatures are rejected. Both `preview.ts` and `pptx-renderer.ts` already choose V2-B exclusively through this predicate, so a rejected plan now selects the unchanged legacy path in both targets.

Focused regression evidence after the repair:

- Debug/placeholder strings injected into top-level SlideSpec/theme/slide text as well as DesignCompiler brief, narrative, PageIntent, Wireframe, ArtDirection, AssetRequest, and secondary AssetRequest are rejected.
- A deliberately repeated three-page editorial-prose signature sequence is rejected; the approved fixed ten-role baseline remains accepted.
- Tests assert legacy preview markers and absence of V2-B hero credit/chrome in the PPTX XML for rejected debug and repeated-signature plans.

## Scope and baseline

- Branch/worktree: `release/design-mvp-ppt` / `D:\taolong-ai-worktrees\release-design-mvp-ppt`
- Start: `6926395`, clean.
- Human Gate A: PASS, 2026-07-13.
- No deployment, push, database action, provider call, credential access, or external asset download occurred.

## Delivered evidence

- Exact ordered ten-role Design Compiler plan, with deck dark/light rhythm and role-specific native rendering.
- Browser preview, actual editable/hybrid PPTX, and read-only hidden PowerPoint COM export: 10/10 pages at 1920×1080.
- Latest retained evidence: `evals/ppt-agent/.artifacts/v2-b-r1/`.
- The older `v2-b/` pack is retained as evidence of a detected and repaired Office-only arc-fill issue; it was not deleted or claimed as final.
- Asset boundary: only the documented V2-A Pexels local fixture is used on cover; all other visuals are local-original native shapes. No runtime/capture external fetch occurs.

## Checks

- `corepack pnpm@10.33.2 exec vitest run -c vitest.config.ts tests/ppt-design-compiler-v2.test.ts` — PASS, 18/18.
- `corepack pnpm@10.33.2 --filter @taolong/daemon build` — PASS.
- `node --import tsx evals/ppt-agent/capture-v2-b-evidence.ts` — PASS (ten preview PNGs + ten-slide PPTX).
- `export-pptx-office-png.ps1` followed by `finalize-v2-b-office-evidence.ts` — PASS (PowerPoint COM, 10/10, cleanup true).

## V2-B2 R5 node-local text-fit repair evidence

Luna found that `canFitNodeText` existed but was not invoked by `hasSafeV2B2RenderPlan`; a broad role safe zone could therefore admit text that did not fit the exact emitted node. R5 fails closed for every `text` node using its actual ledger rectangle and font. The repair also reflows frozen comparison, matrix, and process geometry without shrinking type.

- Focused regressions mutate comparison `EvidenceUnit.action` to `这是一个八字动作` and to a long English action. Both make ledger admission and V2-B2 admission false; preview returns the legacy `data-q1-plan` marker and PPTX lacks V2-B2 `TL / EDITORIAL` chrome.
- Focused test: `corepack pnpm@10.33.2 --filter @taolong/daemon exec vitest run tests/ppt-design-compiler-v2.test.ts` — **23/23 passed**.
- Build: `corepack pnpm@10.33.2 --filter @taolong/daemon run build` — passed.
- Additive evidence: `evals/ppt-agent/.artifacts/v2-b2-r5-node-fit/`; browser capture and hidden read-only PowerPoint COM export completed **10/10** at 1920×1080, cleanup true, manifest finalized with PPTX and Office PNG SHA-256 values.

Direct R5 Office inspection confirms slide 6 has a readable three-by-three matrix, slide 7 has four readable process stages, and slide 9 has three readable synthesis rows; no inspected text crosses a container or page edge. This is local renderability evidence only, not Human Gate B2 approval or cross-machine/WPS pixel equivalence. No deployment, database action, push, provider call, credential access, or external asset/network activity occurred.

## Skipped / residual risk

- Broad daemon suite was not used as V2 evidence: the package script ignored a file argument and ran the full suite, which has pre-existing unrelated SQLite `projects.user_id` and Orbit temp-file failures. The focused V2 test passed.
- Root `pnpm guard` / full `pnpm typecheck` remain outside this local evidence pass because the environment defaults to pnpm 11 whereas repository requires pnpm 10.33.2; package-scoped build was run with the pinned Corepack version.
- Browser and local PowerPoint agreement is renderability evidence, not pixel equivalence or WPS/cross-machine compatibility.
- Human Gate B is still required: at least 8/10 pass, including cover, data/evidence, and matrix/architecture.

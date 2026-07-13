# DESIGN-PPT-DESIGN-COMPILER-V2-B Gate Report

Status: **CONDITIONAL GO — engineering evidence complete; Human visual Gate B pending.**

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

- `corepack pnpm@10.33.2 exec vitest run -c vitest.config.ts tests/ppt-design-compiler-v2.test.ts` — PASS, 16/16.
- `corepack pnpm@10.33.2 --filter @taolong/daemon build` — PASS.
- `node --import tsx evals/ppt-agent/capture-v2-b-evidence.ts` — PASS (ten preview PNGs + ten-slide PPTX).
- `export-pptx-office-png.ps1` followed by `finalize-v2-b-office-evidence.ts` — PASS (PowerPoint COM, 10/10, cleanup true).

## Skipped / residual risk

- Broad daemon suite was not used as V2 evidence: the package script ignored a file argument and ran the full suite, which has pre-existing unrelated SQLite `projects.user_id` and Orbit temp-file failures. The focused V2 test passed.
- Root `pnpm guard` / full `pnpm typecheck` remain outside this local evidence pass because the environment defaults to pnpm 11 whereas repository requires pnpm 10.33.2; package-scoped build was run with the pinned Corepack version.
- Browser and local PowerPoint agreement is renderability evidence, not pixel equivalence or WPS/cross-machine compatibility.
- Human Gate B is still required: at least 8/10 pass, including cover, data/evidence, and matrix/architecture.

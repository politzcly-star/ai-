# Gate Report: DESIGN-PPT-DESIGN-COMPILER-V2-A

Task: `DESIGN-PPT-DESIGN-COMPILER-V2`, milestone V2-A

Decision: CONDITIONAL GO — local engineering evidence is accepted; V2-B is blocked pending Human Visual Gate A.

## Scope and baseline

- Intake baseline: `release/design-mvp-ppt@c2bdac1`, clean.
- Allowed scope used: `apps/daemon/src/ai/ppt/**`, `apps/daemon/tests/ppt-design-compiler-v2.test.ts`, `evals/ppt-agent/capture-v2-a-evidence.ts`, V2 docs/task/audit files.
- No public API/schema/store/billing/audit/Design Run, package/lockfile, production, database, provider, external asset, secret, credential, or deployment change.
- Existing Q1 evidence and the user-owned dirty `D:\taolong-ai-src` main were not altered.

## Delivered evidence

1. `design-compiler.ts` defines the versioned Executive Editorial planning contract and fixed original three-page proof fixture: hero cover, data/evidence page, and real 3x3 capability matrix.
2. `SlideSpec.designCompiler` is opt-in. A missing, malformed, overlong, or over-dense V2 plan safely takes the legacy Q1 path.
3. The style centralizes colors and placeholder font tokens. The temporary Chinese font is not represented as a license decision.
4. Preview and PPTX renderers have the three-role native-shape path. The recorded asset metadata truthfully states `native-shape-geometry`; no SVG claim or copied external asset is made.
5. `capture-v2-a-evidence.ts` creates an offline evidence pack containing only HTML, PPTX, three 1920x1080 preview PNGs, and a non-sensitive manifest. It uses a disposable Edge profile and removes it in `finally`; the manifest records `temporaryProfileCleaned: true`.
6. Local artifact output is ignored and contains no retained Edge or Office profile/log. `evals/ppt-agent/export-pptx-office-png.ps1` is the repeatable Windows-only PowerPoint COM exporter: it accepts only an explicit local PPTX and an empty, controlled `evals/ppt-agent/.artifacts/v2-a/office-png*` child, rejects the artifacts root/repo-external/reparse/profile/log paths, and never deletes any directory. It opens hidden and read-only, and always closes/quits/releases COM in `finally`. It exported all three actual PPTX slides at 1920x1080. Slide order/role correspondence was manually checked; it is not a pixel-equivalence claim.

## Checks

| Command | Result |
| --- | --- |
| `corepack pnpm --dir apps/daemon exec vitest run tests/ppt-design-compiler-v2.test.ts -c vitest.config.ts` | PASS, 5/5 tests |
| `corepack pnpm exec tsx evals/ppt-agent/capture-v2-a-evidence.ts` | PASS; non-sensitive six-file evidence pack created |
| hidden PowerPoint COM open/export of ignored `executive-editorial-proof.pptx` | PASS; 3/3 exported PNGs, each 1920x1080; `Close`/`Quit`/COM release executed in `finally` |
| daemon source build | PASS |
| `git diff --check` | PASS |

Focused coverage includes Executive Editorial acceptance, malformed-plan fallback, title limit, density limit, and legacy no-plan fallback.

## Independent review

Luna initially returned NO-GO for missing PPTX/preview evidence honesty, absent content-density controls, retained browser profiles, inaccurate SVG metadata, and insufficient fallback tests. Terra performed one narrow in-scope repair. Luna re-reviewed read-only and returned GO for the local engineering boundary: profiles are cleaned, evidence claims are structural and honest, metadata matches native shapes, validators/fallback tests exist, and no unauthorized surface changed.

## Skipped or unavailable checks

- PowerPoint COM 16.0 was used locally in hidden, read-only mode to open and export the three PPTX slides. This removes the prior “Office unavailable” limitation, but it still does not establish pixel equivalence with browser preview, final font substitution behavior on another machine, WPS compatibility, or general Office edit acceptance.
- Full daemon typecheck remains blocked by inherited contracts/test errors and an internal script path that calls global pnpm 11 instead of the repository-pinned pnpm 10.33.2. Focused V2 tests and daemon build are green; no V2 type diagnostic was reported.
- No external asset/provider check was run because the frozen V2-A boundary prohibits network/provider use.

## Residual risks and next boundary

The three original pages are an engineering proof, not a reference-quality claim. The Human must inspect the rendered cover, data/evidence page, and matrix page and mark each `pass`, `close`, or `fail` under Human Visual Gate A. A `fail` blocks V2-B; `close` permits only the exact visual repair identified by the Human. After Gate A, V2-B adds the ten-page Executive Editorial vertical slice; production deployment and database action remain NO-GO.

# DESIGN-PPT Production Integration M6 Gate Report

Task: `PPT-M6-PRODUCTION-INTEGRATION-20260715`
Status: **LUNA ENGINEERING GO; CUSTOMER/DEPLOYMENT CONTENT-QUALITY NO-GO**

## Baseline and boundary

- Baseline: `228cd9c867afaffc6c553ab378fc4c77a92dfb92`
- Worktree: `D:\taolong-ai-worktrees\ppt-clean-geometric`
- Branch: `feature/ppt-clean-geometric`
- Human route GO: 2026-07-15
- No commit, push, merge, deployment, restart, database write/migration, secret access, paid call, or remote mutation was performed.

## Implemented production slice

- Added a typed customer visual-system choice and threaded it through contracts, PPT Studio, direct PPT Agent, Design Run, workflow/service, revision, and audit metadata.
- `clean-geometric` is the omitted-input default; `executive-editorial` is explicitly selectable; unavailable or unknown systems fail closed.
- Added a production visual compiler that binds planned/repaired content into the two approved ten-page role packs before shared preview/PPTX rendering.
- Added bounded content, chart, geometry, typography, duplicate-string, and peer-size checks. Unsupported page counts and missing required role content fail closed.
- Kept the accepted Executive Editorial V4 and Clean Geometric R11 fixture constructors on their existing compatibility path.
- Repaired two late integration defects:
  - Executive process binding now requires four distinct complete evidence units and rotates the field pool instead of reusing an index fallback.
  - Planned role content is restored only when the complete field is non-empty and free of generic placeholders; this preserves six independent Clean comparison facts without reintroducing unsafe planner copy.
- Repaired the r10 Luna P1 without weakening the renderer:
  - The compiler entrance now enforces a canonical ten-role minimum audience-content contract. Structural labels, option headings, target labels, and structure counts never satisfy evidence requirements.
  - Chinese page-count parsing recognizes `一/两/二…十…二十`; explicit `八页` and `十二页` requests fail closed while `十页` passes.
  - The real planner coercion path validates raw title, subtitle, bullet, content-strategy, metric, and chart values before any cleanup. Overlong text, excess bullets/metrics, placeholders, numeric strings, non-finite values, and out-of-range chart values are rejected instead of truncated, discarded, coerced, or clamped.
- Repaired the r11 Luna P1 on the real generation-to-revision path:
  - Revision validation now selects the accepted Executive V4 compiled role order from `designCompiler.brief.version` instead of applying the Clean/canonical R11 role order by slide index.
  - A real no-provider end-to-end regression now generates, edits, and revises both approved styles, then verifies style retention, ten slides, edited preview/PPTX content, and zero placeholders/duplicate titles.

## Focused verification

| Check | Result |
| --- | --- |
| Luna-specified daemon compiler/fixture/planner/schema/repair/revision/workflow/route/quality suite | PASS — 13 files, 124 tests |
| Web selector/API tests | PASS — 2 files, 6 tests |
| Daemon TypeScript build | PASS — `tsc --skipLibCheck -p tsconfig.json` |
| Web optimized production build | PASS — Windows-equivalent `NEXT_DISABLE_TURBOPACK=1 next build` |
| `git diff --check` | PASS |
| Full web `tsc -b --noEmit` | NOT GREEN — repository-wide pre-existing/stale contract and i18n/component errors; see residual risk |

The route suite exits 0. It emits known scheduler-after-test stderr because a shared test dependency resolves `better-sqlite3` from another local worktree after the fixture database is closed; no production or external database write was performed.

## Additive r12 evidence

Evidence root: `evals/ppt-agent/.artifacts/m6-production-integration-r12`

- Provider calls: `0`; deterministic local planner-seam simulation only.
- Clean Geometric: annual scenario / `operations-review`; browser 10/10; PPTX 10 slides; Office 10/10 at 1920×1080.
  - HTML SHA-256: `42c10aae21be8bc0ec6d2316c937a481f74d6a5dc0ecb70730a4d8255117f702`
  - PPTX SHA-256: `668a9e0986be3c79eef5839865f63f1286812c00ac86f38a7fe0a9aa940d8562`
- Executive Editorial: product scenario / `product-system`; browser 10/10; PPTX 10 slides; Office 10/10 at 1920×1080.
  - HTML SHA-256: `b2afc399d092d441d2c2749544d0b429116ddbbfa0feff7e0b5b3ebd7ce4e356`
  - PPTX SHA-256: `7b62f85f1485ffaea5de7828cb17f60d83ca2520d3f78b7f11630e923ebf02bb`
- Capture-time assertions confirm that each audience title appears in both preview HTML and the PPTX package.
- Capture-time assertions confirm six Clean comparison source facts, six rendered row facts, and six complete-string-unique rows.
- Office evidence confirms the Executive process sequence is four distinct steps: `需求 / 生成 / 验收 / 复盘`.

Earlier evidence remains additive and is not treated as passing:

- r1-r5: prior exploratory/failed production-integration iterations retained for audit history.
- r6: Luna P1 — Executive process units repeated through index fallback.
- r7: self-review failed — annual deck carried investor-language leakage and Clean comparison facts repeated.
- r8: self-review failed — scenario was corrected, but generic repair still overwrote the canonical comparison role.
- r9: capture failed closed before finalization and printed exact `sourceFacts`/`rowFacts` diagnostics.
- r10: Luna P1 — title-only ten-page specs could pass by allowing structural labels and counts to substitute for audience evidence; page-count parsing and raw planner normalization were also too permissive.
- r11: Luna P1 — a generated Executive V4 deck could not enter revision because source validation applied canonical R11 role contracts by slide index instead of the compiled V4 role order.
- r12: current candidate; no prior evidence was overwritten.

## Full-slide self-review

All 20 r12 PowerPoint-rendered PNGs were inspected at original 1920×1080 resolution. Their SHA-256 values are byte-identical to the already inspected r11 Office PNGs, and the critical comparison, capability, process, and synthesis pages were reopened at original resolution after finalization.

- No blocking overlap, off-canvas element, clipped title, or inconsistent same-type module sizing was found.
- No investor/fundraising wording remains in the annual Clean deck.
- The Clean comparison page has three complete before/after pairs with no repeated row fact.
- The Executive process page has four complete and independently worded process units.
- Browser and PowerPoint evidence retain the two approved visual grammars rather than collapsing to one generic layout.

This is an integration/geometry self-review, not a new Human aesthetic approval. The deterministic evidence planner intentionally uses compact demonstration copy; some evidence labels remain generic and do not establish online-provider content quality.

## Skipped or non-green checks

- Full web typecheck remains red across unrelated baseline files (`showcase`, `next.config`, broad i18n dictionaries, App/components) and because the local contracts package output is stale/unbuilt. The touched selector/API path is instead covered by 6 focused tests and a successful optimized Next build. Repairing repository-wide web typing or changing package installation state is outside this frozen M6 scope.
- No online-provider prompt test was run: it would require secret/provider access and could incur a paid call.
- No deployment, restart, production smoke test, migration, or persistence write was authorized.

## Residual risk and gate

- Online planner quality is not proven by the offline seam evidence. A real provider can still produce semantically weak but structurally valid copy; production compiler limits prevent overflow/duplication but cannot replace content judgment.
- Full web type safety is not established because the repository-wide typecheck baseline is red, although the focused selector tests and production build pass.
- PowerPoint rendering is proven on this Windows/Office installation only; other Office/font environments may vary.
- Independent Luna read-only review returned `ENGINEERING GO` with P0/P1/P2 all zero. Luna independently reran the 13-file/124-test daemon suite, 2-file/6-test web suite, both builds, `git diff --check`, both real generation-to-revision probes, and r12 manifest/hash checks.
- Luna separately returned `CUSTOMER/DEPLOYMENT CONTENT-QUALITY NO-GO`: deterministic evidence copy still contains generic labels such as `维度一`, `方案二`, `取舍`, and `连续证据`. The offline seam proves production binding, fail-closed contracts, geometry, and rendering, but cannot prove real-provider content quality or replace a Human content gate.

Gate: **ENGINEERING GO. DO NOT DEPLOY YET: REAL-PROVIDER CONTENT EVIDENCE AND HUMAN CONTENT ACCEPTANCE REMAIN REQUIRED.**

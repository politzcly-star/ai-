# Gate Report: Word MVP

Task: `WORD-MVP`
Decision: **PASS** - all frozen acceptance evidence is present and the final independent read-only review found no P0/P1. This is a development gate only; it authorizes no deployment or production operation.

## Baseline and scope

- Packet: [Word MVP](../tasks/WORD-MVP.md)
- Baseline at freeze: `feature/ppt-clean-geometric`, `e131f2f` (`docs(audit): close dashboard production gate`), clean worktree.
- Scope: Word-owned daemon/web modules, minimal project creation/registry/project-pane/server/contract wiring, focused tests, the local evidence validator, Packet, and this report. No package dependency, schema migration, or unrelated Dashboard change was made.
- Local delivery commit chain: `2ac1ea1` contains the Word implementation; `0d68dc2` and `99ad84b` are docs-only closure commits for the same Word delivery.
- Fact: no provider, paid call, secret read/output, remote write, push, PR, production database action, deployment, or production restart occurred.

## Acceptance evidence

- Word is public as `kind: word`, with a dedicated New Project tab requiring project name and requirement. The project pane opens the generated `document.html` preview and exposes retry on a clear failed state.
- `apps/daemon/src/modules/word/` owns OOXML/HTML rendering, validation, persistence workflow, and authenticated retry route; `apps/web/src/modules/word/` owns UI definition/API/project pane. Shared project/artifact/FileViewer/download paths are reused.
- A successful create persists `document.html` and `document.docx`, and metadata only says `wordGeneration.status: succeeded` after both complete. A failing retry restores prior artifacts; an initial failure removes a partial artifact and records `failed`.
- The DOCX has `[Content_Types].xml`, `_rels/.rels`, and `word/document.xml`, correct Word MIME, title/summary/two Heading1 sections, and a self-contained HTML preview.
- Local artifact: `.tmp/word-mvp-evidence/word-mvp-evidence.docx`, 2,124 bytes, SHA-256 `C8D271642D0B5E87A16092198E384F1EBF63B54BBC830905E10681B50FF35418`. The reusable validator returned `{ "ok": true }`. Microsoft Word COM opened it read-only: 6 paragraphs containing title, summary, Overview, and Key points.
- At 390x844, a local browser snapshot showed `scrollWidth=390` and `clientWidth=390`; the New Project bottom sheet exposed the Word tab, project-name field, requirement field, and Create control. The focused mobile test submits the same Word payload without creating local browser data.

## Checks run

| Command | Exit | Result |
| --- | ---: | --- |
| `pnpm --filter @taolong/daemon exec vitest run tests/modules/word/renderer.test.ts tests/modules/word/routes.test.ts` | 0 | 2 files, 5 tests: dual artifact, OOXML structure/MIME route, explicit failure, retry preservation, XML-invalid input. |
| `pnpm --filter @taolong/web exec vitest run tests/modules/word/definition.test.ts tests/capabilities/registry.test.ts tests/components/NewProjectPanel.test.tsx tests/components/EntryView.mobile-create.test.tsx` | 0 | 4 files, 19 tests: type registration, requirement gating, creation payload, legacy public entries, and mobile bottom-sheet submission. |
| `pnpm --filter @taolong/daemon typecheck` | 0 | Daemon and test typecheck passed; contracts build passed transitively. |
| `pnpm --filter @taolong/web typecheck` | 0 | Web typecheck passed. |
| `pnpm --filter @taolong/daemon build` | 0 | Daemon build passed. |
| `NEXT_DISABLE_TURBOPACK=1; pnpm exec next build` (PowerShell environment, `apps/web`) | 0 | Optimized web build passed. |
| `pnpm exec tsx evals/word/validate-evidence.mts .tmp/word-mvp-evidence/word-mvp-evidence.docx` | 0 | Non-empty DOCX structural validation passed. |
| Microsoft Word COM `Documents.Open(..., ReadOnly=true)` | 0 | Native Word opened and read all six expected paragraphs without saving. |
| Local browser at 390x844 | 0 | No horizontal overflow; Word form exposed in the mobile creation sheet. |
| `pnpm guard` | 1 | Baseline-wide guard reports only pre-existing residual JavaScript files outside the Word delta; see skipped checks. |
| `git diff --check` | 0 | No whitespace errors. |

## Focused repair loops

1. The initial focused suite passed, but a Windows package-script issue prevented the web build: the POSIX inline environment assignment was not executable by `cmd`. The equivalent PowerShell environment assignment passed the native Next build.
2. Independent Luna review found a retry rollback data-loss risk, XML 1.0-invalid input risk, missing Word mobile submission evidence, and the missing Gate Report. The workflow now snapshots/restores old artifacts, renderer strips invalid XML code points, and the mobile Word test was added. The corrected focused suites passed; this report closes the documentation finding.

## Independent read-only review

- Initial Luna conclusion: **NO-GO** with no P0 and four P1 evidence/correctness gaps.
- Re-review after repair: no remaining P0/P1; **CONDITIONAL GO** only until this required Gate Report existed. This report satisfies that final condition.

## Skipped checks and compensation

- No full daemon suite: an earlier incorrectly forwarded Vitest invocation ran the baseline-wide suite and exposed unrelated pre-existing database/concurrency failures. Focused Word route/renderer tests, web tests, both typechecks, and both builds are the relevant compensation.
- The root `pnpm guard` is not a green repository signal because it reports pre-existing project-owned `.js/.mjs` files (`apps/daemon/esbuild.build.mjs`, service workers, and PPT evals), none in the Word delta. Word adds TypeScript only; focused layout/type/build checks compensate.
- No paid/provider or billing execution: Word uses the deterministic local workflow and does not charge points, so no new price or refund branch applies. Existing shared billing behavior was not changed.
- No authenticated browser submission: it would create local persistent data and was unnecessary after route and mobile component coverage. The unauthenticated local UI interaction and 390px overflow metric are retained as non-sensitive visual evidence.

## Residual risk and deployment handoff

- Content is intentionally minimal and deterministic; it is not a claim of advanced writing quality, templates, complex pagination, or production pricing.
- The project package script's POSIX environment assignment needs a PowerShell-compatible wrapper for one-command Windows ergonomics; the equivalent native build is green.
- Deployment remains out of scope. Before production deployment, configure/review any future Word price at the existing approved pricing boundary; do not invent a price. Production verification should re-run authenticated creation, preview, and download with production-safe controls.

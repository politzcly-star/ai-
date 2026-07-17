# Gate Report: Route B Dashboard MVP

Task: `ROUTE-B-DASHBOARD-MVP`
Decision: **PASS** — the 390px mobile creation-entry P1 is repaired, focused checks are green, and the final independent read-only review found no P0/P1. No deployment or remote action is authorized by this report.

## Baseline and scope

- Packet: [Route B Dashboard MVP](../tasks/ROUTE-B-DASHBOARD-MVP.md)
- Baseline: `feature/ppt-clean-geometric` at `55c82c33c350d859a3c04945110251feb3e0a86d` (`55c82c3`).
- Frozen dirty baseline: clean. This delivery adds only the Dashboard module, minimal creation/project wiring, focused tests/evals, Route B documentation, visual evidence, this Packet, and this report.
- No provider call, credential read/output/storage, schema migration, deployment, push, or remote write occurred. Later local-only verification restarted `tools-dev` and, under explicit Human authorization, created one local development-database test user plus disposable Dashboard test projects. Production was not touched.

## Acceptance evidence

- Public `Dashboard Beta` is a separately identified `kind: dashboard` creation surface with project name and a required brief only. Its copy explicitly says it produces an interactive dashboard from simulated data and has no data-source/upload/connector/deployment controls.
- `apps/daemon/src/modules/dashboard/` owns definition, prompt contract, deterministic renderer, validator, workflow, and authenticated generation/retry route. `apps/web/src/modules/dashboard/` owns creation metadata/API and the dashboard project pane.
- The artifact is `dashboard.html`: complete self-contained HTML/CSS/JS, with no external URL, CDN, script, API, or enterprise data source. It has three KPI cards, SVG trend, category bars, period selector interaction, and visible simulated-data labels.
- Generation validates before persistence. Failure records `dashboardGeneration.status: failed` without an artifact; the dashboard-owned retry path regenerates through the normal user-scoped project file carrier. A second user receives `404` for the route.
- Existing project file preview/download is deliberately reused; generated artifact re-read is covered by the route test. No public URL or deployment is offered.
- Desktop authenticated verification created, persisted, re-opened, and previewed `dashboard.html`; its period selector changed the KPI value. At 390×844, an authenticated local-development session initially exposed a real P1: the hidden desktop sidebar left no creation entry. The repaired `新建` control opens a bottom sheet whose `仪表盘 Beta` tab exposes project name, short requirement, simulated-data copy, and submission; a second local project then persisted and opened its preview. No screenshot containing account information is retained.
- Visual evidence: [`dashboard-preview-desktop.png`](../evals/dashboard/evidence/dashboard-preview-desktop.png) and [`dashboard-preview-mobile.png`](../evals/dashboard/evidence/dashboard-preview-mobile.png), deterministic artifact captures at 1440px and 390px. The authenticated mobile-entry interaction was verified live but is recorded as an observation rather than retained as an image because the browser chrome included account information.

## Checks run

| Command | Exit | Result |
| --- | ---: | --- |
| `corepack pnpm --filter @taolong/contracts build` | 0 | Contracts build passed. |
| `corepack pnpm --filter @taolong/contracts typecheck` | 0 | Contracts typecheck passed. |
| `corepack pnpm --filter @taolong/daemon typecheck` | 0 | Daemon typecheck passed. |
| `corepack pnpm --filter @taolong/daemon build` | 0 | Daemon build passed. |
| `corepack pnpm --filter @taolong/web typecheck` | 0 | Web typecheck passed. |
| `NEXT_DISABLE_TURBOPACK=1; corepack pnpm exec next build` (web) | 0 | Optimized web build passed. |
| Dashboard daemon renderer/routes Vitest | 0 | 2 files, 6 tests: HTML structure, external-dependency rejection, A/B isolation, failed generation/no artifact, retry, and kind rejection. |
| Dashboard web/creation registry Vitest | 0 | 3 files, 16 tests: Dashboard pane copy plus Dashboard/public-entry behavior. |
| Mobile creation-entry Vitest | 0 | The mobile `新建` trigger opens a dialog, reaches `仪表盘 Beta`, accepts required fields, and submits the dashboard payload. |
| PPT/image focused regression Vitest | 0 | 4 files, 21 tests passed. |
| `corepack pnpm exec tsx evals/dashboard/validate-fixture.mts` | 0 | Complete document, head/title/body, 3 KPI, two visualizations, filter, visible simulated-data marker, and no external dependency passed. |
| Playwright deterministic artifact desktop/mobile screenshot capture | 0 | Evidence paths above produced and inspected. |
| `git diff --check` | 0 | No whitespace errors. |

## Focused repair loops

1. Luna identified malformed renderer closing tags and mojibake user copy. The renderer was rewritten with ASCII source plus Unicode escapes; the validator/eval now require `head`, `title`, and `body`, and focused tests reject malformed output.
2. Luna requested evidence for A/B isolation and failure/retry. Route tests now cover unauthorized user `404`, failed generation with no artifact, and successful retry.
3. Authenticated local-browser verification found the 390×844 sidebar entirely hidden, leaving Dashboard creation inaccessible. `EntryView` now exposes a small mobile `新建` trigger and bottom sheet, with a focused regression test for the Dashboard form and submission payload. Desktop markup remains unchanged because this control is hidden outside the mobile breakpoint.

## Independent read-only review

- Luna first review: **NO-GO**, P0 malformed HTML and P1 encoding/evidence defects.
- After the first repair, Luna found the responsive mobile-entry P1 and required a focused regression test, accurate time line, and non-sensitive visual accounting. Final re-review: **GO**, no P0/P1. It confirmed the trigger → dialog → Dashboard Beta → fields → submission-payload test, relevant entry/FileViewer regressions, web typecheck, and `git diff --check`.

## Checks skipped and compensation

- No production/provider generation, billing, deployment, production-database mutation, schema migration, or real enterprise data connection: prohibited by the Packet. The explicitly authorized local development-database user/project writes are described above; deterministic fixture, static contract validation, route tests, and local preview captures are the authorized compensation.
- Full web test suite was not a reliable acceptance signal: an accidental full-suite invocation revealed unrelated pre-existing AuthProvider/i18n/localStorage failures. Dashboard-focused tests plus PPT/image regressions passed; package typechecks and builds are green.
- The first in-app-browser attempt was blocked by its isolated network namespace. After explicit authorization, a local development user was created solely to verify the host-local app; the browser then found the mobile P1 and verified the repair. The live browser image was not retained because it included account information; deterministic artifact captures and the focused interaction test are retained instead.

## Residual risk

- Dashboard data is intentionally simulated and deterministic, not a real-data integration or production-quality claim.
- The HTML uses an intentionally small local SVG/CSS implementation; it is not a full BI editor or a service-rendered chart solution.
- The authenticated mobile-entry observation is intentionally not retained as a screenshot because it contained account information. The retained 390px artifact preview plus interaction regression test cover the non-sensitive evidence boundary; source-thread/Human acceptance remains required.

# Gate Report: Route B Dashboard MVP

Task: `ROUTE-B-DASHBOARD-MVP`
Decision: **CONDITIONAL GO** — the implementation and independent review are clear of known P0/P1 defects, but source task/Human must complete one authenticated creation-entry visual check before final product acceptance. No deployment or remote action is authorized by this report.

## Baseline and scope

- Packet: [Route B Dashboard MVP](../tasks/ROUTE-B-DASHBOARD-MVP.md)
- Baseline: `feature/ppt-clean-geometric` at `55c82c33c350d859a3c04945110251feb3e0a86d` (`55c82c3`).
- Frozen dirty baseline: clean. This delivery adds only the Dashboard module, minimal creation/project wiring, focused tests/evals, Route B documentation, visual evidence, this Packet, and this report.
- No provider call, credential read, database/schema migration, deployment, restart, push, remote write, or other worktree action occurred.

## Acceptance evidence

- Public `Dashboard Beta` is a separately identified `kind: dashboard` creation surface with project name and a required brief only. Its copy explicitly says it produces an interactive dashboard from simulated data and has no data-source/upload/connector/deployment controls.
- `apps/daemon/src/modules/dashboard/` owns definition, prompt contract, deterministic renderer, validator, workflow, and authenticated generation/retry route. `apps/web/src/modules/dashboard/` owns creation metadata/API and the dashboard project pane.
- The artifact is `dashboard.html`: complete self-contained HTML/CSS/JS, with no external URL, CDN, script, API, or enterprise data source. It has three KPI cards, SVG trend, category bars, period selector interaction, and visible `模拟数据` labels.
- Generation validates before persistence. Failure records `dashboardGeneration.status: failed` without an artifact; the dashboard-owned retry path regenerates through the normal user-scoped project file carrier. A second user receives `404` for the route.
- Existing project file preview/download is deliberately reused; generated artifact re-read is covered by the route test. No public URL or deployment is offered.
- Visual evidence: [`dashboard-preview-desktop.png`](../evals/dashboard/evidence/dashboard-preview-desktop.png) and [`dashboard-preview-mobile.png`](../evals/dashboard/evidence/dashboard-preview-mobile.png). Both are captured from the deterministic generated artifact with Playwright at 1440px and 390px respectively. The similarly named entry captures are retained only as a failed local-authentication attempt and are not acceptance evidence.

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
| PPT/image focused regression Vitest | 0 | 4 files, 21 tests passed. |
| `corepack pnpm exec tsx evals/dashboard/validate-fixture.mts` | 0 | Complete document, head/title/body, 3 KPI, two visualizations, filter, visible simulated-data marker, and no external dependency passed. |
| Playwright deterministic artifact desktop/mobile screenshot capture | 0 | Evidence paths above produced and inspected. |
| `git diff --check` | 0 | No whitespace errors. |

## Focused repair loops

1. Luna identified malformed renderer closing tags and mojibake user copy. The renderer was rewritten with ASCII source plus Unicode escapes; the validator/eval now require `head`, `title`, and `body`, and focused tests reject malformed output.
2. Luna requested evidence for A/B isolation and failure/retry. Route tests now cover unauthorized user `404`, failed generation with no artifact, and successful retry.

## Independent read-only review

- Luna first review: **NO-GO**, P0 malformed HTML and P1 encoding/evidence defects.
- After repair, Luna second review: all implementation P0/P1 items closed; it requested this Gate Report and visual evidence. Both are now supplied. No remaining P0/P1 is known.

## Checks skipped and compensation

- No production/provider generation, billing, deployment, database mutation, or real enterprise data connection: prohibited by the Packet. Deterministic fixture, static contract validation, route tests, and local preview captures are the authorized compensation.
- Full web test suite was not a reliable acceptance signal: an accidental full-suite invocation revealed unrelated pre-existing AuthProvider/i18n/localStorage failures. Dashboard-focused tests plus PPT/image regressions passed; package typechecks and builds are green.
- Direct browser automation of the running local app's authenticated creation screen was blocked because the in-app browser runs in an isolated network namespace despite host-local `tools-dev` responding. Component coverage verifies the entry; artifact screenshots verify the actual generated preview at desktop/mobile breakpoints.

## Residual risk

- Dashboard data is intentionally simulated and deterministic, not a real-data integration or production-quality claim.
- The HTML uses an intentionally small local SVG/CSS implementation; it is not a full BI editor or a service-rendered chart solution.
- Human/source-thread acceptance remains required before any wider release decision.
- The host-local app answered at `127.0.0.1`, but the in-app browser runs in a separate network namespace and the anonymous page resolves to the landing surface. An authenticated desktop and mobile capture of the `Dashboard Beta` creation entry remains required for the Packet's visual criterion; the focused component tests provide interim coverage only.

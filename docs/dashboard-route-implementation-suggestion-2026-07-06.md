# Dashboard Route Implementation Suggestion

Date: 2026-07-06

## Scope

- Route: `feature_discovery + structural_localization + review_gated`.
- S-level: S2 for this proposal-only worktree task. Future code implementation becomes S3 if it adds a public API, changes live-artifact refresh/preview permissions, consumes points, or goes to production.
- Worktree: `D:\taolong-ai-worktrees\dashboard`.
- Branch: `feature/dashboard-route`.
- Baseline: `71ee694` (`baseline: local phase5d source`).
- Production: no deploy, no production write, no database access.
- Sensitive data: no `.env`, private keys, cookies, tokens, database files, or raw production logs.

## Current Entry Map

### Web

- `apps/web/app/projects/page.tsx`
  - `/projects` SPA entry. It sets the route and renders `App`.
- `apps/web/app/projects/[...slug]/page.tsx`
  - Deep-link entry for project files and project subpaths.
- `apps/web/src/state/routeStore.ts`
  - Current routes include `projects`, `project`, `projectReview`, `showcase`, `admin`, and `notifications`.
  - There is no dashboard-specific route.
- `apps/web/src/App.tsx`
  - Top-level project state and project opening.
- `apps/web/src/components/NewProjectPanel.tsx`
  - `buildMetadata()` maps the `live-artifact` tab to `ProjectMetadata.kind = 'prototype'` and `intent = 'live-artifact'`.
- `apps/web/src/components/ProjectView.tsx`
  - Project workspace. It refreshes files/live artifacts and contains the current PPT-agent interception path.
- `apps/web/src/components/FileWorkspace.tsx`
  - Connects file/live-artifact list to the selected viewer.
- `apps/web/src/components/FileViewer.tsx`
  - `LiveArtifactViewer` already gives preview/code/data/history tabs, device/zoom controls, refresh state, present actions, comments, rating, and quality-panel hooks.
- `apps/web/src/providers/registry.ts`
  - Relevant helpers:
    - `fetchProjectFiles()`
    - `fetchLiveArtifacts()`
    - `fetchLiveArtifact()`
    - `liveArtifactPreviewUrl()`
    - `fetchLiveArtifactCode()`
    - `updateLiveArtifact()`
    - `createPptAgentDeck()`
    - `fetchProjectFilePreview()`

### Daemon

- `apps/daemon/src/server.ts`
  - Project APIs:
    - `GET /api/projects`
    - `POST /api/projects`
    - `GET /api/projects/:id`
    - `PATCH /api/projects/:id`
    - `GET /api/projects/:id/files`
    - `GET /api/projects/:id/raw/*`
    - `GET /api/projects/:id/files/:name/preview`
  - Live artifact APIs:
    - `GET /api/live-artifacts`
    - `GET /api/live-artifacts/:artifactId/preview`
    - `GET /api/live-artifacts/:artifactId`
    - `GET /api/live-artifacts/:artifactId/refreshes`
    - `PATCH /api/live-artifacts/:artifactId`
    - `DELETE /api/live-artifacts/:artifactId`
    - `POST /api/live-artifacts/:artifactId/refresh`
  - Tool-token live artifact APIs:
    - `/api/tools/live-artifacts/create`
    - `/api/tools/live-artifacts/list`
    - `/api/tools/live-artifacts/update`
    - `/api/tools/live-artifacts/refresh`
  - PPT dedicated API:
    - `POST /api/projects/:id/ppt-agent`
- `apps/daemon/src/live-artifacts/schema.ts`
  - Runtime validation for live artifact input and bounded JSON.
- `apps/daemon/src/live-artifacts/store.ts`
  - Stores and renders `artifact.json`, `template.html`, `data.json`, `index.html`, `provenance.json`, and refresh logs.
- `apps/daemon/src/live-artifacts/render.ts`
  - Current `html_template_v1` renderer supports safe scalar interpolation only.
  - It blocks scripts, iframes, inline event handlers, `javascript:` URLs, raw HTML bindings, and non-scalar template values.
- `apps/daemon/src/projects.ts`
  - Project file I/O and sandbox boundary.
- `apps/daemon/src/ppt-agent.ts`
  - Strong scenario/planning/quality-gate reference, but not the rendering substrate for dashboards.

### Contracts

- `packages/contracts/src/api/projects.ts`
  - `ProjectKind` has no `dashboard` value.
  - `ProjectMetadata.intent` currently only supports `'live-artifact'`.
- `packages/contracts/src/api/live-artifacts.ts`
  - `LiveArtifactDocument` is `html_template_v1` with `template.html`, `data.json`, generated `index.html`, and optional schema/source metadata.
  - `document.dataJson` is required by the current contract and tests.
- `packages/contracts/src/api/files.ts`
  - Project file shape and file kinds.
- `packages/contracts/src/api/artifacts.ts`
  - Artifact manifest and renderer/export IDs.

### Existing Sample Asset

- `skills/github-dashboard/SKILL.md`
  - Useful reference for dashboard layout, provenance, and live-artifact-compatible outputs.
- `skills/github-dashboard/references/*`
  - Useful sample data and template material.
  - Caveat: `artifact-example.json` is missing `document.dataJson` compared with current contracts/tests, so implementation should update or wrap this fixture before using it as a validation baseline.
  - Caveat: current sample chart data uses normalized `height` values including `100`; dashboard route should add raw values/units and avoid treating normalized display heights as source truth.

## Recommended MVP Architecture

Use live artifacts as the MVP foundation, not PPT:

1. Generate a dashboard as a live artifact.
2. Store canonical dashboard data in `data.json`.
3. Store provenance in `provenance.json`.
4. Store rendered HTML in `index.html`.
5. Preview through `LiveArtifactViewer`.

Do not introduce a new `ProjectKind = 'dashboard'` for MVP. The safer first step is:

- keep `kind = 'prototype'`;
- keep `intent = 'live-artifact'`;
- optionally add a narrow future metadata flag after review, for example `artifactIntent?: 'dashboard'`, only if UI routing needs it.

## Minimal Prototype Option

The lowest-risk prototype is fixture-driven and additive:

1. Add a dashboard fixture set under `evals/dashboard-agent/fixtures/`.
2. Add a daemon-side pure renderer module, for example `apps/daemon/src/dashboard-agent.ts`.
3. Render dashboard fixture/spec data into:
   - live-artifact create input;
   - full `templateHtml` or rendered HTML;
   - `dataJson`;
   - `provenanceJson`.
4. Use existing `/api/tools/live-artifacts/create` in local tests, or add a project-scoped endpoint only after the fixture renderer passes.
5. Reuse `LiveArtifactViewer` for UI preview.

Important renderer decision:

- Current `html_template_v1` only interpolates scalar values and does not loop arrays.
- A dashboard needs repeated KPI cards, chart points, and table rows.
- For MVP, prefer generating a complete safe HTML string from the validated spec and save the underlying data in `data.json`.
- Defer template loops/array bindings until a separate live-artifact renderer enhancement is designed and reviewed.

## Minimal File Set For Implementation

### Phase 1: fixture and local renderer only

- Add:
  - `apps/daemon/src/dashboard-agent.ts`
  - `apps/daemon/tests/dashboard-agent.test.ts`
  - `evals/dashboard-agent/fixtures/saas-growth.json`
  - `evals/dashboard-agent/fixtures/finance-ops.json`
  - `evals/dashboard-agent/fixtures/ecommerce-marketing.json`
  - `evals/dashboard-agent/fixtures/support-quality.json`
  - `evals/dashboard-agent/fixtures/chinese-executive-ops.json`
  - `evals/dashboard-agent/run-dashboard-static-smoke.mjs`
  - `evals/dashboard-agent/run-dashboard-screenshot-smoke.mjs`
- Optional:
  - update or duplicate `skills/github-dashboard/references/artifact-example.json` into a dashboard eval fixture with required `document.dataJson`.

### Phase 2: user-facing project integration

Only after Phase 1 passes:

- `apps/daemon/src/server.ts`
  - Add a conservative `POST /api/projects/:id/dashboard-agent` only if the tool-token live-artifact route is not enough.
  - Keep auth, project ownership, points/billing, and rollback-delete behavior parallel to PPT, but do not copy PPT canvas logic.
- `apps/web/src/providers/registry.ts`
  - Add `createDashboardArtifact(projectId, prompt)` only if a dedicated endpoint exists.
- `apps/web/src/components/ProjectView.tsx`
  - Add conservative routing for clear dashboard requests, or keep the first implementation behind the existing live-artifact tab.
- `apps/web/src/components/NewProjectPanel.tsx`
  - Prefer copy/affordance changes to the live-artifact tab before adding a new tab.
- Tests:
  - `apps/web/tests/components/NewProjectPanel.test.tsx`
  - `apps/web/tests/components/FileViewer.test.tsx`
  - `apps/web/tests/components/FileWorkspace.test.tsx`
  - `apps/daemon/tests/live-artifacts-routes.test.ts`
  - `apps/daemon/tests/dashboard-agent.test.ts`

### Avoid in MVP

- Contract-wide `ProjectKind = 'dashboard'`.
- A separate dashboard route in `routeStore.ts`.
- Production deploy.
- Connector refresh changes.
- New billing behavior unless the endpoint becomes user-facing.
- Direct database inspection or migration.

## Dashboard Spec Shape

A daemon-local `DashboardSpec` is enough for MVP:

```ts
interface DashboardSpec {
  id: string;
  title: string;
  subtitle?: string;
  scenario: 'saas-growth' | 'finance-ops' | 'ecommerce-marketing' | 'support-quality' | 'github-repository' | 'executive-ops';
  locale: 'en-US' | 'zh-CN';
  period: { label: string; from?: string; to?: string };
  sources: Array<{ label: string; type: 'fixture' | 'public-api' | 'user-input' | 'derived'; note?: string }>;
  filters: Array<{ id: string; label: string; value: string; options: string[]; disabled?: boolean }>;
  kpis: Array<{
    id: string;
    label: string;
    value: number;
    display: string;
    unit?: string;
    delta?: { value: number; display: string; direction: 'up' | 'down' | 'flat'; period: string };
    quality?: 'actual' | 'estimated' | 'synthetic';
  }>;
  trends: Array<{
    id: string;
    title: string;
    unit?: string;
    points: Array<{ label: string; value: number; display?: string }>;
  }>;
  distribution: {
    id: string;
    title: string;
    unit?: string;
    segments: Array<{ label: string; value: number; display?: string }>;
  };
  table: {
    title: string;
    columns: Array<{ key: string; label: string; type: 'text' | 'number' | 'currency' | 'percent' | 'status' }>;
    rows: Array<Record<string, string | number>>;
    emptyState?: { title: string; action?: string };
  };
  insights: Array<{ title: string; body: string; severity?: 'info' | 'warning' | 'success' }>;
}
```

Validation should check:

- all rendered KPI displays come from source values;
- trend values are not silently normalized to 0/100;
- each chart has units or an explicit unitless label;
- long labels have truncation or wrapping strategy;
- tables have bounded row/column counts;
- provenance exists for every fixture/sample.

## Screenshot Acceptance

Dashboard acceptance must use full-size single-screen screenshots, not only montage thumbnails.

Required local viewports:

- `1440 x 900`
- `1280 x 800`
- `390 x 844`

Required checks:

- no title/card/chart/table overlap;
- no chart label collision;
- no table text clipping that hides meaning;
- no huge PPT-style hero title;
- KPI row stays dense and scan-friendly;
- filters and export affordance are visible;
- empty/loading states are intentionally designed;
- provenance is visible or one click away;
- Chinese sample remains legible.

Suggested screenshot script behavior:

- render each fixture HTML to `.tmp-dashboard-smoke/<sample>/index.html`;
- open with Playwright;
- capture desktop and mobile screenshots;
- run pixel/DOM checks:
  - body nonblank;
  - expected selectors present: `[data-dashboard-root]`, `[data-dashboard-kpi]`, `[data-dashboard-chart]`, `[data-dashboard-table]`, `[data-dashboard-provenance]`;
  - no element bounding boxes with negative width/height;
  - no obvious horizontal overflow at mobile width.

## Verification Commands

Planning/doc-only phase:

- `git diff --check`
- `git status --short`

Implementation Phase 1:

- `pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/dashboard-agent.test.ts`
- `pnpm --filter @taolong/daemon typecheck`
- `node evals/dashboard-agent/run-dashboard-static-smoke.mjs`
- `node evals/dashboard-agent/run-dashboard-screenshot-smoke.mjs`

Implementation Phase 2:

- `pnpm --filter @taolong/contracts typecheck`
- `pnpm --filter @taolong/web typecheck`
- `pnpm --filter @taolong/web exec vitest run -c vitest.config.ts tests/components/NewProjectPanel.test.tsx tests/components/FileViewer.test.tsx tests/components/FileWorkspace.test.tsx`
- `pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/dashboard-agent.test.ts tests/live-artifacts-schema.test.ts tests/live-artifacts-store.test.ts tests/live-artifacts-routes.test.ts`
- `pnpm guard`
- `pnpm typecheck`

Production acceptance, later and only after fresh approval:

- public page smoke: `curl -I -L https://ai.taolong.com/projects/`
- daemon health through approved operator path only;
- public API smoke with fixed dashboard samples only if points/test-account cost is approved;
- screenshot evidence for generated production dashboard artifacts;
- archive smoke projects through approved public APIs.

## PPT Route Reuse Boundary

Reuse from PPT route:

- scenario classification;
- scenario-specific visual systems;
- fixture benchmark discipline;
- static marker scan;
- screenshot smoke;
- production smoke choreography;
- rollback image discipline;
- the Phase 5-D lesson that a machine score and thumbnail montage can miss obvious detail flaws.

Do not reuse from PPT route:

- fixed slide canvas;
- PPTX as primary output;
- slide-level typography scale;
- dramatic cover/section layouts;
- chart simplification that turns source data into 0/100 display heights;
- visual acceptance based mainly on montage;
- deck export logic.

Dashboard route should be a native Web UI/data product track: dense, responsive, source-aware, and inspectable.

## Residual Risks

- Live artifact renderer currently has no loops, so fully data-driven dashboard templates need either generated HTML or a renderer enhancement.
- `server.ts` is large and route changes have auth/points/filesystem blast radius.
- `ProjectMetadata.intent` only supports `live-artifact`; adding dashboard metadata is a contract change.
- Existing GitHub dashboard sample includes normalized display heights. It is useful visually but insufficient as a data-scale acceptance fixture.
- Full screenshot acceptance requires Playwright availability in the local environment.
- Production smoke may consume points and create projects; do not run it without explicit approval.

## Recommended Next Step

Start Phase 1 with no public API changes:

1. Add `apps/daemon/src/dashboard-agent.ts`.
2. Add dashboard fixtures and daemon unit tests.
3. Add static and screenshot eval scripts.
4. Review screenshots manually.
5. Only then decide whether to add a dedicated endpoint or keep using live-artifact tool creation.

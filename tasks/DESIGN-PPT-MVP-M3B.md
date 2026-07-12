# Task Packet: DESIGN-PPT-MVP-M3B

Status: FROZEN — Human GO received 2026-07-12  
Goal: deliver the PPT Studio MVP web surface on the existing Design Run and revision APIs.

## S-level and route

S4 milestone. Formal delivery: frozen packet → Terra implementation → project-native checks → Luna read-only review → Gate Report. This packet is one milestone under the active Goal; ordinary implementation, focused repair, and review need no further routine confirmation.

## Acceptance

For an owner-scoped project, the Studio must:

1. start a Design Run from prompt input and render truthful run state, stage/progress, safe SSE events, cancellation, failure, and retry affordances;
2. show the completed deck's thumbnail rail and current-page preview using the returned revision preview file;
3. permit a selected-slide natural-language revision through the existing revision API, refresh the artifact/version state, and show version history with rollback;
4. never present invented completion, progress, files, or billing state; preserve server error text safely;
5. remain usable at narrow desktop width and keyboard reachable; preserve existing ProjectView/chat/workspace behavior and legacy `/ppt-agent` path;
6. have web unit tests for API/SSE/state/error paths and a browser-capable smoke route or documented local browser validation.

## Contract amendment — 2026-07-12

Read-only discovery found that the existing M3A/O1 Design Run completion response does not expose its created `artifactId`, `revisionId`, or preview file, while every existing revision endpoint requires an `artifactId` and no project-level PPT artifact discovery endpoint exists. A frontend-only implementation would have to guess filenames or invent completed state, violating this Packet.

The active Human GO therefore authorizes the smallest daemon contract addition required for truthful Studio rendering:

- owner-scoped Design Run output/read projection for completed artifact/revision/preview identifiers; and
- an owner-scoped project PPT artifact discovery/list projection sufficient to select an artifact before calling the already-existing revision list/revise/rollback endpoints.

The addition must reuse existing persisted revision/artifact records, have focused daemon route tests, and change neither schema, workflow state transitions, billing, auth semantics, nor legacy `/ppt-agent` behavior.

## Non-goals

- No schema/service/state-machine change beyond the narrow read projections above.
- No freeform canvas, multi-user collaboration, upload/attachment support, real provider configuration, Langfuse enablement, PPTX/PDF interoperability claim, or production deployment.
- No changes to auth, ownership, points/billing, artifact persistence, `admin_audit_log`, `usage_logs`, or O1-B retention behavior.

## Compatibility and assumptions

- Consume the owner-scoped M3A/O1 APIs only: Design Run create/read/events/cancel/ticket lookup and existing PPT artifact revision/list/rollback APIs.
- Use server-issued run/artifact/revision/file identifiers only. SSE is workflow progress only and must not expose audit metadata.
- Design Run event payloads and revision DTOs are shared contract candidates; update `packages/contracts` before web use if a shared shape is introduced.
- Default presentation is Chinese UI copy and existing project-shell styling; do not replace global design language.

## Authorization boundary

Authorized: local source/test/docs changes in this worktree and local browser/dev validation only. Forbidden: production writes, deploy/restart, real database migration or deletion, secrets/.env/token/cookie/private-key reading, paid/provider calls, remote mutation, and changes outside the allowed paths.

## Dirty baseline

Baseline `2799feea3950550d8c8e6c33817531e41da55a26` is clean on `feature/design-mvp-ppt`. `D:\taolong-ai-src` main may be dirty and is out of scope.

## Exact allowed changes

- `apps/web/src/api/**` for owner-scoped Studio HTTP/SSE client;
- `apps/web/src/components/**` for a bounded Studio component and ProjectView integration;
- `apps/web/src/**/*.css` only when needed for the Studio;
- `apps/web/tests/**` focused Studio tests;
- `apps/daemon/src/ai/routes/design-run-route.ts` and `apps/daemon/src/ai/routes/ppt-agent-route.ts` only for the amended owner-scoped read projections;
- `apps/daemon/tests/**` focused contract/owner-scope tests for those projections;
- `packages/contracts/src/api/**` and `packages/contracts/src/index.ts` only for API DTOs actually shared by Studio;
- this packet, `docs/design-mvp-ppt-m3b-studio-notes.md`, and `audits/DESIGN-PPT-MVP-M3B-gate-report.md`.

## Native verification

- `corepack pnpm --filter @taolong/web test -- --run` or the equivalent focused Vitest command;
- `corepack pnpm --filter @taolong/web typecheck`;
- `corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/design-run-route.test.ts tests/ppt-agent-route.test.ts` for API compatibility;
- `git diff --check`; attempt `corepack pnpm guard` and record inherited failures;
- browser-capable local smoke only if it can be performed through the approved local lifecycle without reading credentials or starting a production service.

## Independent review and stop conditions

Luna must independently inspect the diff for API/owner-scope misuse, false UI state, raw audit/prompt disclosure, legacy regressions, and accessible cancellation/retry. Stop for missing/contradictory API contracts, protected authority, unsafe browser validation, or the same blocker after three focused repairs.

Gate Report: `audits/DESIGN-PPT-MVP-M3B-gate-report.md`.

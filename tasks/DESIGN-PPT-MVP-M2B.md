# Task Packet: DESIGN-PPT-MVP-M2B

Task ID: `DESIGN-PPT-MVP-M2B`

Parent Contract: `DESIGN-PPT-MVP-P1-2026-07-10`; prerequisites `M1A`, `M1B`, and `M2A` accepted at `c89ffb2`.

## Goal

Deliver the backend vertical slice for project-owned PPT revisions: every new
legacy PPT generation receives an artifact revision snapshot, and an owner can
revise exactly one selected slide, list revisions, and roll back to an earlier
snapshot. The web canvas integration is deferred to M3.

## Frozen Billing Decision

The Human selected: **a single-slide natural-language revision costs the same
as one complete PPT generation**. It uses the existing `costPerCall` and the
same timing and race semantics:

1. authenticate and confirm project ownership;
2. preflight available points before generation;
3. write new PPTX and preview, then persist the revision snapshot;
4. consume points only after both succeed;
5. if consume fails, delete the new files and the newly created revision;
6. any earlier failure writes no retained artifact/revision and consumes no
   points.

Rollback only creates a new version pointing at an existing successful
snapshot. It never calls a model and is not charged.

## Risk

High: public API addition, local database writes through an existing table,
project files, and paid-action semantics. S4 milestone. No schema change is
authorized.

Allow Dirty Worktree: NO

## Allowed Files

- `apps/daemon/src/ppt-agent.ts`
- `apps/daemon/src/db.ts` (only a narrowly scoped artifact-version delete
  helper; no DDL, migration, index, or unrelated query changes)
- `apps/daemon/src/ai/ppt/revision.ts` (new pure snapshot/revision helpers)
- `apps/daemon/src/ai/artifacts/ppt-revision-store.ts` (new)
- `apps/daemon/src/ai/routes/ppt-agent-route.ts`
- `apps/daemon/src/ai/billing/ppt-billing.ts`
- `apps/daemon/tests/ppt-agent-revision.test.ts` (new)
- `apps/daemon/tests/ppt-agent-route.test.ts`
- `apps/daemon/tests/ppt-revision-store.test.ts` (new)
- `apps/daemon/tests/ppt-billing.test.ts`
- `audits/DESIGN-PPT-MVP-M2B-gate-report.md`
- `docs/design-mvp-ppt-m2b-revision-notes.md`

## Forbidden Files and Actions

- No database schema/DDL/migration, generic `artifact-routes.ts`, frontend,
  `server.ts`, auth/origin implementation, points/refund implementation,
  package manifests, lockfiles, deployment, production, remote, secrets,
  `.env`, `.od/**`, `.tmp/**`, or `.codex/**`.
- Do not change existing `POST /api/projects/:id/ppt-agent` path, request,
  response fields, auth/ownership status codes, or existing billing behavior.
  An additive `artifact` field is permitted only after a successful revision
  snapshot has been stored.
- Do not expose the generic `/api/artifacts/:id/*` routes through this API.
- Do not implement canvas UI, SSE transport, full-deck regeneration, another
  provider abstraction, or a new price.

## New Project-Owned API Contract

All endpoints first use the existing project lookup with the authenticated
user; cross-owner and nonexistent projects return the existing `404 project
not found` behavior.

- `GET /api/projects/:id/ppt-artifacts/:artifactId/revisions`
  returns only versions whose `projectId` and `artifactId` match the path.
- `POST /api/projects/:id/ppt-artifacts/:artifactId/revise`
  accepts `{ revisionId, slideId, instruction }`; it modifies only the selected
  slide, produces a fresh PPTX/preview pair, persists one new revision, then
  charges `costPerCall` under the frozen decision.
- `POST /api/projects/:id/ppt-artifacts/:artifactId/revisions/:revisionId/rollback`
  creates a new version from the matching historical snapshot without a model
  call or charge.

The revision snapshot must contain a stable artifact ID, PPTX and preview file
references, the complete `SlideSpec`, and stable per-slide IDs. `slideId`
maps to exactly one slide. A successful revision keeps every unselected slide
object and stable ID byte-for-byte unchanged in the snapshot.

The existing generation route writes the initial snapshot before its existing
post-artifact consume. If that snapshot write or consume fails, it cleans up
all newly written files and any newly created version.

## Required Tests

- Pure revision tests prove only the selected slide changes and all other
  slide IDs/objects remain unchanged.
- Initial legacy generation creates one snapshot and returns additive artifact
  identity without altering pre-existing response fields.
- Revision route: 401, cross-owner 404, nonexistent project 404, malformed
  input 400, insufficient points with no files/version/charge, success with
  one charge, revision-store failure cleanup/no charge, and post-consume race
  cleanup of files plus version/no net charge.
- Rollback creates a new matching revision with no charge or model call.
- Store tests reject mismatched project/artifact/version references and prove
  delete cleanup is restricted to the just-created version.
- Existing legacy route billing/cleanup tests remain green.

## Minimum Checks

```powershell
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/ppt-agent-revision.test.ts tests/ppt-agent-route.test.ts tests/ppt-revision-store.test.ts tests/ppt-billing.test.ts tests/ppt-agent-prompt-packs.test.ts tests/ppt-workflow.test.ts
corepack pnpm --dir apps/daemon exec tsc -p tsconfig.json --noEmit --pretty false
git diff --check c89ffb2...HEAD
git diff --name-only c89ffb2...HEAD
```

## Gate Evidence

Record scope, direct dependency/`rg` compensation for unavailable CodeGraph,
frozen billing decision, API contract tests, local test/typecheck results,
Luna review, parent decision, skipped checks, and residual risk.

## Rollback

Revert commits after `c89ffb2` on `feature/design-mvp-ppt`; never alter
`main` or checkpoint `55925afb174948229bceba5c9e202c88e3bbd393`.

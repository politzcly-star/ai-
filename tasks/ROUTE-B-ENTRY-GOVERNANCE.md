# Task Packet: Route B entry governance

Task ID: ROUTE-B-ENTRY-GOVERNANCE
Status: FROZEN - delegated Human GO received 2026-07-20
Goal: Make the capability registry the single public creation-entry source of
truth, exposing only the approved Route B order.

## S-level and route

S3 scoped implementation: frozen packet -> registry/test/documentation change
-> native verification -> independent read-only review -> Gate Report. Final
product acceptance remains with the parent goal owner.

## Acceptance

- `PUBLIC_CREATION_CAPABILITIES` exposes, in order: prototype, deck, template,
  image, Dashboard Beta, and Word Beta.
- Dashboard and Word remain public Beta entries; video, audio, live-artifact,
  and other/freeform have no public creation entry.
- Existing non-public definitions and model filtering remain available for
  compatibility; no workflow, provider, route, or project-kind behavior is
  changed.
- Route B maturity documentation and index name this governance packet and
  describe source/cache screenshot acceptance.

## Non-goals

No `NewProjectPanel` change unless it no longer derives public tabs from the
registry; no Word, Dashboard, media, route, provider, i18n, artifact, database,
deployment, or visual-capture implementation.

## Compatibility

Existing project metadata and legacy capability definitions remain loadable.
Hidden entries retain their declarations and model IDs, but no longer appear in
ordinary new-project creation.

## Authorization boundary

Local edits only to `apps/web/src/capabilities/registry.ts`, its focused test,
`docs/route-b-capability-maturity.md`, `docs/INDEX.md`, this packet, and its
Gate Report. No credential read, provider call, deployment, database mutation,
restart, push, or remote write.

### Post-review narrow repair authorization

The parent goal owner authorized a test-only compatibility and mobile-entry
repair after Luna's P1/P2 review: export the already-existing pure
`buildMetadata` helper without changing `NewProjectPanel` behavior, update
`apps/web/tests/components/NewProjectPanel.test.tsx` and
`apps/web/tests/components/EntryView.mobile-create.test.tsx`, and record the
result in the Gate Report. No other component, route, or styling change is
authorized.

## Assumptions and dirty baseline

- Baseline: `feature/ppt-clean-geometric` at `3503fd5` (`feat(word): complete
  structured report technical readiness`).
- Word MVP-B reached TECHNICAL READY and `git status --short` was clean before
  this packet froze.
- `NewProjectPanel` already maps `PUBLIC_CREATION_CAPABILITIES`; changing it
  would be unnecessary shared-file overlap.

## Native verification

Focused capability-registry Vitest, web typecheck, `git diff --check`, and
allowed-file/status inspection. Deployment screenshot verification is recorded
as a source/cache release-acceptance item, not run without deployment authority.

## Independent review requirement

Luna performs a read-only review of the frozen scope and evidence. Any P0/P1
is repaired with affected checks rerun before the parent makes the final call.

## Stop conditions

Need for an unlisted file, a `NewProjectPanel` change, credentials, deployment,
database mutation, destructive action, a material contract change, or the same
concrete focused blocker after three repairs.

Gate Report path: `audits/ROUTE-B-ENTRY-GOVERNANCE-gate-report.md`

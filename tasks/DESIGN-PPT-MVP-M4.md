# Task Packet: DESIGN-PPT-MVP-M4

Status: FROZEN — Human GO received 2026-07-12

Goal: complete local, repeatable PPT MVP demonstration acceptance after M3B without production/provider credentials.

S-level and route: S4 formal delivery. One bounded Terra implementation/test pass, Luna read-only review, and a final Gate Report.

## Acceptance

1. Fixture/eval coverage includes Chinese business review, marketing proposal, project solution, low-content/invalid input, and revision/rollback.
2. Local deterministic generation produces non-empty, structurally valid PPTX and preview artifacts; slide count, titles, revision/rollback, cleanup, and no-repeat-charge protections have evidence.
3. Available local preview visual/browser smoke is run without secrets, provider calls, or production access; if unavailable, record the precise environment limitation and compensating no-browser evidence.
4. Three to five client-demo scripts document Studio generation, progress/cancel/failure, preview, selected-page revision, version rollback, and PPTX download.
5. A human PowerPoint/WPS acceptance checklist is supplied. Actual interactive opening/editing is recorded as human-only evidence, never fabricated by automation.

## Non-goals and boundaries

No real provider credentials/calls, production data, deployment/restart, database migration/write, billing/auth/ownership changes, PDF feature promise, or external telemetry. Do not read `.env`, secrets, tokens, cookies, or private keys. Do not claim PowerPoint/WPS compatibility unless a human provides the result.

## Allowed changes

`evals/ppt-agent/**`, existing focused PPT tests, `docs/design-mvp-ppt-m4-*.md`, this Task Packet, and `audits/DESIGN-PPT-MVP-M4-gate-report.md`. Production application changes are out of scope unless a verified acceptance failure requires a separately scoped repair.

## Verification

Use existing project-native PPT evals after confirming built artifacts and safe fixtures; run focused daemon/web regression relevant to generation/revision/design run; validate PPTX as ZIP/XML structure locally; use browser smoke only with available local runtime. Record commands, skips, fixtures, output paths, and human acceptance boundary.

Stop for any production/credential/database boundary, a required application repair outside allowed paths, or the same verification blocker after three focused attempts.

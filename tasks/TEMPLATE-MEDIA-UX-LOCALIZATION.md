# Task Packet: Template media and UX localization

Task ID: TEMPLATE-MEDIA-UX-LOCALIZATION
Status: FROZEN — Human GO received 2026-07-22

## Goal

Deliver the approved user-facing wording fixes, repair Help Center Chinese
translation lookup, turn the audio-jingle example into a real locally served
audio interaction, establish a same-origin template-media delivery boundary,
and add a first-party starter-template catalog without changing legacy project
or user-template semantics.

## S-level and route

S4 milestone delivery. Each vertical slice uses scoped implementation,
project-native checks, independent read-only review, and one final Gate Report.

## Acceptance

- Public wording reads `UI设计`, `音乐`, `仪表盘`, `视频`, and `模板`; the
  inner `BETA 功能` badge remains visible.
- Help Center renders Chinese values rather than untranslated keys.
- Registration consent reads `阅读并同意…` and remains required.
- The audio-jingle preview has an accessible working play/pause control with a
  same-origin audio file; it reports an intelligible Chinese error if loading
  fails.
- Template preview media has a stable same-origin `/template-media/` path,
  correct MIME/cache/range behavior where applicable, and a manifest that
  preserves source/license attribution. No production browser request is made
  to an upstream media host for migrated assets.
- A new account sees first-party starter project templates as well as its
  existing private saved templates. Private template ownership and CRUD remain
  unchanged.

## Non-goals

- No production deployment, restart, database migration, credential handling,
  paid media generation, provider configuration, or destructive cleanup.
- No bulk mirroring of third-party assets whose license/media ownership cannot
  be verified. Such assets remain cataloged for a later authorized import.
- No renaming of persisted Video Beta metadata/internal contracts.

## Compatibility

Existing project files, user-saved `templates` records, and legacy video
metadata must load unchanged. Public text may change, but stable internal IDs
and metadata fields stay intact. The catalog must be release-file based rather
than seeded into every user's database.

## Authorized local scope

`apps/web/src/components/`, `apps/web/src/i18n/`, `apps/web/src/runtime/`,
`apps/web/src/state/`, `apps/web/tests/`, `apps/daemon/src/`, `apps/daemon/tests/`,
`assets/`, `prompt-templates/`, `templates/`, `deploy/`, `scripts/`,
`tasks/TEMPLATE-MEDIA-UX-LOCALIZATION.md`, and its Gate Report. Only minimal
supporting files within these paths are allowed.

## Baseline and assumptions

- Baseline: `feature/ppt-clean-geometric` at `8bda352`; `git status --short`
  was clean before freeze.
- The prior audit confirmed 126 image/video external preview URLs and no local
  audio sample. A current audio HTML preview is decorative, not a player.
- A small original synthetic jingle may be generated locally as a test/demo
  asset; no third-party audio download is authorized.

## Verification

Focused Vitest for changed components/routes, web/daemon typechecks, static
media route tests (MIME and Range), `git diff --check`, and a browser-capable
local smoke test if the local server can be started without external authority.

## Stop conditions

Need for secrets, paid/upstream media acquisition, production mutation,
unapproved media licensing, destructive action, out-of-scope schema change, or
the same focused blocker after three repairs.

Gate Report: `audits/TEMPLATE-MEDIA-UX-LOCALIZATION-gate-report.md`

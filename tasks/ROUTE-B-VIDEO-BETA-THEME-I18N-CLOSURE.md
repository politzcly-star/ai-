# Route B Video Beta theme and localization closure Task Packet

Task ID: `ROUTE-B-VIDEO-BETA-THEME-I18N-CLOSURE`
Status: **FROZEN — Human GO received 2026-07-22**

## Goal and severity

S3 regression repair. Restore the product's default light appearance without
removing the user's explicit dark/system choices, and make the public Video
Beta creation and generation flow Chinese under the default `zh-CN` locale.
Preserve machine-readable provider error codes so known failures can be
localized instead of exposing daemon English strings.

## Acceptance

- A fresh user and an existing version-1/default `system` user render light,
  including on an operating system configured for dark mode, without a
  hydration-time light-to-dark switch.
- After the one-time migration, an explicit `light`, `dark`, or `system`
  choice persists. A version-2 explicit `system` choice still follows the OS.
- The pre-hydration script and runtime appearance application implement the
  same rules.
- Under `zh-CN`, the Video entry's prompt label/placeholder, fixed Beta model
  contract, provider estimate/billing note, generation workspace metadata,
  statuses, actions, and known error states are Chinese. Model/provider names,
  aspect ratios, resolution, currency values, and other proper nouns may stay
  unchanged.
- The media API keeps daemon error `code` available to the UI. Known codes,
  including `VIDEO_PROVIDER_NOT_CONFIGURED`, are mapped to localized messages;
  unknown failures retain a safe fallback.
- Existing non-video creation paths and persisted projects remain compatible.

## Allowed scope

- `apps/web/app/layout.tsx`
- `apps/web/src/state/config.ts`
- `apps/web/src/state/appearance.ts`
- `apps/web/src/api/media.ts`
- `apps/web/src/components/VideoGenerationPane.tsx`
- `apps/web/src/components/NewProjectPanel.tsx`
- `apps/web/src/i18n/types.ts`
- `apps/web/src/i18n/locales/en.ts`
- `apps/web/src/i18n/locales/zh-CN.ts`
- Focused tests under `apps/web/tests/`
- This Task Packet and its Gate Report

Any other source file requires root approval before editing.

## Non-goals and safety boundary

No redesign, dark-theme removal, daemon/provider/model/pricing/state-machine
change, database migration, production credential inspection, paid provider
call, deployment, Nginx/Docker/remote mutation, push, PR, deletion, or cleanup.
Do not read or output secrets, cookies, tokens, passwords, `.env`, or keys.

## Required evidence

- Focused config/appearance/API/component tests cover fresh light default,
  v1 system-to-light migration, v2 explicit-system persistence, explicit dark,
  localized known errors, and Chinese visible labels/actions.
- Web typecheck, web test suite, web production build, and `git diff --check`.
- Independent `luna_verifier` read-only review. P0/P1 must be zero for local
  GO. Production deployment and the paid 5-second real-video check are a
  separate phase after local GO and only when an approved provider credential
  is available through the existing production secret mechanism.

## Baseline

- Worktree: `D:\taolong-ai-worktrees\ppt-clean-geometric`
- Branch: `feature/ppt-clean-geometric`
- Baseline HEAD: `9cc776c`
- Functional production baseline: `3276f78`

# Route B Video Beta theme and localization closure Gate Report

Date: 2026-07-22  
Task: `ROUTE-B-VIDEO-BETA-THEME-I18N-CLOSURE`  
Decision: **GO**  
Findings: **P0=0, P1=0, P2=0**

## Delivered

- The first-run theme is explicitly light.
- Pre-v2 `system` configuration is migrated once to light. Version-2 explicit
  light, dark, and system choices remain persistent.
- Pre-hydration and runtime behavior agree: only explicit version-2 `system`
  follows the OS; missing or invalid values render light.
- The default `zh-CN` Video Beta creation and generation surfaces use Chinese
  labels, statuses, actions, billing guidance, and known-error messages.
- Media HTTP errors retain their daemon `code`; known video codes are mapped to
  localized messages and unknown failures use a localized safe fallback.

## Evidence

- Focused Vitest: 7 files / 72 tests passed during implementation.
- Full Web Vitest: 97 files / 778 tests passed during implementation.
- `corepack pnpm --filter @taolong/web typecheck`: passed.
- Next.js production build: passed by setting `NEXT_DISABLE_TURBOPACK=1` in
  PowerShell and invoking the equivalent Next build command. The repository's
  package build script itself is POSIX-environment syntax and is not directly
  portable to Windows.
- `git diff --check`: passed.
- Independent Luna repair review reran the critical appearance/layout/video
  tests (3 files / 12 tests), Web typecheck, and diff check: all passed.

## Review history

The first independent review found one P1 mismatch: missing/invalid runtime
theme values followed the OS while pre-hydration rendered light. It also found
one P2 where unknown daemon messages could remain English. Both were repaired,
covered by tests, and independently re-reviewed to GO.

## Boundary and residual risk

No daemon/provider/model/pricing logic, database, Docker, Nginx, production,
remote state, or credentials were touched. This Gate proves the local release
candidate only. Production still lacks an approved xAI provider configuration,
so a real paid video generation cannot pass until that external configuration
is provisioned through the existing production secret mechanism. Deployment
and a controlled 5-second 720p production check remain separate release work.

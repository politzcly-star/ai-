# Task Packet: DESIGN-PPT-MVP-M2A

Task ID: `DESIGN-PPT-MVP-M2A`

Parent Contract: `DESIGN-PPT-MVP-P1-2026-07-10`; prerequisites `M1A` and `M1B` accepted at `7cab5c6`.

## Goal

Extract the currently inline PPT planner prompt construction into a versioned, pure Prompt Pack module. The existing generate path must consume the extracted pack without changing the prompt contract or the legacy PPT route behavior.

This is the M2 foundation only. It is deliberately not a revision endpoint or a billing change.

## Risk

Medium: model-input behavior and Chinese output quality are protected. This is an S4 milestone because a seemingly harmless prompt change can alter delivered PPT content.

Allow Dirty Worktree: NO

## Allowed Files

- `apps/daemon/src/ai/ppt/prompt-packs.ts` (new)
- `apps/daemon/src/ppt-agent.ts`
- `apps/daemon/tests/ppt-agent-prompt-packs.test.ts` (new)
- `apps/daemon/tests/ppt-agent-model-output.test.ts` (only when an assertion must be adjusted for the extracted pure module)
- `audits/DESIGN-PPT-MVP-M2A-gate-report.md`
- `docs/design-mvp-ppt-m2a-prompt-pack-notes.md`

## Forbidden Files and Actions

- No routes, frontend, `server.ts`, auth, database/schema/migrations, points, refunds, filesystem storage semantics, artifact version endpoints, package manifests, lockfiles, deployment, or production actions.
- No `.env`, secret, token, cookie, key, `.od/**`, `.tmp/**`, `.codex/**`, checkpoint worktree, or remote access.
- Do not add a revision API, revision pricing, or a new provider abstraction.

## Required Contract

- Export exactly these stable pack identities: `ppt-general-zh@1`, `ppt-business-report-zh@1`, `ppt-marketing-proposal-zh@1`, and `ppt-project-solution-zh@1`.
- The module may select a pack from the existing recovered scenario/language inputs, but must return the same planner fields currently supplied by `buildPlannerPrompt`: `systemPrompt` and `userPrompt`.
- Preserve the current schema, scenario persona, template-pack, language, and content-strategy instructions verbatim in behavior. Do not expose chain of thought or raw model output.
- `createPptAgentDelivery` must use the new module for the real generate path.
- Existing `POST /api/projects/:id/ppt-agent` request/response, auth, ownership, billing timing, artifact writes, and failure cleanup remain unchanged.

## Required Tests

- Pure tests verify every required pack ID is resolvable and versioned.
- Chinese business-report, marketing-proposal, and project-solution inputs produce the expected stable pack selection and preserve key planner payload fields (language, scenario, slide count, template pack, content strategy).
- English or unsupported scenarios deterministically fall back to the general pack without changing the current planner payload shape.
- Existing model-output and route compatibility tests remain green.

## Minimum Checks

```powershell
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/ppt-agent-prompt-packs.test.ts tests/ppt-agent-model-output.test.ts tests/ppt-workflow.test.ts tests/ppt-agent-route.test.ts
corepack pnpm --dir apps/daemon exec tsc -p tsconfig.json --noEmit --pretty false
git diff --check 7cab5c6...HEAD
git diff --name-only 7cab5c6...HEAD
```

## Gate Evidence

Record scope, `rg` dependency compensation (CodeGraph unavailable), focused test and typecheck results, a prompt-contract comparison, independent Luna review, parent decision, skipped checks, and residual risk in the Gate Report.

## Rollback

Revert commits after `7cab5c6` on `feature/design-mvp-ppt`; never alter `main` or checkpoint `55925afb174948229bceba5c9e202c88e3bbd393`.

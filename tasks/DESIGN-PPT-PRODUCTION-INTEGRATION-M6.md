# DESIGN-PPT Production Integration M6 Task Packet

Task ID: `PPT-M6-PRODUCTION-INTEGRATION-20260715`
Status: **FROZEN — Human route GO received 2026-07-15**
Classification: **S4 production-path integration with hidden compatibility risk**
Baseline: `228cd9c867afaffc6c553ab378fc4c77a92dfb92`
Branch/worktree: `feature/ppt-clean-geometric` / `D:\taolong-ai-worktrees\ppt-clean-geometric`

## Goal

Make the two Human-approved visual systems reachable and content-bearing through the local production generation path:

1. `clean-geometric` — default and safe general-business choice;
2. `executive-editorial` — explicit editorial choice.

The milestone ends at a local Human Gate. It does not authorize push, merge, deployment, restart, database mutation/migration, secret access, paid model calls, or remote writes.

## Current behavior and architecture boundary

- `apps/daemon/src/ppt-agent.ts` already calls modular preview/PPTX renderers.
- Existing production planning and repair create ordinary `SlideSpec` content but do not preserve a visual-system selection.
- Clean Geometric R11 and Executive Editorial V4 currently recognize deterministic proof fixtures and render fixed template content.
- The Design Run API and PPT Studio UI send only the prompt and ticket ID.
- `VISUAL_SYSTEM_REGISTRY` is not yet a production selector.

Ownership after M6:

- API/UI own explicit selection, not layout decisions.
- Planner/repair own audience content, not geometry.
- A production visual compiler owns mapping planned content into approved page roles and bounded template slots.
- Preview and PPTX consume the same compiled geometry/content contract.
- Visual-system registry owns availability/default/fallback policy; unavailable systems must never reach a renderer.

## Frozen route

### Input and default policy

- Add a typed `visualSystemId` generation input supporting only `clean-geometric` and `executive-editorial` for customer generation.
- PPT Studio exposes both choices and defaults to `clean-geometric`.
- The direct PPT Agent route and Design Run route validate the same enum.
- `playful-consumer` is unavailable and must return a bounded 400-style failure if supplied; it must not silently fallback.
- Missing selection resolves to `clean-geometric` at one named boundary for backward compatibility.

### Content compiler

- Compile the repaired/planned production `SlideSpec` into the selected visual system after content planning and before validation/rendering.
- Preserve user-derived title, language, scenario, slide messages, evidence, metrics, chart values, and speaker notes where the selected blueprint supports them.
- Bind content by the established ten-page roles: cover, opener, conclusion, data, process, comparison, roadmap, capability-matrix, synthesis, closing.
- Preview and PPTX must read the same bound content; fixed proof copy may remain only in explicit fixture constructors/evidence scripts.
- Page-level revision must retain the selected visual system and re-render the revised content through the same binding path.

### Supported shape and fail-closed behavior

- M6 supports the two approved ten-page packs only. A prompt explicitly requesting a non-ten-page deck fails closed with an actionable message instead of reshaping approved geometry.
- Reject unsupported style IDs, missing required page content, overlong title/section/body text, non-finite chart data, unsafe geometry, or compilation that would require shrink-to-fit.
- Maintain minimum 35/24/16pt title/section/body typography and existing overlap/off-canvas/peer-size invariants.
- No network-fetched assets. Retain only local, licensed, traceable assets.

### Compatibility

- Preserve exact Executive Editorial V4 and Clean Geometric R11 deterministic fixture output used by accepted evidence.
- Preserve existing billing, persistence, cancellation, audit, revision, and authorization behavior.
- Preserve existing request compatibility when `visualSystemId` is omitted, except that the named default becomes `clean-geometric`.
- Do not implement Playful Consumer, arbitrary slide counts, prompt-trained style inference, or a new persistence schema.

## Allowed scope

- PPT types, registry, schema/prompt/coercion/repair seams, and a new production visual compiler.
- Minimal preview/PPTX changes required to consume bound content.
- PPT workflow/service/Design Run/direct route parameter threading and audit metadata.
- PPT Studio API/component/minimal CSS for a two-choice selector.
- Focused daemon/web/contracts tests and additive local evidence scripts/reports.

## Verification and evidence

- Focused Vitest for registry/compiler/schema/planner/renderer/revision/workflow/service/routes.
- Web tests or typecheck/build covering the selector and request payload.
- Daemon TypeScript build and `git diff --check`.
- Deterministic end-to-end generation from at least two non-fixture prompts, one per visual system, with no paid/provider call.
- Browser preview evidence for both generated decks.
- PowerPoint COM export: 10/10 at 1920x1080 for each style.
- Manifest/SHA evidence and checks that generated audience copy appears in both preview and PPTX package while fixture-only copy does not leak.
- Re-run accepted fixture regression; exact hashes must remain stable unless a separately documented Human-approved visual change occurs.
- Independent Luna read-only review after focused checks and repairs.

## Stop conditions

Stop only for a material contract change, authorization expansion, unsafe verification, a required database/deployment/secret boundary, or the same concrete blocker after three focused repairs. Routine implementation, tests, Office evidence, and bounded fixes require no additional confirmation.

## Commit and handoff

Create reversible local commits only after Luna GO. Report changed files, commands/results, skipped checks/reasons, residual risks, and production readiness. Stop at Human local production-integration Gate; do not deploy.

Gate Report: `audits/DESIGN-PPT-PRODUCTION-INTEGRATION-M6-gate-report.md`

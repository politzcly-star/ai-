# PPT MVP reuse register

Contract: `DESIGN-PPT-MVP-P1-2026-07-10`
Task: `DESIGN-PPT-MVP-M0`
Inventory source: `feature/ai-refactor-phase0` checkpoint `55925afb174948229bceba5c9e202c88e3bbd393`

## Scope and method

This is a read-only classification of the pre-existing AI-refactor checkpoint. It
covers the PPT MVP candidates plus the directly adjacent provider, workflow,
artifact, and billing adapters. It does not approve a bulk merge or a
cherry-pick. M1 must recover files selectively and rerun the listed focused
tests in its own scope.

Evidence used: path inventory, import/dependency scan, static test inventory,
test-case names, and `git diff --check`. No secret, `.env`, token, cookie,
private-key, database dump/volume, `.od`, or `.tmp` path was read.

| Classification | Files | Decision |
| --- | ---: | --- |
| reuse | 33 | Candidate for selective M1 recovery after the target module contracts are frozen. |
| repair | 14 | Directionally useful, but coupled to legacy route, database, auth, or lifecycle semantics; recover only with an adapter and focused regression tests. |
| defer | 12 | Out of the PPT MVP vertical slice; retain only as checkpoint evidence. |
| discard | 5 | Do not directly import or cherry-pick; these are broad legacy facades or tests tied to them. |
| **Scoped total** | **64** | Candidate inventory only; not a claim about every checkpoint file. |

## Reuse (33)

### PPT pure/module candidates (19)

`apps/daemon/src/ai/ppt/{blueprint-repair,catalog,content-library,content-strategy,delivery-check,intent,model-output,normalize,pptx-renderer,preview,quality,response-message,schema,slide-theme,text-utils,theme-normalize,theme-title,types,visual-system}.ts`

Responsibility: deck vocabulary, intent and content strategy, model-output
normalization, theme/visual rules, rendering, preview, quality, and delivery
checks. These modules are already separated from the old monolith and have a
PPT-focused surface.

### Corresponding focused tests (14)

`apps/daemon/tests/ppt-agent-{blueprint-repair,catalog,content-library,content-strategy,intent,model-output,normalize,preview,quality,schema,slide-theme,text-utils,theme-title,visual-system}.test.ts`

Static evidence includes model-output parsing and language checks, preview and
quality assertions, and theme/visual-system coverage. These tests are recovery
fixtures, not M0 execution evidence.

## Repair (14)

| Candidate source | Direct dependency / reason for repair | Existing focused test |
| --- | --- | --- |
| `ai/workflows/workflow-runner.ts` | Lifecycle abstraction; event semantics must be mapped to the MVP structured-event contract. | `workflow-runner.test.ts` |
| `ai/workflows/ppt-workflow.ts` | Imports the legacy `ppt-agent` delivery facade. | `ppt-workflow.test.ts` |
| `ai/routes/ppt-agent-route.ts` | Couples Express to existing auth, DB, billing, project files, and the legacy route contract. | `ppt-agent-route.test.ts` |
| `ai/artifacts/ppt-artifact-store.ts` | Uses existing project-file operations; needs an MVP artifact/revision adapter. | `ppt-artifact-store.test.ts` |
| `ai/artifacts/artifact-writer.ts` | Filesystem writer depends on the legacy lint path; validate cleanup/path rules before reuse. | `artifact-writer.test.ts` |
| `ai/billing/ppt-billing.ts` | Imports existing DB billing behavior; must preserve timing and refund semantics through a port. | `ppt-billing.test.ts` |
| `ai/providers/text-provider.ts` | Provider boundary is useful, but config/network safety must remain compatible with the existing implementation. | `text-provider.test.ts` |

Static test evidence is particularly strong for the repair boundary: the PPT
route test covers sufficient/insufficient points, generation failure,
post-write consume failure cleanup, and incomplete AI config. The artifact test
covers failed preview-write cleanup; the billing test covers post-write consume;
the provider test covers invalid and private base-URL rejection. None was run
in M0 because this task is inventory/checkpoint-only and must not mutate local
database state.

## Defer (12)

Defer media and non-PPT runtime work: `ai/providers/{media-provider,provider-diagnostics}.ts`,
`ai/workflows/{media-workflow,live-artifact-refresh-workflow,document-workflow}.ts`,
`ai/billing/{media-billing,finalize-design-billing}.ts`, and their direct
media/live-artifact/document tests. These address other product routes or
protected billing behavior and are not needed to establish the PPT vertical
slice.

## Discard as direct recovery (5)

Do not directly recover `apps/daemon/src/{ppt-agent,server,ai-text}.ts` or
`apps/daemon/tests/{ppt-agent,ppt-agent-extraction}.test.ts`. The first two
changed as large legacy facades/composition roots (the checkpoint diff shows
major deletions), while `ai-text.ts` is replaced by the provider split. The two
tests retain useful behavioral ideas, but target the old facade rather than a
stable M1 module boundary; port assertions only after the MVP contracts exist.

## M1 recovery order

1. Recover the `ai/ppt` domain modules and their focused tests.
2. Introduce the MVP workflow/event contract, then adapt `workflow-runner` and
   `ppt-workflow` with fake ports.
3. Adapt provider, artifact, and billing ports without changing existing auth,
   billing, storage, DB, or route contracts.
4. Use the route test as compatibility evidence only after the preceding seams
   are established.

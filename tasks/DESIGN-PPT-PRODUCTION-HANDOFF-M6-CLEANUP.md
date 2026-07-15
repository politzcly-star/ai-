# DESIGN-PPT Production Handoff M6 Cleanup Task Packet

Task ID: `PPT-M6-CLEANUP-20260715`
Status: **FROZEN — Human cleanup/commit authorization received 2026-07-15**
Classification: **S4 boundary-sensitive cleanup and production handoff assessment**

## Goal

Reduce the inherited Clean Geometric development worktree to the smallest reviewable implementation that preserves the two Human-approved visual systems:

1. Executive Editorial V4 (already committed at the protected baseline);
2. Clean Geometric R11, including its accepted R10/H1 opener, comparison, and capability-matrix ledgers.

Create reversible local commits and leave the worktree clean. Assess, but do not perform, production deployment.

## Current production conclusion

The two visual systems are validated renderer implementations, not yet two end-user-selectable production templates.

Clean Geometric is not deployable as a normally usable customer feature in this milestone because:

- the production workflow does invoke the modular `preview.ts` / `pptx-renderer.ts`, but its planner/repair path never produces the R11-specific `designCompiler.brief.scenario` discriminator required by `isCleanGeometricR11()`;
- the R11 renderer resolves its ten pages from fixed `R11_BLUEPRINT_IDS` ledgers rather than binding production-planned content into those layouts;
- `createCleanGeometricR11Spec()` is a deterministic illustrative fixture with fixed audience-facing copy, not a prompt/content-to-blueprint compiler;
- `VISUAL_SYSTEM_REGISTRY` and `visualSystemDefinitionFor()` have no production selection call site;
- no API/UI/default-style routing maps user intent to `clean-geometric` or Executive Editorial V4;
- changing production routing, deploying, pushing, or restarting remains outside the current authorization boundary.

Merging the visual foundation alone would therefore add dormant code, not a user-visible template choice.

## Keep: production foundation

- `apps/daemon/src/ai/ppt/clean-geometric-r10.ts`
- `apps/daemon/src/ai/ppt/clean-geometric-r11.ts`
- audited `apps/daemon/src/ai/ppt/assets/tabler/` subset
- minimal R10/R11 routing and rendering in `preview.ts` and `pptx-renderer.ts`
- minimal type additions required by R10/R11 and the visual-system registry
- `visual-system.ts` registry with R11's actual blueprint IDs
- focused R10/R11 and V4 regression tests

## Keep: final reproducibility and audit

- `evals/ppt-agent/capture-m5-clean-geometric-r11-evidence.ts`
- `evals/ppt-agent/finalize-m5-clean-geometric-r11-office-evidence.ts`
- minimal R11 Office export whitelist
- final R11 Task Packet and Gate Report
- this cleanup Packet and matching Gate Report
- ignored final evidence directory `evals/ppt-agent/.artifacts/m5-clean-geometric-r11-r4/`

## Remove or revert

- rejected/superseded Clean Geometric planners and render plans: `clean-geometric.ts`, `clean-geometric-render-plan.ts`;
- their imports, render branches, CSS, tests, roles, compositions, and render-node shape expansions;
- M5, old ten-page, R3, R8, R9, R10, and H1 iteration packets/reports/checklists/research after archiving;
- all non-R11 Clean Geometric capture/finalize scripts after archiving;
- all ignored `m5-clean-geometric-*` evidence directories except final `m5-clean-geometric-r11-r4`;
- incidental Executive Editorial type-only edits required solely by the rejected planner.

## Reversibility

Before deletion, create one local archive under `D:\ai淘龙\archives\` containing only the superseded text source, tasks, audits, and evidence scripts. Do not archive secrets, `.env`, tokens, cookies, keys, dependencies, or generated binary evidence. Generated failed evidence may be deleted because the retained scripts and final reports describe the route and final R11 evidence remains.

## Verification

- focused PPT design compiler Vitest;
- daemon TypeScript build;
- `git diff --check` before commit;
- regenerate additive final R11 evidence if source hashes change materially;
- PowerPoint COM 10/10 when the final PPTX changes; otherwise prove the retained final R11 evidence remains byte-identical;
- confirm accepted opener/comparison/matrix hashes remain frozen;
- independent Luna read-only review;
- create local commits and require empty `git status --short`.

## Commit structure

1. `feat(ppt): add clean geometric r11 visual system` — production foundation, assets, tests, and reproducibility scripts.
2. `docs(ppt): close clean geometric r11 visual gate` — final R11 and cleanup packets/reports.

## Non-goals and boundaries

No production deployment, push, merge into main, restart, database write/migration, secret read, paid action, remote mutation, prompt analyser, content compiler, UI/API selector, default-routing change, or Playful Consumer renderer. Do not touch `D:\taolong-ai-src` or any other worktree.

Gate Report: `audits/DESIGN-PPT-PRODUCTION-HANDOFF-M6-CLEANUP-gate-report.md`

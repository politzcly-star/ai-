# DESIGN-PPT-DESIGN-COMPILER-V2-C Gate Report

Status: **ENGINEERING GO; HUMAN GATE V2-C PENDING**

## Frozen contract and baseline

- Task Packet: `tasks/DESIGN-PPT-DESIGN-COMPILER-V2.md`, V2-C dual-track amendment.
- Baseline contract commit: `b5e548e`.
- Implementation commit: `2f9afda`.
- Worktree/branch: `D:\taolong-ai-worktrees\release-design-mvp-ppt` / `release/design-mvp-ppt`.
- V2-B2 remains retained, unaccepted evidence. V2-C is a replacement layout contract, not a claim that V2-B2 passed.

## Scope delivered

The ten-page sequence is preserved with a concrete dual-track mapping: showcase roles 1/2/4/8/10 and text roles 3/5/6/7/9. The shared render-plan ledger now selects role-specific geometry for both the browser preview and native PPTX renderer.

- Text pages 3 and 9 use editorial claim/evidence/implication rows rather than generic cards.
- Text page 5 is a non-equal two-column comparison with its decision line aligned to the same grid. It removes the rejected free-floating bottom action labels and equal filled cards.
- Text page 6 preserves a real 3x3 semantic capability matrix; page 7 is a four-stage readable process with relationships.
- Showcase pages retain restrained visual-summary composition and are not filled solely to meet a density quota.

The content remains a deterministic illustrative fixture. No real prompt understanding, provider, RAG, factual-content, style-selector, font-license, or external-asset claim is made.

## Checks and evidence

| Check | Result |
| --- | --- |
| Focused V2 Vitest | PASS, 23/23 |
| `@taolong/daemon` build | PASS |
| `git diff --check` | PASS |
| Browser preview + native PPTX capture | PASS, ten pages |
| Hidden read-only local PowerPoint COM export | PASS, 10/10 PNG at 1920x1080 |
| Independent Luna read-only review | ENGINEERING GO |

Additive local evidence is retained at `evals/ppt-agent/.artifacts/v2-c-dual-track-r3/`. `manifest.json` records the PPTX and Office PNG hashes. Direct local inspection and Luna review covered Office pages 3, 5, 6, 7, and 9; no observed crop, overlap, or off-canvas text was found.

## Safety and boundary result

The browser and PPTX both consume `createV2B2RenderPlan`; all emitted text nodes are checked against their exact ledger rectangle before admission. Semantic type remains 35pt title, 24pt section, and 16pt body; no shrink-to-fit is used. Unsafe Chinese/English mutations retain legacy fallback behavior.

No production action, deployment, restart, push, database mutation, credential/secrets access, provider call, or external asset/network access occurred. The pre-existing local Pexels cover fixture remains the sole recorded local image fixture; other visuals are native shapes/text.

## Human Gate V2-C required

Engineering evidence cannot establish commercial visual acceptance. Human review must decide whether at least 8/10 pages are acceptable, including text roles 3, 5, 6, 7, and 9, and separately confirm:

1. showcase pages retain composed visual appeal without forced density;
2. text pages feel readable and information-bearing rather than decorative;
3. page 5 no longer resembles the rejected equal-card layout; and
4. no page appears to overflow, collide, or misalign.

## Residual risk

Office export is local renderability evidence, not cross-machine, WPS, or pixel-equivalence proof. The fixture is not production content planning. Human Gate V2-C remains pending.

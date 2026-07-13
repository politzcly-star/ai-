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

## Common-business-text-master reset evidence — 2026-07-13

Status: **ENGINEERING GO; HUMAN GATE V2-C STILL PENDING**.

The Human retained the showcase track but rejected the preceding bespoke editorial-row aesthetic for text pages. The frozen replacement contract is recorded in the Task Packet's `V2-C common-business-text-master reset`; it preserves the local-only asset boundary, Executive Editorial palette, native editable rendering, role order, type scale, and fail-closed geometry guard. It does not import a third-party template or asset: only public generic information-layout categories were researched.

### Delivered reset

- Baseline contract: `08bace0 docs(ppt): reset v2-c text masters to business layouts`.
- Implementation: `62d6e74 feat(ppt): add common business text masters`.
- Text roles are now actual shared-ledger masters: page 3 executive split; page 5 before/after with three aligned criteria per lane and grid-owned outcome band; page 6 labelled 3x3 capability heatmap with focus relationship and reading key; page 7 four-step chevron process; page 9 three-pillar executive summary with shared outcome.
- Showcase roles 1/2/4/8/10 remain unchanged from the prior V2-C R3 baseline; PPTX XML comparison confirms the corresponding slides are byte-identical.

### Verification

| Check | Result |
| --- | --- |
| Focused V2 Vitest | PASS, 23/23 |
| `@taolong/daemon` build | PASS |
| `git diff --check` | PASS |
| Browser preview + native PPTX capture | PASS, ten pages |
| Hidden read-only local PowerPoint COM export | PASS, 10/10 at 1920x1080, cleanup true |
| Office manifest and hashes | PASS, PPTX and all Office PNG hashes recorded |
| Independent Luna read-only review | ENGINEERING GO |

Additive evidence: `evals/ppt-agent/.artifacts/v2-c-business-masters-r1/`. Direct root and Luna inspection covered Office pages 3, 5, 6, 7, and 9; neither found observed clipping, overlap, or misalignment. Luna also verified actual preview/PPTX consumption of the shared ledger, exact-node text fit, canvas/overlap checks, 35/24/16pt semantic scale, and unsafe-input legacy fallback.

`pnpm guard` was attempted but remains unsuitable as V2-C proof because of pre-existing `.mjs/.js` allowlist failures in daemon/web/eval output; no changed V2-C file is implicated. This report retains that limitation rather than treating it as a passing check.

No deployment, push, database action, credential/secrets access, provider call, external asset download, or other remote mutation occurred.

### Human Gate required

The Human must review the new ten-page pack before any visual-pass claim. The relevant text-page checks are: familiar commercial information-page readability; page 5's contrast/outcome hierarchy; page 6's matrix readability; page 7's Chevron flow; page 9's pillar summary; and retained showcase-page appeal. A pass or page-specific feedback is required to close V2-C.

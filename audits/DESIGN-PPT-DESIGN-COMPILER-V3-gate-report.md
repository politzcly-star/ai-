# DESIGN-PPT-DESIGN-COMPILER-V3 Gate Report

Status: **GO — ENGINEERING AND HUMAN VISUAL GATE V3 PASSED**

## Contract and baseline

- Frozen V3 contract: `tasks/DESIGN-PPT-DESIGN-COMPILER-V2.md`, V3 visual-proof-pack amendment.
- Start baseline: `b50ff23`, clean.
- Contract commit: `6577d78`.
- Implementation: `c961249`.
- Office text-fit repair: `3bb5019`.
- Worktree/branch: `D:\taolong-ai-worktrees\release-design-mvp-ppt` / `release/design-mvp-ppt`, clean after repair.

V3 does not treat V2-C as visually accepted. It protects the accepted V2-B showcase path and tests a six-page content-driven proof pack before any ten-page expansion.

## Scope delivered

V3 introduces `PageDesignBrief`-driven composition selection for six local illustrative-fixture proof pages; selection is based on the brief's composition rather than a fixed ten-page index.

| Page | Track | Composition |
| --- | --- | --- |
| 1 | Text | decision editorial split |
| 2 | Text | asymmetric comparison Bento |
| 3 | Text | process evidence rail |
| 4 | Text-display | photo insight split |
| 5 | Text-display | data narrative |
| 6 | Text-display | case Bento |

The six compositions are distinct; no three consecutive material-equivalent layouts are admitted. The existing V2-B showcase route is not rewritten.

## Local development fixtures

The V3 fixture-local manifest is `evals/ppt-agent/fixtures/v3/assets/ASSET-MANIFEST.json`.

- Existing local Pexels architecture photo, recorded with creator, source/license links, SHA-256, V3 use/crop note, and non-reference-derivative declaration.
- One manually selected Material Symbols `insights` SVG, recorded with official source/license (Apache-2.0), SHA-256, use note, and non-reference-derivative declaration.

No login, API, scrape, bulk download, runtime external fetch, paid asset, Behance/blogger asset, or production catalog was used. The SVG remains a bounded local development fixture; no external runtime dependency was added.

## Verification and repair evidence

| Evidence | Result |
| --- | --- |
| Focused V3/PPT Vitest | PASS, 25/25 |
| `@taolong/daemon` TypeScript/build | PASS |
| `git diff --check` | PASS |
| Browser preview and native PPTX capture | PASS, six pages |
| Hidden read-only local PowerPoint COM export | PASS, 6/6 at 1920x1080, cleanup true |
| Independent Luna read-only review, initial | NO-GO: Office slide 4/5 text wrapping exceeded narrow ledger nodes |
| Narrow repair | Enlarged/reflowed slide 4/5 nodes without shrinking type; added exact CJK fallback tests |
| Independent Luna read-only re-review | ENGINEERING GO |

Additive final evidence is `evals/ppt-agent/.artifacts/v3-visual-proof-pack-r3/`; its manifest records the actual PPTX and six Office PNG hashes. Direct root and Luna inspection of Office pages 1–6 found no observed clipping, collision, or off-canvas elements after the repair.

The shared preview/PPTX ledger retains semantic 35pt title, 24pt section, and 16pt body text minima; every emitted text node receives exact-rectangle fit, canvas, and overlap admission checks. Added long-CJK mutations for the repaired photo and data nodes fail closed to legacy rendering.

## Skipped checks and boundaries

Root `pnpm guard` / broad typecheck remain excluded from this focused PPT proof because of inherited repository-wide allowlist failures unrelated to V3. The focused test, package build, and diff check are not presented as a substitute for those broader checks.

No deployment, push, production/database mutation, credential or secret access, provider call, real-user content, or external runtime asset fetch occurred. Local Office renderability is not WPS/cross-machine pixel equivalence.

## Human Gate V3

Engineering evidence proves the proof pack is safely rendered; it cannot prove the blogger/V2-B minimum visual bar. The Human must assess all six pages for:

1. purpose-composed appearance rather than template-swapped appearance;
2. text pages retaining readable argument/evidence structure without generic-card monotony;
3. text-display pages using their visual anchor semantically, not as a background;
4. visual density, hierarchy, rhythm, and commercial credibility at least comparable to the accepted V2-B showcase direction; and
5. whether this is sufficiently close to the blogger reference to expand V3 to a full ten-page route.

## Human Gate V3 result

On 2026-07-13, the Human reviewed the six-page V3 proof pack and replied **“确认”** to the final Human visual Gate. This is recorded as a pass for the frozen V3 proof-pack scope: the six pages establish the approved direction for purpose-composed text and text-display pages, while preserving the accepted V2-B showcase baseline.

This pass does not claim a ten-page rollout, real prompt/content understanding, production readiness, WPS/cross-machine pixel equivalence, or a final font/license decision. Those remain separate follow-on decisions.

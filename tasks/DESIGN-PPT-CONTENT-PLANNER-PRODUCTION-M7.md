# DESIGN-PPT Content Planner Production M7 Task Packet

Task ID: `PPT-M7-CONTENT-PLANNER-PRODUCTION-20260715`
Status: **FROZEN — Human Goal/deploy GO received 2026-07-15**
Classification: **S4 production-content milestone with deployment boundary**
Baseline: `12bcd8a9d9d4943e7e3bfb4bc2c76c7ed9e6e8d5`
Branch/worktree: `feature/ppt-clean-geometric` / `D:\taolong-ai-worktrees\ppt-clean-geometric`

## Goal

Make the two approved PPT visual systems produce commercially usable, topic-specific content instead of exposing structural filler. Preserve the M6 visual and engineering contracts, then commit and deploy only after self-review and independent read-only review both pass.

## Customer content contract

- Keep `clean-geometric` as the safe default and `executive-editorial` as the explicit alternative.
- Keep the ten production roles: cover, opener, conclusion, data, process, comparison, roadmap, capability-matrix, synthesis, closing.
- Planner instructions must require each page to advance one decision with topic-specific claims, evidence, objects, actions, owners, assumptions, or constraints.
- Comparison pages must name real alternatives and real comparison dimensions from the prompt; process pages must name distinct actions; roadmap pages must name distinct stages, outcomes, and exit criteria; capability matrices must name actual capabilities and usage contexts.
- Data pages must label illustrative or user-supplied data honestly and explain its decision meaning.
- Reject or replace template residue such as `方案一/方案二/维度一/维度二/连续证据/明确行动/取舍` when it is used as audience-facing content without a concrete subject.
- Do not invent audited financial facts, customers, sources, or results. Missing facts must be marked as assumptions or requested inputs.
- Preserve production geometry, minimum typography, no-shrink, fail-closed overflow, editable native elements, and preview/PPTX shared content binding.

## Frozen implementation route

1. Introduce a versioned M7 planner content contract in the prompt pack, including role-specific semantic requirements, forbidden generic residue, and a final JSON-only self-check instruction.
2. Add a deterministic content-quality validator at the production planner seam. It must reject audience-visible generic residue and role-inappropriate semantic structures before compilation; it must not silently truncate or invent replacement facts.
3. Improve the no-provider fallback used by local generation so evidence and tests exercise concrete topic language rather than fixture-like labels. This fallback remains a deterministic seam and is not evidence of online-provider quality.
4. Add focused tests for prompt payload, generic-residue rejection, concrete role acceptance, language compatibility, revision retention, and both approved visual systems.
5. Create additive M7 evidence from concrete business prompts: browser preview, PPTX, local PowerPoint 1920×1080 PNG, manifest/hashes, and content-rubric results for both styles.
6. Perform root self-review of all slides. Only if it passes, delegate independent Luna read-only review. Commit only after Luna GO.
7. Deploy through the repository's full Docker production topology only if the exact release action can use existing configured automation without reading or exposing secrets, without paid provider calls, database writes/migrations, or unrelated changes. Run production health and bounded PPT route smoke checks after deployment.

## Acceptance gates

- No audience-facing forbidden generic residue in generated preview or PPTX.
- Every non-cover/closing page contains a topic-specific decision, evidence, or action; no duplicated semantic units within a page.
- Comparison, process, roadmap, matrix, and data roles meet their role-specific content contracts.
- Both styles complete generation → edit → revision while retaining style and revised topic content.
- Focused daemon/web tests, daemon build, optimized Web build, and `git diff --check` pass.
- Both styles render 10/10 in browser and Office at 1920×1080 with no overlap, clipping, off-canvas content, or inconsistent peer geometry.
- M6 accepted deterministic fixture regressions remain unchanged.
- Luna reports no P0/P1/P2 and gives engineering/content GO.
- Production deployment uses the Docker Web + daemon topology; health and bounded smoke checks pass.

## Explicit exclusions and stop conditions

- No Playful Consumer, arbitrary page counts, database changes, migration, secret reading, paid model/provider call, or unrelated repository cleanup.
- Do not claim real-provider quality without a separately authorized provider run. Deployment may rely on BYOK at runtime, but this milestone must make weak/generic provider output fail closed.
- Stop before deployment if publishing requires unconfirmed branch promotion, destructive remote changes, unavailable credentials/tooling, or if self-review/Luna review is not GO.
- Preserve all prior M5/M6 Task Packets, evidence, Gate Reports, and accepted conclusions.

Gate Report: `audits/DESIGN-PPT-CONTENT-PLANNER-PRODUCTION-M7-gate-report.md`

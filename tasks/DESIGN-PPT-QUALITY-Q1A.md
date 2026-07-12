# Task Packet: DESIGN-PPT-QUALITY-Q1A

Status: FROZEN - Human GO received 2026-07-12

Goal: establish the non-production Q1-A benchmark and visual-evaluation harness against the fixed reference set and fixed 50-page fixture set, using `release/design-mvp-ppt@05ff820c24d707071f80c0eec4a07325e86d4802` as the read-only behavioral baseline.

## S-level and route

S4. One milestone under the active Goal: Terra implementation -> project-native checks -> Luna independent read-only review -> root Gate Report. Q1-E remains deployment NO-GO.

## Acceptance

1. Freeze `REF-PUBLIC-20260319-v1`: five remote-only evaluation references with their supplied URL, dimensions, SHA-256, role, 16:9 crop/letterbox rule, and background-color rule. Never package/download/copy their images, composition, or assets.
2. Freeze `Q1-FIXTURE-v1`: five complete, original 10-page prompt fixtures (50 pages total), including language, seed, model/replay identity, parameters, font set, 1280x720 canvas, and asset manifest. Any change creates a new baseline version.
3. Generate the baseline's deterministic local outputs, normalized structural hashes, 50-page contact sheet, and a repeatable scoring report. Artifacts may be local evaluation output; the repository retains the fixture/evaluator/report contract, not public reference images.
4. Provide a pure evaluation-side `SlidePlan -> ArtDirection -> Bento` contract module and deterministic legacy-`SlideSpec` compatibility adapter tests. It is Q1-B-ready evidence only, never runtime wiring or a production-behavior claim.
5. Provide offline V0/V1/V2 harnesses and evidence: reproducibility/integrity; geometry/typography/safe SVG checks; and the exact OpenCLIP comparison contract. If the exact embedding model cannot run from existing dependencies, report `缺模型` and do not substitute a metric or claim V2 pass.
6. Provide an anonymized, version-label-free Human blind-review pack/rubric and verify evaluator inputs do not read candidate/version labels or tailor thresholds to output.

## Non-goals

- No runtime `SlidePlan`, `ArtDirection`, `BentoLayout`, Hybrid SVG, renderer, prompt-pack, visual-rule, production-generation, API, billing, artifact, revision, Design Run, or observability change. Q1-A may only add the required pure evaluation-side planning-contract evidence; its runtime integration begins at Q1-B.
- No model/provider call, network asset fetch, package/lockfile change, database action, deployment/restart, external service, or secrets/config/credential access.
- No PowerPoint/WPS final acceptance, Human blind-rating collection, or Q1 quality-pass claim; those gates are later milestones.

## Compatibility

Q1-A treats the existing PPT Agent only as a read-only behavior baseline. Legacy `/ppt-agent`, public interfaces, auth/ownership, points/billing, artifact/revision, audit/observability, and all shared-platform paths are unchanged.

## Authorization boundary

Authorized only in `D:\taolong-ai-worktrees\release-design-mvp-ppt` on `release/design-mvp-ppt`: local source-free evaluation fixtures, tests, docs, evaluation artifacts, commit, and authorized git push. Production/release remains NO-GO.

## Dirty baseline

`05ff820c24d707071f80c0eec4a07325e86d4802`, clean at intake. The task packet itself is this milestone's only pre-implementation delta. All other worktrees, including `D:\ai淘龙` and `D:\taolong-ai-src`, are out of scope.

## Exact allowed reads/changes

- `evals/ppt-agent/**`, including only Q1-specific locally generated/original fixture assets and license manifest;
- `apps/daemon/tests/ppt-*.test.ts` for Q1 evaluator/compatibility regression coverage only;
- new `docs/design-mvp-ppt-quality-q1-*.md`, this packet, and `audits/DESIGN-PPT-QUALITY-Q1A-gate-report.md`;
- ignored bounded non-secret state under `.codex/harness-state/` only.

## Forbidden actions

Any production PPT behavior change; `apps/daemon/src/**`; `apps/web/**`; `packages/**`; manifests/lockfiles; db/store/audit/billing/artifact/revision/auth/points/Design Run surfaces; `.env`, secrets, tokens, cookies, private keys, provider credentials, production configuration, database action, deploy/restart, remote application mutation, public-reference fetch/commit, or an unauthorized external write.

## Fixed evaluation rules

- Use exactly the five `REF-PUBLIC-20260319-v1` records supplied by the frozen Q1 contract; normalize visual comparison to 1920x1080 without stretching.
- V0 requires 5 decks/50 pages, repeatable structural hashes (or frozen raw replay), required formats, no blank/garbled/duplicate/placeholder/JSON leakage, and complete asset provenance fields.
- V1 requires 48px safe margins, 20px card gaps, non-overlap/non-clipping, 18px body/14px footnote equivalent minimums, contrast thresholds, one primary focal point, hierarchy, and a strict sanitized-SVG policy.
- V2 must name/freeze the exact OpenCLIP model, weights hash, preprocessing, and environment; no available exact model means `缺模型`, not a metric substitution. V2 is a style proxy and never alone proves public-case quality.
- The blind-review pack uses randomized page IDs and left/right order with no candidate/baseline/reference/version/model/round label. It contains the exact 1-7 dimensions, forced-choice definition, and pass rules from the frozen Q1 contract, but Q1-A does not collect ratings.

## Native verification

- focused Q1 fixture/evaluator and legacy PPT regression Vitest coverage;
- local Q1-FIXTURE-v1 baseline generation, hash repeatability, report/contact-sheet generation, and inspection of the produced local visual evidence;
- daemon typecheck/build only as a regression check, `corepack pnpm typecheck`, `corepack pnpm guard`, and `git diff --check`; record unavailable prerequisites and inherited failures precisely.

## Independent review requirement

Luna reviews the final diff/evidence read-only for baseline leakage, version-label/threshold bias, unauthorized production modifications, public-reference and copyright boundary, fixture/replay reproducibility, exact-model handling, and report honesty. One narrow in-scope repair loop is permitted.

## Stop conditions

Stop for a material contract change, protected authority, unsafe verification, or the same concrete blocker after three focused repairs. Missing stable OpenCLIP is a recorded `缺模型` result, not a reason to fetch/change dependencies or silently replace V2.

Gate Report: `audits/DESIGN-PPT-QUALITY-Q1A-gate-report.md`.

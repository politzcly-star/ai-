# Gate Report: DESIGN-PPT-QUALITY-Q1A

Status: CONDITIONAL GO for evaluation-harness foundation only; V0/V1/V2 visual-quality Gate remains NO-GO pending Q1-B and later evidence.

## Scope and boundary

Q1-A changes only the local evaluation harness, fixtures, source-free planning contract, tests, and documentation. It does not modify `apps/daemon/src`, web, packages, manifests, runtime APIs, auth, billing, artifacts, revisions, observability, provider configuration, or deployment surfaces. Public references are metadata-only; no remote image was fetched or committed.

## Evidence

- `REF-PUBLIC-20260319-v1` freezes five supplied URL/dimension/SHA-256/role records, with no-stretch 1920x1080 letterboxing and deterministic `#F8FAFC` alpha/background handling.
- `Q1-FIXTURE-v1` freezes F01 Dify-like enterprise introduction, F02 AIoT human-car-home launch, F03 Chinese Q2 business review, F04 new-product marketing proposal, and F05 enterprise AI collaboration solution; each has 10 pages, declared but explicitly unbound seed/model/parameters/canvas, asset manifests, and a license manifest (50 pages total).
- `corepack pnpm exec tsx evals/ppt-agent/run-q1-baseline.ts` generates five local baseline decks, stable-key structural hashes, per-deck raw structured replay, two-run equality evidence, 50 single-page preview documents, a contact sheet, a report, and anonymous blind-review slots under ignored `evals/ppt-agent/.artifacts/q1/Q1-FIXTURE-v1/baseline/`.
- Artifact check confirms 50 contact-sheet frames and 50 randomized blind-review slots (not falsely described as pairs). The blind manifest contains no candidate/baseline/reference/version/model/round/old/new labels.
- V0 is false by design: the unchanged baseline did not emit required normalized 1280x720 SVG and 1920x1080 PNG pages. V1 is false (not silently passed): margins, clipping, contrast, and focal-point rules remain unverified by the unchanged runtime. V2 is `缺模型`: exact local OpenCLIP weights were not available, and the harness neither downloaded nor substituted a metric.

## Checks

Passed:

```powershell
corepack pnpm --filter @taolong/daemon exec vitest --root ../.. run evals/ppt-agent/q1/evaluator.test.ts
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/ppt-agent.test.ts tests/ppt-agent-preview.test.ts
corepack pnpm exec tsc --noEmit --module NodeNext --moduleResolution NodeNext --target ES2023 --skipLibCheck evals/ppt-agent/q1/contract.ts evals/ppt-agent/q1/evaluator.ts evals/ppt-agent/q1/planning-contract.ts evals/ppt-agent/run-q1-baseline.ts
corepack pnpm --filter @taolong/daemon build
git diff --check
```

Skipped/unavailable:

- Browser visual screenshot inspection was attempted only against the generated local contact sheet, but browser security policy blocks local `file:` navigation. No workaround was attempted. Structural contact-sheet and frame-count inspection remains available; a separately authorized visual runner is needed for screenshots.
- `corepack pnpm typecheck` and daemon package typecheck are blocked by the environment's pnpm 11.7.0 while the repository requires pnpm `<11`; direct evaluator TypeScript compilation passed. Daemon test-config compilation also has inherited errors outside Q1-A.
- `corepack pnpm guard` completed layout checks but exits on 11 pre-existing JavaScript files; Q1-A adds TypeScript only.

## Residual risk and Q1-B gap

This harness cannot prove achieved visual quality or collect Human ratings while production runtime remains unchanged. Q1-B must separately authorize production integration of the pure `SlidePlan -> ArtDirection -> Bento` seam and add deterministic geometry/contrast/focal-point probes plus normalized SVG/PNG rendering. It must also provide an authorized visual runner for contact-sheet screenshots and exact locally provisioned OpenCLIP weights before V2 may score. Until then this is not a public-case quality pass.

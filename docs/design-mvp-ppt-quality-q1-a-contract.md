# PPT quality Q1-A evaluation contract

Q1-A is an evaluation-only milestone. The daemon PPT implementation is a read-only baseline; this contract does not authorize production generator, renderer, API, billing, artifact, or observability changes. It therefore cannot prove achieved visual quality.

## Fixed inputs

- `REF-PUBLIC-20260319-v1` contains exactly five remote-only public references in [`evals/ppt-agent/q1/contract.ts`](../evals/ppt-agent/q1/contract.ts). The repository keeps only URL, SHA-256, dimensions, role, and processing metadata. It never downloads, packages, copies, or embeds the images, their assets, or their composition.
- Every reference normalizes to 1920x1080 with `contain-letterbox`; it is never stretched or cropped. If a future supplied reference has alpha, alpha is flattened against `#F8FAFC` before resize, and the same color fills letterbox pixels. Existing records are JPEGs, so the alpha rule is an explicit deterministic no-op.
- `Q1-FIXTURE-v1` freezes F01 Dify-like enterprise introduction, F02 AIoT human-car-home launch, F03 Chinese Q2 business review, F04 new-product marketing proposal, and F05 enterprise AI collaboration solution. Each is an original text-only 10-page prompt with required content, a declared seed/model/parameters/canvas, font set, and per-fixture asset provenance. The unchanged baseline accepts only `prompt` and `projectName`: seed, model, temperature, and canvas are explicitly recorded as unbound rather than claimed runtime inputs. A fixture or manifest change requires a new version.

## Evaluation levels

- V0 writes normalized stable-key structural hashes, raw structured replay, and two-run equality evidence for 5 decks / 50 pages. It checks required formats, blank/garbled/duplicate/placeholder/JSON leakage, and provenance derived from each asset manifest. It is intentionally **false** in Q1-A because the unchanged baseline does not emit normalized 1280x720 SVG or 1920x1080 PNG pages; no required-format pass is claimed.
- V1 records the 48px margin, 20px gap, no-overlap/no-clipping, 18px body, 14px footnote, contrast, primary-focal-point, hierarchy, and sanitized-SVG requirements. A requirement the existing baseline cannot prove is reported as `unverified` and fails V1; it is never upgraded to a visual-quality claim.
- V2 is the frozen OpenCLIP contract in source: `open_clip_torch@2.26.1`, `ViT-B-32/laion2b_s34b_b79k`, declared weight SHA-256, RGB bicubic 224px center-crop preprocessing, and offline deterministic environment. The Q1-A command intentionally supplies no weight path, so it reports `缺模型`; a later explicitly authorized caller may pass a local path only when its SHA-256 matches. The evaluator never reads environment configuration, downloads weights, substitutes a metric, or declares V2 pass. V2 remains a style proxy, never enough to prove public-case quality.

## Blind review gate

The generated pack has 50 randomized anonymous slots and deterministic left/right order metadata. It does not emit paired comparison files in Q1-A, so it does not call those slots pairs. Its manifest has no candidate, baseline, reference, file, version, model, round, old, or new label. It requires three or more non-implementer reviewers, seven 1–7 dimensions, `left-better` / `tie` / `right-better` forced choice (`tie` means subjective difference <=0.5), and the frozen pass rules. Q1-A generates the rubric only; it does not collect ratings or make a quality-pass claim.

## Run and evidence

After building the daemon baseline, run:

```powershell
corepack pnpm exec tsx evals/ppt-agent/run-q1-baseline.ts
```

Local output is intentionally ignored under `evals/ppt-agent/.artifacts/q1/Q1-FIXTURE-v1/baseline/`: `baseline-report.json`, per-deck raw structured replay and structural records, 50 individual pages, `contact-sheet.html`, and the blind-review slots/rubric. Inspect the contact sheet manually; its report must continue to show `缺模型` unless the exact offline weights are already available.

## Q1-B-ready planning seam

[`planning-contract.ts`](../evals/ppt-agent/q1/planning-contract.ts) is a pure evaluation-side adapter from a legacy-shaped `SlideSpec` to `SlidePlan -> ArtDirection -> Bento` records. It guarantees deterministic purpose, message, evidence, visual metaphor, layout recipe, 1–5 cells, 48px safe margin, 20px gap, and art direction metadata. It is not imported by runtime code and does not alter generated output. Q1-B's explicit gap is separately authorized production integration of this seam plus deterministic geometry probes; until then Q1-A records an evaluation baseline only.

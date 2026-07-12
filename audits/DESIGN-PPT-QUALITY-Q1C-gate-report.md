# Gate Report: DESIGN-PPT-QUALITY-Q1C

Decision: CONDITIONAL GO pending Luna re-review — the Luna P1 evidence-chain repair is implemented and locally verified; V0 browser-render evidence and anonymous review material are ready, while the final public-reference quality gate remains NO-GO.

## Evidence

- Existing local Microsoft Edge rendered the fixed 50 candidate SVG pages and 50 legacy HTML preview pages at 1920x1080 through a temporary `127.0.0.1` server. Each launch explicitly used `--proxy-server=direct://`, `--proxy-bypass-list=*`, the resolver deny rule `MAP * 0.0.0.0, EXCLUDE 127.0.0.1`, and a disposable `--user-data-dir`.
- `png-proof.json` records 100 screenshots, source SHA-256 values, PNG SHA-256 values, viewport, browser executable, the explicit direct-proxy protocol, and a root-level reconciliation key under ignored local evaluation artifacts.
- The independent `verify-q1-visual-evidence.ts` parser accepted the current proof: 100/100 source SHA-256 values, 100/100 PNG SHA-256 values, and 100/100 1920x1080 PNG headers matched the recorded evidence; distribution was 50 candidate plus 50 legacy-preview.
- The V0 report now passes for F01–F05: each fixture has 10 verified 1280x720 SVGs and 10 verified 1920x1080 candidate PNGs.
- The review pack has 50 deterministic neutral pair IDs and only `left.png`/`right.png` reviewer filenames. The reconciliation key is outside the reviewer directory. The rubric is fixed at seven 1–7 dimensions and requires three or more non-implementer reviewers.

## Checks

- Q1 evaluator tests: 13 passed, including the direct-proxy/loopback/temporary-profile/100-capture/root-reconciliation static contract.
- Daemon TypeScript build: passed.
- Baseline generation: five decks / 50 pages, V0=true, V1=true, V2=`缺模型`.
- Local Edge capture: 100 1920x1080 PNGs, 50 candidate plus 50 legacy-preview; generated proof timestamp `2026-07-12T16:47:42.557Z`.
- `git diff --check`: passed.

## Boundary and remaining gate

The review package compares the Q1 candidate to the previous local baseline only. Public-reference images remain metadata-only and are neither fetched nor copied, so the package cannot itself prove parity with the public examples. The final gate requires:

1. Three or more independent non-implementer reviewers to complete the anonymous Q1 candidate-versus-baseline rubric.
2. A human visual comparison against the supplied public reference in its original location, without copying it into the repository or review pack.
3. PowerPoint and WPS open/edit checks of the generated PPTX files.
4. Optional V2 only if the exact locally provisioned OpenCLIP weight is available and hashes to the frozen contract; no download or substitute is permitted.

Until those conditions are met, the project must not claim that it has reached the public-reference visual baseline.

# Task Packet: DESIGN-PPT-QUALITY-Q1C

Status: COMPLETE LOCAL EVIDENCE — final public-reference quality gate remains pending independent human review.

Goal: capture deterministic local browser PNG evidence for Q1's 50 fixed pages and prepare a label-free candidate-versus-baseline review pack without downloading, copying, or embedding public reference images.

Acceptance:

1. Use an already-installed local browser against a temporary loopback-only HTTP server; do not download a browser or access external resources. The browser must explicitly use `--proxy-server=direct://`, `--proxy-bypass-list=*`, a temporary profile, and a resolver deny rule whose only exception is `127.0.0.1`.
2. Capture 50 candidate SVG pages and 50 legacy-preview pages as non-empty 1920x1080 PNGs, with source and PNG SHA-256 records.
3. Update V0 only when every candidate SVG and PNG page has verified dimensions.
4. Create exactly 50 deterministic, anonymous left/right candidate-versus-baseline pairs and keep the reconciliation key outside the reviewer package.
5. Preserve the fixed 1–7 rubric and require three or more non-implementer reviewers; do not mark ratings collected.
6. Parse the emitted proof and independently recompute every source/Png SHA-256 and every PNG dimension before accepting the capture run.

Non-goals: public-reference image retrieval, public-reference comparison automation, OpenCLIP weights/download, provider calls, PowerPoint/WPS automation, production changes, deployment, database work, or a claim that the public-reference visual threshold passed.

Gate Report: `audits/DESIGN-PPT-QUALITY-Q1C-gate-report.md`.

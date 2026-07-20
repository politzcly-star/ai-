# Task Packet: Word MVP-B Content and Layout Quality

Task ID: `WORD-MVP-B-QUALITY`  
Status: **FROZEN — Human GO received 2026-07-20; technical-production route authorized**

## Goal

Upgrade the existing Word module from deterministic placeholder copy to a bounded, structured-report pipeline: a single injected text composer produces a validated `ReportPlan`; deterministic HTML and DOCX renderers apply one shared editorial business-report design system. Product acceptance remains reserved for the Human visual gate.

## Route and baseline

- S4 formal delivery: implementation → native verification → render-and-inspect → independent Luna review → Gate Report.
- Worktree/branch: `D:\taolong-ai-worktrees\ppt-clean-geometric`, `feature/ppt-clean-geometric`.
- Frozen HEAD: `0050852010956b376f603035d67e2944f566f5c9` (`0050852` short); worktree was clean.
- Preserve inherited release-chain fixes, including `cf0f7c0` and `0050852`; do not alter historical Word or production Gate reports.
- Screenshot evidence `C:\Users\32027\AppData\Local\Temp\codex-clipboard-598ab6d6-95fd-4932-b0bb-f44dbce55fcd.png` was inspected. It belongs to the separate “原型” project, not Word. It supplies a negative visual baseline only: avoid crowded hierarchy, `1. 01` double numbering, weak paragraph rhythm, and missing report structure.

## Scope and acceptance

1. Add Word-owned `ReportPlan` schema, style ids (`business-brief`, `formal-report`), and a single composer/provider port. Provider output is structured data only; HTML/CSS/OOXML are rejected. The production seam must explicitly fail when no approved text provider is configured; tests use fixtures/fakes and make no paid call.
2. Add style selection to the Word creation path and persist only compatible Word metadata. Business brief uses `standard_business_brief` + `memo_masthead`; formal report uses the same numeric tokens with the `editorial_cover` opening pattern.
3. Render validated ReportPlans deterministically as self-contained HTML and DOCX. DOCX uses Letter portrait, 1440-DXA margins, 9360-DXA content/table width, explicit Chinese font fallback, real headings, real numbering definitions, fixed table geometry, header/footer/page number, metadata and executive-summary callout.
4. Verify fixtures for the three fixed Chinese benchmark prompts. Each has Chinese title/summary, ≥3 meaningful sections, conclusion and next actions; no invented quantitative facts/sources and no `1. 01` numbering.
5. Preserve dual-artifact persistence, explicit failure and retry restoration, authentication and existing Word-project compatibility. No schema migration, price, charge, credit, provider call, deployment, production operation, or secret access.
6. Human waived the local/Human final visual Gate on 2026-07-20. Local DOCX/HTML visual evidence is supplementary only; a later independent production task owns real-provider creation, download, preview and final visual acceptance.

## Frozen design tokens

- Preset: `standard_business_brief` only (not mixed); Letter 12240×15840 DXA, 1440-DXA margins, header/footer distance 709 DXA, usable width/table width 9360 DXA, table indent 120 DXA.
- Fonts: `Microsoft YaHei`, `Noto Sans CJK SC`, `PingFang SC`, `Calibri`, sans-serif fallback. Body 11pt / 1.10, 0/6pt rhythm; H1 16pt `#2E74B5` (16/8pt); H2 13pt same (12/6pt); H3 12pt `#1F4D78` (8/4pt).
- Lists: true decimal `%1.` and bullet definitions, marker 360 DXA, text indent 720 DXA, 8pt after, 1.167 line spacing. Tables: fixed 9360-DXA grid, 120-DXA start/end and 80-DXA top/bottom cells, `#F2F4F7` header fill. The formal-report cover is a named opening override only.

## Allowlist

- `apps/daemon/src/modules/word/**`, `apps/daemon/tests/modules/word/**`, targeted Word eval/evidence files, necessary Word metadata/UI files under `apps/web/src/modules/word/**` and their focused tests, this Packet, and `audits/WORD-MVP-B-QUALITY-gate-report.md`.
- A minimal shared creation-field seam only if required for the style picker; no unrelated module behavior changes.

## Verification and stop conditions

- Focused daemon/web tests, contracts/daemon/web typecheck + build, focused legacy project regressions, `git diff --check`, Dockerfile static dependency boundary, DOCX XML/package audits, and no paid provider invocation.
- Render via the documents skill’s `render_docx.py`; inspect every resulting PNG at original/100% detail. Read-only Microsoft Word open and local desktop/mobile HTML inspection are required where available.
- Stop for a required schema migration, secret access, paid call, new model/price choice, unsafe shared-provider change, deployment/production action, or the same concrete blocker after three focused repairs.

## Non-goals

No PDF, automatic TOC, collaborative editing, template marketplace, charts, images, RAG, web research/citations, multi-agent orchestration, production pricing/credits, remote mutation, push/PR, deployment, restart, Nginx/Docker remote action, database mutation, or cleanup outside this worktree.

## Gate semantics

The historical `WORD-MVP` PASS remains an infrastructure-only Gate. The current endpoint is **TECHNICAL READY FOR PRODUCTION ACCEPTANCE**, not product PASS. The Human waiver applies only to local visual finalization; it does not waive technical verification, independent review, release repair protection, or later production acceptance.

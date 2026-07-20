# Gate Report: Word MVP-B Content and Layout Quality

Task: `WORD-MVP-B-QUALITY`  
Decision: **TECHNICAL READY FOR PRODUCTION ACCEPTANCE**

## Scope and baseline

- Packet: [WORD-MVP-B-QUALITY](../tasks/WORD-MVP-B-QUALITY.md).
- Baseline: clean `feature/ppt-clean-geometric` at `0050852`; inherited release fixes `cf0f7c0` and `0050852` are preserved.
- The supplied screenshot is a negative layout reference from a separate “原型” project, not a Word artifact.
- No production, deployment, remote write, paid provider invocation, billing/credits change, database mutation, or secret read occurred.

## Implemented evidence

- Word now has a structured `ReportPlan` contract and injected `WordTextProvider`/composer port. Provider output must be JSON and is validated before deterministic rendering; unavailable, timeout/provider and invalid JSON failures are explicit. There is no fixed `makeContent()` success fallback.
- The runtime adapter uses the existing `AiTextProvider` only when the already-configured daemon provider is enabled. It does not set price or charge credits.
- `business-brief` and `formal-report` render a shared-token HTML/DOCX design: Letter/1440-DXA margins, Chinese fallback fonts, real heading styles, real numbering definitions, fixed 9360-DXA table geometry, executive summary, footer/page field, and core metadata.
- Three fixed Chinese benchmark fixtures now exercise the injected fake provider through the composer. They require Chinese title/summary, three sections, conclusion/actions, no double numbering/markup, and reject overt invented source/citation or quantitative claims.
- Evidence fixtures are regenerated after each renderer edit; previous hash values are invalidated pending the final visual-render iteration. Microsoft Word COM opened the pre-header revision read-only: 2 pages and 27 paragraphs each; no save occurred. This is structural/open evidence only, not a visual Gate.

## Checks

| Check | Result |
| --- | --- |
| daemon Word renderer/routes/benchmark tests | PASS, 10 tests |
| web Word definition test | PASS, 1 test |
| daemon typecheck | PASS |
| web typecheck | PASS |
| `git diff --check` | PASS |
| DOCX render -> PNG -> every-page inspection | **BLOCKED**: `render_docx.py` cannot launch `soffice` (`WinError 2`); the two render directories are empty. |
| local HTML desktop/390x844 visual inspection | NOT RUN; render Gate blocker takes precedence. |
| three benchmark fixtures and structured no-invention checks | PASS; tests use injected fakes and no paid provider. |

## Independent Luna review

Luna independently reviewed the final ReportPlan, provider boundary, route/retry behavior, HTML/OOXML safety, template branches and tests. Initial P1 findings (header/footer/page field, core properties, XML 1.0 sanitization, and retry-read safety) were repaired and re-reviewed. Final result: **GO, no P0/P1**.

## Human waiver and remaining acceptance

On 2026-07-20 Human waived the local/Human final visual Gate and selected later production real-provider acceptance. This waives local PDF/PNG and HTML screenshots as blocking evidence only. It does not waive tests, builds, provider failure behavior, rollback protection, independent technical review, or protection of `cf0f7c0`/`0050852`. The later production task must perform real text-provider generation, HTML/DOCX preview/download and visual acceptance; this report must not be read as product PASS or deployment authorization.

## Final technical checks

- Daemon Word suite: 3 files / 9 tests passed (renderer, human-prompt benchmarks, routes).
- Web Word/new-project/mobile suite: 3 files / 17 tests passed.
- Contracts, daemon and web typechecks passed; daemon build and PowerShell-compatible web production build passed.
- `git diff --check` passed. No provider call, billing operation, deployment, push, or production mutation occurred.
- Local visual artifacts are supplementary and not a release claim under the Human waiver. LibreOffice install did not complete because the package source timed out; Word native rendering remains a production-acceptance task.

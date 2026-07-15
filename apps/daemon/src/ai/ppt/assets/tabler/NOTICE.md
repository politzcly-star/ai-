# Tabler Icons subset notice

This directory contains one selected Tabler Icons SVG used by the R10 Clean
Geometric opener as the identified information role `signal-direction`.

- Upstream: https://github.com/tabler/tabler-icons
- Pinned upstream tag: `v3.34.1`
- Upstream commit: not locally verified (intentionally not invented).
- Retrieval record: 2026-07-14; no generation-time network fetch.
- License: MIT; see `LICENSE` in this same vendored directory.
- License SHA-256: `b740a1d46122672da62833e97f7e7c8a13fa85cbc7445b584b297cc00dde93db`
- Selected file: `chart-line.svg`
- SHA-256: `430b9bf7ffa1c149a306a72f735b6d55926c5cdec53942a087f8233adb7da3a7`
- Office compatibility normalization: the selected local payload pins the
  otherwise inherited `stroke` attribute to `#0B5FFF`; its exact UTF-8 bytes
  (including the terminal LF) are the exported R10 payload and are verified
  against the PPTX package media in the focused test suite.

No network fetch occurs during presentation generation. Intake accepts only this
audited SVG subset and the R10 validator rejects external URLs, scripts, event
handlers, images, `<use>`, embedded fonts, and stylesheets.

# Gate Report: DESIGN-PPT-MVP-M4

Task: `DESIGN-PPT-MVP-M4`  
Decision: GO — local demonstration acceptance  
Branch: `feature/design-mvp-ppt`  
Baseline: `50d50b6`  
Evidence commits: `4e73bab`, `2608683`

## Scope and safety

M4 adds only a deterministic local acceptance eval, client demo scripts, and a human PowerPoint/WPS checklist. No application behavior, schema, auth, billing, provider configuration, credential, production data, deployment, restart, or real database action changed.

## Local acceptance evidence

`corepack pnpm --filter @taolong/daemon build` passed.

`corepack pnpm exec tsx evals/ppt-agent/run-m4-local-acceptance.ts` passed with four generated fixtures and one invalid-input rejection:

- Chinese business review, marketing proposal, and project solution;
- low-content fallback;
- non-PPT-intent rejection.

All generated fixtures request and produce 10 slides. Each produced a non-empty PPTX (347–397 KB) and preview (42–45 KB). The eval verifies ZIP/XML entries `[Content_Types].xml`, `ppt/presentation.xml`, slide XML count against the spec, non-empty preview, and the invalid route.

The existing no-browser visual smoke passed 2/2. Focused daemon coverage passed: the M4 reviewer independently recorded 7 files / 32 tests plus `ppt-agent-route` 16/16, covering revision, uncharged rollback snapshot, cleanup, and ticket no-repeat-charge protection. M3B Studio web coverage remains 2 files / 6 tests. `git diff --check` passed.

## Browser and human acceptance boundary

The repository's Playwright screenshot smoke was attempted and skipped because root `playwright`/`playwright-chromium` cannot be resolved. The local Edge executable exists, but an executable alone is not browser acceptance; no dependency was installed, browser downloaded, or Edge driver path run. Daemon-owned Puppeteer exists for its existing PDF purpose but was not repurposed as an Edge runner and is not presented as Playwright evidence.

The documentation supplies three to five client-demo scripts and a PowerPoint/WPS checklist. Actual PowerPoint and WPS open/edit results remain a required human-provided record; this Gate does not claim they occurred. A CI/browser runner with Playwright and the human checklist are the follow-on evidence for that external boundary.

## Review and repair

Initial Luna review found two P1 evidence defects: a fixture requested 12 pages while accepting 10, and the browser limitation was imprecise. `2608683` aligns the request and assertion at 10 slides and records the exact Edge/Playwright/Puppeteer situation. The final Luna re-review is **GO**, with no P0/P1.

## Known limits

- Full web typecheck remains blocked by pre-existing repository type errors.
- `pnpm guard` retains the pre-existing 11 residual JavaScript-file failure; M4 adds TypeScript only.
- Playwright screenshot and human PowerPoint/WPS compatibility are intentionally not inferred from deterministic local tests.

## Rollback

M4 changes are isolated docs/eval commits and can be reverted back to `50d50b6` without data or production impact.

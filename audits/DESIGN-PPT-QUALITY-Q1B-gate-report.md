# Gate Report: DESIGN-PPT-QUALITY-Q1B

Status: CONDITIONAL GO for local renderer integration; NO-GO for the public-reference visual-quality claim.

## Scope evidence

The runtime change is confined to `apps/daemon/src/ai/ppt/`: deterministic quality planning, PPTX family rendering, and preview family rendering. Q1 evaluation files add offline SVG evidence and tests. No provider call, network asset, lockfile, web/API, database, deployment, secret/config, billing, artifact/revision, or observability code changed.

## Acceptance evidence

- Five safe bento families are selected from unchanged legacy slide types: focus, comparison, path, ecosystem, data.
- The PPTX renderer consumes the plan before its legacy type renderer; the preview consumes the same family decision.
- The fixed runner generated 5 decks/50 pages with two-run replay equality and 50 local 1280x720 sanitized SVG pages. All five deck-level V1 conjunctions pass after actual-SVG parsing; it persists individual page schemas, checks, and probe evidence. V0 remains false because no local 1920x1080 PNG renderer is installed.
- Q1 V1 geometry/typography/focus probes treat emitted SVG markup as the only geometry/style source of truth. A strict allow-list parser verifies every visible element has a unique `data-q1-id` and matching `data-q1-role`/tag in the schema, then derives actual bounds, font sizes, fills and containing backgrounds from SVG attributes before checking rails, gaps, intersections, text collisions, clipping, contrast and primary focal treatment. This remains deterministic source/layout evidence, not a screenshot or Office rendering claim.
- SVG sanitizer tests default-deny all URL-bearing `href`/`xlink:href`/`src` attributes and style markup, in addition to scripts, foreign objects, embedded images, and event handlers.

## Checks

Passed:

```powershell
corepack pnpm --filter @taolong/daemon build
corepack pnpm --filter @taolong/daemon exec vitest --root ../.. run evals/ppt-agent/q1/evaluator.test.ts
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/ppt-agent.test.ts tests/ppt-agent-preview.test.ts tests/ppt-quality-plan.test.ts
corepack pnpm exec tsx evals/ppt-agent/run-q1-baseline.ts
git diff --check
```

The focused regression suite additionally mutates emitted bytes (off-canvas `rect`, overlapping layout, inserted visible `rect`/`text` without Q1 identity, font size, fill, role, and `url()` presentation value). Each mutation fails the relevant probe rather than inheriting a pass from the external schema.

Unavailable without downloading tooling:

- Puppeteer launch reports that its matching Chrome binary is not installed; therefore normalized 1920x1080 PNG evidence is absent and V0 remains false.
- Exact frozen OpenCLIP weights are absent; V2 is unavailable, not substituted.

## Residual gap to Human target

Preview/PPTX consistency evidence is limited to their shared deterministic `createSlidePlan(...).family` selection. Responsive preview geometry and Office layout are not asserted equivalent to the SVG candidate layout; cover fallbacks are excluded from the five-family quality claim.

No public-case equivalence is claimed. Required next evidence is: a local approved browser/renderer producing PNG contact sheets, independent blind review against supplied reference cases, and PowerPoint/WPS inspection. If blind review is below the frozen threshold, likely missing capabilities are a richer licensed asset system, more varied visual design rules, and an explicitly authorized visual iteration loop—not an unverified claim that the current model is the sole bottleneck.

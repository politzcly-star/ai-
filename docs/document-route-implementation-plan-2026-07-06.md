# Document / Word Route Implementation Plan

Date: 2026-07-06

Route: `feature_discovery + structural_localization + review_gated`

S-level: `S2`, delegated document-route worktree, planning and source localization only.

Worktree: `D:\taolong-ai-worktrees\document`

Branch: `feature/document-route`

Baseline: `71ee694` (`baseline: local phase5d source`)

## Scope And Boundaries

This pass does not implement production code and does not deploy. It maps the existing web, daemon, and contract entry points for document/Word work, then proposes the smallest implementation path for a future `document-agent`.

Allowed changes in this pass:

- Write planning documentation under `D:\taolong-ai-worktrees\document\docs`.
- Keep `D:\ai淘龙\docs\document-route-plan-2026-07-06.md` as the cross-thread route plan.

Blocked in this pass:

- No production deploy, server mutation, database write, or secret inspection.
- No changes to `D:\taolong-ai-src`, PPT worktree, dashboard worktree, or production source.
- No `.env*`, private key, cookie, token, raw production log, or database-sensitive content access.

## Product Target

The Word route should create high-quality business documents, not portrait PPT pages. The output target is a `.docx` document that can also be rendered to PDF with stable pagination.

MVP quality target:

- Cover page with title, subtitle, organization/date metadata.
- Table of contents with page numbers after PDF rendering.
- Executive summary.
- Clear H1/H2/H3 section hierarchy.
- Business tables with captions and sane cross-page behavior.
- Header/footer with document title, date, and page numbers.
- Figure/table captions.
- References and appendix sections when the prompt asks for formal material.
- Chinese font behavior that survives DOCX to PDF rendering without tofu boxes, fallback spacing, or broken line-height.

## Current Entry Point Map

### Daemon File System And Classification

`apps/daemon/src/projects.ts`

- `writeProjectFile` writes generated files into the project folder and returns `ProjectFile`.
- `readProjectFile` and `resolveProjectFilePath` power download, preview, and raw serving.
- `mimeFor` already maps `.docx` to `application/vnd.openxmlformats-officedocument.wordprocessingml.document`.
- `kindFor` already maps `.docx` to `document`, `.pdf` to `pdf`, `.pptx` to `presentation`, and `.xlsx` to `spreadsheet`.
- `sanitizeName` preserves Chinese filenames, which is important for generated Chinese Word documents.

`apps/daemon/tests/project-classifiers.test.ts`

- Already covers `.docx` as `document` and MIME classification.

Implication: Word MVP does not need a new storage system or file kind. It should write `.docx` through `writeProjectFile`.

### Daemon Preview And Download

`apps/daemon/src/document-preview.ts`

- `buildDocumentPreview` supports `pdf`, `document`, `presentation`, and `spreadsheet`.
- DOCX preview reads `word/document.xml` and extracts paragraph text.
- PDF preview shells out to `pdftotext` with a concurrency limiter.
- ZIP/XML size limits and entity rejection are already in place.

`apps/daemon/src/server.ts`

- `GET /api/projects/:id/files` lists project files.
- `GET /api/projects/:id/files/:name/preview` calls `buildDocumentPreview`.
- `GET /api/projects/:id/files/*` and `GET /api/projects/:id/raw/*` serve project files.
- `POST /api/projects/:id/files` uploads or writes user-provided content.
- `GET /api/projects/:id/archive` and `POST /api/projects/:id/archive/batch` provide ZIP downloads.
- `POST /api/projects/:id/export/pdf` exports HTML artifacts through the desktop PDF bridge only; it is not a general DOCX to PDF service.
- `GET /api/projects/:id/export/png|jpg` captures HTML artifacts, not DOCX.

Implication: generated DOCX files will already appear in the file list, can be downloaded/opened, and have text preview. PDF rendering for Word deliverables needs a new local verification path, not reuse of the current HTML desktop PDF route.

### Existing PPT Agent Pattern

`apps/daemon/src/ppt-agent.ts`

- `createPptAgentDelivery` is the best implementation analogue.
- It classifies intent, detects language, collects requirements, optionally calls a model planner, falls back to deterministic spec generation, validates/repairs the spec, renders PPTX, renders HTML preview, and runs quality checks.
- It returns generated buffers, preview HTML, file names, message text, spec metadata, and checks.

`apps/daemon/src/server.ts`

- `POST /api/projects/:id/ppt-agent` handles auth, project ownership, prompt validation, AI config, points billing, planner wiring, file naming, file writes, rollback on billing failure, and a typed JSON response.

`apps/web/src/providers/registry.ts`

- `createPptAgentDeck` posts to `/api/projects/:id/ppt-agent`.

`apps/web/src/components/ProjectView.tsx`

- `shouldUsePptAgent` is a conservative frontend intent gate when no attachments/comment attachments are present.
- The send path shows staged status events, calls `createPptAgentDeck`, attaches produced files to the assistant message, refreshes files, and opens the preview HTML.

Implication: Document MVP should follow the same vertical route shape, but with a Word-specific spec and renderer. Do not overload `ppt-agent`.

### Web File Viewing

`apps/web/src/providers/registry.ts`

- `ProjectFilePreview` supports `pdf`, `document`, `presentation`, and `spreadsheet`.
- `fetchProjectFilePreview` calls `/api/projects/:id/files/:name/preview`.
- `projectFileUrl` points to raw project file serving.

`apps/web/src/components/FileViewer.tsx`

- `DocumentPreviewViewer` renders preview sections for DOCX/PDF/PPTX/XLSX.
- `FileActions` already exposes Download and Open for any project file.

Implication: The first implementation can produce a `.docx` and optional `-preview.html`; the `.docx` needs no new viewer for download/open/basic preview. A polished Word-specific preview can come later.

### Contracts And Artifact Manifest

`packages/contracts/src/api/files.ts`

- `ProjectFileKind` already includes `document` and `pdf`.
- `ProjectFile` has optional `artifactKind` and `artifactManifest`.

`packages/contracts/src/api/artifacts.ts`

- `ArtifactExportKind` currently allows `html`, `pdf`, `zip`, `pptx`, `jsx`, `md`, `svg`, and `txt`.
- It does not include `docx`.

`apps/daemon/src/artifact-manifest.ts`

- `ALLOWED_EXPORTS` also does not include `docx`.
- Legacy markdown artifacts infer `md`, `html`, `pdf`, and `zip`, not Word exports.

Implication: Avoid representing Word MVP as an artifact manifest export until the route deliberately expands artifact exports to `docx`. For MVP, generated Word files should be ordinary project files produced by a dedicated route.

## Recommended MVP Architecture

Add a new vertical slice named `document-agent`.

### New Daemon Module

Recommended file:

- `apps/daemon/src/document-agent.ts`

Recommended exported surface:

- `DocumentAgentDelivery`
- `DocumentSpec`
- `DocumentSection`
- `DocumentSpecPlanner`
- `createDocumentAgentDelivery(input)`
- `validateDocumentSpec(spec)`
- `repairDocumentSpec(spec, requirements)`

Recommended `DocumentSpec` fields:

- `title`
- `language`
- `documentType`: `consulting-report | meeting-minutes | project-proposal | financial-analysis | healthcare-explainer | government-brief | general-business`
- `audience`
- `metadata`: organization, author, date, confidentiality level when relevant.
- `cover`
- `toc`
- `executiveSummary`
- `sections`: nested section tree with heading level, paragraphs, bullets, tables, figures, callouts.
- `tables`: captioned business tables with header rows and width intent.
- `references`
- `appendices`
- `style`: font family hints, heading scale, table style, header/footer policy.

Word-specific validation should reject:

- Empty title or missing body sections.
- Flat slide-like lists with no document hierarchy.
- Excessive title/heading length.
- Tables without headers or captions.
- Unsupported language.
- Unknown document type.
- Missing summary for long-form reports.

### DOCX Renderer

Two implementation choices are viable:

1. Add a `docx` package dependency and render through its document model.
2. Generate minimal OpenXML with `JSZip`, reusing the existing ZIP dependency.

Recommendation for MVP: prefer a maintained `docx` package if it supports the needed header/footer, numbering, styles, tables, captions, and page breaks cleanly. If dependency review blocks that, use controlled OpenXML generation with `JSZip` as a fallback.

Renderer must produce:

- `[Content_Types].xml`
- `_rels/.rels`
- `docProps/core.xml`
- `word/document.xml`
- `word/styles.xml`
- `word/numbering.xml`
- `word/settings.xml`
- `word/_rels/document.xml.rels`
- Optional `word/header*.xml` and `word/footer*.xml`

### Preview HTML

The MVP should also write a `-preview.html` for quick in-app reading, but this preview is not the source of truth. It should be a readable companion with:

- Cover summary.
- TOC-like navigation.
- Section headings.
- Tables approximating DOCX content.
- Data markers for automated smoke, such as `data-document-agent="mvp"` and `data-document-type="consulting-report"`.

### New Daemon Route

Recommended route:

- `POST /api/projects/:id/document-agent`

Place near the existing `ppt-agent` route in `apps/daemon/src/server.ts`.

The route should mirror the safe parts of `/ppt-agent`:

- Auth required.
- Project ownership check.
- Non-empty prompt validation.
- AI config validation only when model planning is enabled.
- Points balance precheck.
- Planner wiring via `generateAiText`.
- `createDocumentAgentDelivery`.
- Unique file names, for example:
  - `<base>.docx`
  - `<base>-preview.html`
  - `<base>.pdf` only when a reliable local converter is available.
- Write files with `writeProjectFile`.
- Charge points after generation and before response, with rollback of saved files if charge fails.
- Error code `DOCUMENT_GENERATION_FAILED`.

### Contracts

Recommended new pure contract file:

- `packages/contracts/src/api/document-agent.ts`

Recommended types:

- `DocumentAgentCreateResponse`
- `DocumentAgentCheckSummary`
- `DocumentAgentDocumentType`

Export from:

- `packages/contracts/src/index.ts`

Do not put daemon internals, filesystem details, Express types, or renderer implementation in contracts.

### Web Provider

Recommended changes:

- `apps/web/src/providers/registry.ts`
  - Add `DocumentAgentCreateResponse`.
  - Add `createDocumentAgentDocument(projectId, prompt)`.

Use the same error handling shape as `createPptAgentDeck`, with user-facing Chinese fallback:

- `文档生成失败，请稍后重试`
- `积分不足，请充值后再试`

### Web Trigger

Recommended changes:

- `apps/web/src/components/ProjectView.tsx`
  - Add `shouldUseDocumentAgent(prompt, attachments, commentAttachments)`.
  - Place it after the PPT check or make the two gates mutually exclusive.
  - Show staged status events:
    - `正在理解文档类型和受众`
    - `正在规划章节、摘要、目录和表格`
    - `正在生成 DOCX 并创建预览`
    - `正在进行版式和结构检查`
  - Attach produced `.docx` and preview files to the assistant message.
  - Refresh project files.
  - Open the preview HTML if produced, otherwise open the `.docx` file.

Intent gate should be conservative:

- No attachments/comment attachments in MVP.
- Must mention document/report/Word/DOCX or Chinese equivalents such as `文档`, `Word`, `docx`, `报告`, `方案书`, `会议纪要`, `说明文档`, `财务分析`, `政务说明`.
- Must include a creation verb such as `生成`, `写`, `整理`, `制作`, `帮我`, `create`, `generate`, `write`, `make`, `build`.
- Must not include PPT/deck/slide keywords.

### Existing Viewer

No required MVP change in `apps/web/src/components/FileViewer.tsx`.

The current `DocumentPreviewViewer` is sufficient for basic DOCX text preview and file actions. Later phases may add a page-rendered PDF/PNG preview, but that should be driven by the render acceptance route rather than guessed from DOCX XML text extraction.

## Minimum File Set For Implementation

Expected code files:

- `apps/daemon/src/document-agent.ts`
- `apps/daemon/src/server.ts`
- `packages/contracts/src/api/document-agent.ts`
- `packages/contracts/src/index.ts`
- `apps/web/src/providers/registry.ts`
- `apps/web/src/components/ProjectView.tsx`

Expected package files if adding a renderer dependency:

- `apps/daemon/package.json`
- `pnpm-lock.yaml`

Expected tests:

- `apps/daemon/tests/document-agent.test.ts`
- `apps/daemon/tests/document-agent-route.test.ts`
- `apps/web/tests/components/ProjectView.document-agent.test.tsx` or the nearest existing ProjectView send-flow test file.
- `packages/contracts/tests/document-agent.test.ts` only if runtime contract helpers are added; pure type exports do not need a runtime test.

Optional later files:

- `evals/document-agent/run-docx-structure-smoke.mjs`
- `evals/document-agent/run-docx-render-smoke.mjs`
- `evals/document-agent/samples/*.json`

## Reusable PPT Route Capabilities

Reusable:

- Intent and language detection approach.
- Scenario/document-type recognition pattern.
- Planner + deterministic fallback architecture.
- Spec validation and repair before rendering.
- Generated preview HTML as companion artifact.
- Route-level auth, AI config, points precheck, file write, charge, rollback.
- Public API smoke style after production deployment.
- Sample-set benchmark and scorecard discipline.
- Phase 5-D lesson: automated scores are insufficient without real rendered artifacts.

Not reusable directly:

- Slide layouts, slide count logic, title scaling, chart layout, and presentation visual grammar.
- PPT thumbnail acceptance as a proxy for full-page quality.
- HTML artifact PDF export route as DOCX/PDF validation.

Word-specific design required:

- Hierarchical long-form structure.
- TOC, headers, footers, page numbers.
- Paragraph spacing, numbering, references, appendices.
- Tables spanning pages.
- Captions and cross-references.
- DOCX package structure and style definitions.
- DOCX to PDF to PNG render checks.
- Chinese font and pagination behavior.

## MVP Sample Set

Each sample should have a short prompt, expected document type, target page range, and required visual/structural assertions.

1. Consulting report
   - Prompt: `生成一份关于连锁餐饮品牌数字化增长的咨询报告，包含封面、目录、执行摘要、市场洞察、策略建议、路线图、风险和附录。`
   - Assertions: cover, TOC, executive summary, H1/H2 hierarchy, roadmap table, appendix.

2. Meeting minutes
   - Prompt: `整理一份项目周会会议纪要，包含参会人、议题、决议、行动项、负责人和截止日期。`
   - Assertions: compact title area, structured metadata, action table, no PPT-like cards.

3. Project proposal
   - Prompt: `写一份企业知识库建设项目方案书，包含背景、目标、范围、实施计划、预算、交付物、验收标准。`
   - Assertions: formal sections, schedule table, budget table, acceptance criteria.

4. Financial analysis
   - Prompt: `生成一份季度财务分析报告，包含收入、成本、毛利、现金流、关键指标、风险提示和管理建议。`
   - Assertions: numeric tables, captions, right-aligned numbers, footnotes or assumptions.

5. Healthcare explainer
   - Prompt: `生成一份慢病管理服务说明文档，面向社区居民，包含服务对象、流程、注意事项、常见问题和隐私说明。`
   - Assertions: plain-language structure, caution callouts, FAQ, readable Chinese typography.

6. Government service brief
   - Prompt: `生成一份政务事项办理说明文档，包含办理条件、材料清单、流程、时限、咨询方式和附录表格。`
   - Assertions: formal heading hierarchy, material checklist table, header/footer, appendix.

## Render Acceptance

The acceptance gate must inspect real rendered output, not only JSON/spec scores.

### Local Structural Checks

For each generated DOCX:

- Open the DOCX as ZIP.
- Assert required OpenXML parts exist.
- Assert `word/document.xml` contains title, summary, headings, body sections, table XML, and no placeholder text.
- Assert `word/styles.xml` contains named heading/body/table styles.
- Assert `word/numbering.xml` exists when lists or TOC-like numbering are used.
- Assert headers/footers exist when the spec requires them.
- Assert compressed/uncompressed size stays within project preview safety limits.

### DOCX To PDF/PNG Visual Gate

Preferred render pipeline for verification:

1. Convert DOCX to PDF with LibreOffice headless (`soffice --headless --convert-to pdf`) when available.
2. Render PDF pages to PNG using Poppler (`pdftoppm` or `pdftocairo`) when available.
3. Inspect page PNGs at full page scale, not only thumbnails.

Required visual assertions:

- First page is a cover, not a dense content page.
- TOC page has entries and page numbers after conversion.
- Headings do not collide with body text.
- Tables keep headers readable and do not crush columns.
- Cross-page tables remain understandable.
- Header/footer/page numbers are present and not clipped.
- Chinese glyphs render correctly without tofu boxes.
- No title overgrowth, card stacking, or label collision inherited from PPT habits.
- Blank pages are intentional only when a section/page break requires them.

Automated checks can flag blank pages, tiny text, oversized headings, suspicious overlap, and missing rendered text, but final acceptance still needs human screenshot review for the MVP.

## Suggested Local Commands For Implementation Phase

Run from `D:\taolong-ai-worktrees\document`.

Documentation-only verification:

```powershell
git diff --check
git status --short
```

After code changes:

```powershell
corepack pnpm --filter @taolong/contracts typecheck
corepack pnpm --filter @taolong/daemon typecheck
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/document-agent.test.ts tests/document-agent-route.test.ts
corepack pnpm --filter @taolong/web typecheck
corepack pnpm --filter @taolong/web test -- ProjectView
corepack pnpm guard
corepack pnpm typecheck
```

Render gate when tools are installed:

```powershell
soffice --headless --convert-to pdf --outdir .tmp\document-render .tmp\document-render\sample.docx
pdftoppm -png .tmp\document-render\sample.pdf .tmp\document-render\page
```

If render tools are missing, record a narrow skipped reason and validate DOCX ZIP structure plus in-app preview, then defer PDF/PNG acceptance to a machine with LibreOffice and Poppler.

## Production Final Acceptance Flow

Not for this pass. When a later thread is explicitly authorized to deploy:

1. Build and run local gates for contracts, daemon, web, and document-agent tests.
2. Run the six-sample DOCX generation benchmark.
3. Convert each DOCX to PDF and page PNG.
4. Human-review full-size PNG pages for layout, pagination, tables, TOC, headers/footers, and Chinese fonts.
5. Run public API health smoke only after deployment.
6. Generate one production sample through the public UI/API, download DOCX/PDF, and inspect rendered pages.
7. Keep rollback ready to the previous production image and route state.

## Risks And Rollback

Risks:

- DOCX renderer dependency may not support all required Word constructs cleanly.
- Headless DOCX to PDF conversion can differ across OS/font environments.
- Chinese fonts may render differently between local Windows, Linux container, and production.
- TOC page numbers usually require field update/conversion, not static XML text alone.
- Tables spanning pages are the highest visual-risk area.
- Frontend intent gate may accidentally route general chat to document generation if too broad.
- Billing rollback must delete any written generated files if charge fails.

Rollback strategy for future implementation:

- Keep route addition isolated behind `/api/projects/:id/document-agent`.
- Keep web trigger conservative; disable by removing or tightening `shouldUseDocumentAgent`.
- Generated files are ordinary project files and can be deleted without schema migration.
- Avoid schema changes in MVP.
- Avoid artifact manifest `docx` export changes until there is an explicit artifact-export design.

## Shared Boundary With PPT And Dashboard Routes

Shared with PPT:

- Planning/spec/validate/repair/render/check architecture.
- Auth, AI config, billing, project file writes, rollback, and response shape discipline.
- Sample-set benchmark and real artifact render acceptance.

Kept separate from PPT:

- Document spec, renderer, tests, samples, and visual acceptance.
- No reuse of slide templates or slide layout vocabulary.
- No edits to PPT route unless a shared utility is deliberately extracted after both routes stabilize.

Shared with dashboard:

- Project file listing, raw file serving, download/open actions, and web provider conventions.
- Possible future use of live artifacts for preview companions.

Kept separate from dashboard:

- Dashboard route remains interactive/HTML artifact oriented.
- Word route remains document-file oriented with DOCX/PDF acceptance.
- Do not introduce dashboard dependencies into `document-agent`.

## Next Step

When implementation is authorized, start with the daemon pure module and tests:

1. Add `apps/daemon/src/document-agent.ts`.
2. Add DOCX structure tests for one deterministic consulting report.
3. Add `/api/projects/:id/document-agent` route only after pure generation is stable.
4. Wire web provider and conservative frontend trigger.
5. Add render smoke with DOCX to PDF/PNG once local tools are confirmed.

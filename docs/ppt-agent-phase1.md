# PPT Agent Phase 1 / 1.11

Route: `feature_plan + structural_localization + review_gated + deployment_route`.

## Goal

Phase 1 proves the delivery chain: PPT request -> `.pptx` -> HTML preview -> project files -> clean localized reply.

Phase 1.5 adds platform-model planning: the model produces strict `SlideSpec`, while the daemon owns validation, repair, PPTX rendering, preview rendering, quality checks, file save, and billing boundaries.

Phase 1.6 raises the demo bar: prompts require message/evidence/takeaway thinking, backend repair removes template traces and fills presenter notes, core business layouts get richer visual treatment, preview HTML reflects slide type, and quality checks include design complexity plus content-quality counters.

Phase 1.7 adds scenario-specific masters and stronger quality gates: pitch, annual review, launch, training, franchise, and product decks now carry different narrative frames, required slide-type mixes, preview scenario markers, and lightweight visual signatures. The backend records `contentDensityScore`, `scenarioFitScore`, `visualSignatureScore`, and `previewVisualBlocks` so the chain can reject fast but thin outputs.

Phase 1.8 upgrades the visible polish layer: generated PPTX pages and HTML previews now share a scene rail, scenario motif, and message/evidence/takeaway strip. The backend records `visualPolishScore` so regressions that fall back to plain cards or generic previews are caught before delivery.

Phase 1.9 moves from scenario badges to template assets: pitch, training, franchise, annual review, launch, and product decks should use different template packs, narrative pacing, and slide-type sequences. The acceptance bar is no longer "same deck with a different marker"; previews and delivery checks must expose template/preset evidence such as `data-template-pack` and `templateFitScore`.

Phase 1.10 raises the template bar from identity to visible richness: template packs must expose a Phase 1.10 polish marker, per-slide master frame, insight strip, and template band, plus varied visual structures such as hero, ribbon, panel, proof, and timeline treatments. Cross-scenario decks must differ by template signal, slide-type sequence, and visual marker signature, not only by `scenario` or `templatePack` id.

Phase 1.11 raises the content bar from visible template richness to page-level narrative strategy: each slide should carry a concise role, decision question, message, evidence, and takeaway. The model may plan storyline internally, but only strict SlideSpec JSON is returned. The backend repairs missing strategy fields, exposes safe preview markers, and rejects decks whose argument chain is too generic.

Phase 4 raises the visual usable-line bar: previews and PPTX output should expose a visible reading spine rather than only hidden metadata markers. The backend adds a per-slide `data-visual-usability="phase4"` marker, visible role / decision / takeaway rail, responsive preview guards, a PPTX master scene frame, and `visualUsabilityScore` so browser screenshot gates can catch blank, cramped, or non-readable visual regressions.

This still avoids full RAG, a template marketplace, image generation, and an online PPT editor.

## State Machine

1. `classifyIntent`: route only clear PPT/deck/slide requests to the PPT Agent.
2. `detectLanguageAndOutputPolicy`: infer input language and PPT language. Explicit language requests win.
3. `collectRequirements`: extract slide count, topic, scenario, theme, and template pack.
4. `buildPlannerPrompt`: ask the platform model for strict JSON only, with storyline, slide role, decision question, message/evidence/takeaway guidance, plus template-pack rhythm and proof pattern.
5. `modelPlanSlideSpec`: use the admin-configured provider/model when available.
6. `parseAndValidateSlideSpec`: parse JSON on the backend only; never expose JSON to the user.
7. `repairSlideSpec`: cap text, enforce slide count, ensure cover/closing, repair generic titles/bullets, fill speaker notes, avoid duplicate titles, enforce scenario-required slide types, restore the matching template pack, and derive missing `contentStrategy` fields.
8. `renderPptx`: use PptxGenJS to write a real PowerPoint file with richer cover/content/chart/comparison/matrix/process layouts, template-specific background motifs, and speaker notes when supported.
9. `renderPreview`: create an HTML preview saved beside the PPTX, including scenario badges, scene rail, scenario motif, insight strip, narrative strip, template/preset markers, Phase 1.10 visual structures, Phase 1.11 content markers, and type-specific chart/matrix/process/timeline/comparison previews.
10. `visualCheck`: verify non-empty preview, PPTX size, slide count, layout variety, design complexity, content density, scenario fit, visual signature, visual polish, visual richness, visual usability, template fit, narrative quality, no duplicate titles, no placeholder text, speaker notes coverage, and structured visual slide count.
11. `saveArtifact`: save `.pptx` and preview `.html` through project file persistence.
12. `finalResponse`: return localized natural language only, never JSON or tool logs.

If no model planner is available, the daemon can use a structured fallback. If a configured model fails or returns malformed JSON, the request fails with a friendly no-charge error.

## SlideSpec Schema

```ts
{
  title: string;
  language: 'zh-CN' | 'en-US';
  scenario: 'pitch' | 'annual' | 'launch' | 'training' | 'franchise' | 'product';
  templatePack: {
    id:
      | 'capital-story'
      | 'operations-review'
      | 'launch-stage'
      | 'learning-workshop'
      | 'partner-growth'
      | 'product-system';
    name: string;
    rhythm: string;
    proofPattern: string;
    preferredTypes: Array<
      | 'section'
      | 'content'
      | 'big-number'
      | 'chart'
      | 'comparison'
      | 'timeline'
      | 'matrix'
      | 'process'
      | 'case-study'
      | 'roadmap'
      | 'quote'
    >;
  };
  theme: {
    id:
      | 'tech-orange-dark'
      | 'minimal-orange'
      | 'investor-dark'
      | 'education-fresh'
      | 'enterprise-stable'
      | 'launch-show';
    style: string;
    primaryColor: string;
    accentColor: string;
    backgroundColor: string;
    textColor: string;
    fontFamily: string;
  };
  slides: Array<{
    type:
      | 'cover'
      | 'agenda'
      | 'section'
      | 'content'
      | 'big-number'
      | 'chart'
      | 'comparison'
      | 'timeline'
      | 'matrix'
      | 'process'
      | 'case-study'
      | 'roadmap'
      | 'quote'
      | 'closing';
    title: string;
    subtitle?: string;
    bullets?: string[];
    chart?: { title: string; labels: string[]; values: number[] };
    metrics?: Array<{ label: string; value: string; note?: string }>;
    visualIntent?: string;
    contentStrategy?: {
      role: string;
      decisionQuestion: string;
      message: string;
      evidence: string;
      takeaway: string;
    };
    speakerNotes?: string;
  }>;
}
```

## Language Policy

- Chinese input defaults to Chinese reply and Chinese PPT.
- English input defaults to English reply and English PPT.
- Explicit PPT language wins. Example: Chinese input with `PPT 内容用英文` creates an English PPT.
- Explicit reply language wins when present. Otherwise the reply follows the input language.
- Mixed unclear input defaults to Chinese.

## Save Location

PPT output is saved as normal project files under the existing project file root:

- `<slug>.pptx`
- `<slug>-preview.html`

The existing file APIs already support listing, previewing, and downloading `.pptx` files with `kind='presentation'`.

## Billing Boundary

- Check auth and balance before generation.
- Call the model and quality-check before charging.
- Save files before charging.
- Charge only after both delivery files are saved.
- If charge fails after save, delete the newly saved files and return `402` where applicable.
- If generation, model validation, save, or quality check fails, no retained charge.

## Acceptance Cases

- Chinese financing pitch request: Chinese reply, Chinese 10-slide deck, preview HTML, downloadable/openable `.pptx`, no JSON noise.
- English investor pitch request: English reply and English PPT.
- Chinese request with English PPT instruction: PPT content is English.
- English request with Chinese PPT instruction: PPT content is Chinese.
- 8+ slide decks use at least 6 layout types.
- 8+ slide decks must pass `designComplexity >= 24`, include at least 4 structured visual slides, have no duplicate titles, and contain no placeholder/template traces.
- 8+ slide decks must pass `contentDensityScore >= 72`, `scenarioFitScore >= 68`, `visualSignatureScore >= 75`, `visualPolishScore >= 82`, `visualRichnessScore >= 82`, `templateFitScore >= 78`, and `previewVisualBlocks >= 4`.
- 8+ slide decks must pass `narrativeQualityScore >= 78`; every slide should expose `contentStrategy.role`, `decisionQuestion`, `message`, `evidence`, and `takeaway`.
- Phase 1.10 template previews must expose `data-template-pack`, a `phase110` polish marker such as `data-template-polish="phase110"`, and per-slide `master-frame`, `insight-strip`, and `template-pack` markers.
- Phase 1.10 template previews must include multiple visual structure families, such as `template-hero`, `template-ribbon`, `template-panel`, `template-proof`, and `template-timeline`; if `delivery.checks.visualRichnessScore` exists it must be at least 80.
- Phase 1.11 content previews must expose `data-content-phase="phase111"`, `data-narrative-role`, `class="narrative-strip"`, and `data-content-strategy="message-evidence-takeaway"` without showing chain-of-thought or raw JSON.
- Phase 4 visual usability previews must expose `data-visual-usability="phase4"`, visible `class="visual-usability-rail"` elements, role/decision/takeaway usability parts, responsive preview CSS, and `visualUsabilityScore >= 84`.
- Financing, training, franchise, annual, launch, and product decks must differ by narrative role / decision-question signatures, not only by template visuals.
- 80%+ slides should have speaker notes or presenter guidance.
- Browser preview must include layout markers and type-specific visual blocks, not only a uniform bullet list.
- Financing, annual summary, training, franchise, launch, and product decks have visibly different structures.
- Pitch, training, franchise, annual, launch, and product decks must expose scenario-specific template/preset evidence in delivery metadata and preview DOM, and their slide-type sequences, title sets, template signals, and visual marker signatures must differ across scenarios.
- Insufficient balance: terminate with `402 INSUFFICIENT_POINTS` and no saved delivery.
- Generation/save/quality failure: no retained charge.
- Frontend shows friendly PPT Agent stages while the synchronous generation request runs.

## Phase 1.7 验收脚本

- `evals/ppt-agent/run-preview-visual-smoke.mjs` is a local no-browser smoke check for the preview layer. It imports `apps/daemon/dist/ppt-agent.js`, generates one Chinese pitch deck and one English product deck, then checks preview layout markers, scenario markers, chart and structured visual blocks, speaker-note coverage, JSON-noise guardrails, 1.7 quality scores, and HTML/PPTX byte thresholds.
- Run it only after the daemon has been built and `dist/ppt-agent.js` exists. The script does not read secrets, `.env`, cookies, private keys, or production data.

## Phase 1.8 验收重点

- PPTX and preview must share the same visual system: `master-frame`, `motif-*`, `insight-strip`, and `data-polish="phase18"`.
- `visualPolishScore` must stay above 82 for 8+ slide decks.
- Screenshot-level preview smoke is tracked separately so browser-rendered blank/flat previews can be caught before deployment.

## Phase 1.8 Preview Screenshot Gate

- `evals/ppt-agent/run-preview-screenshot-smoke.mjs` is a browser-level preview gate for pre-deploy acceptance. It imports `apps/daemon/dist/ppt-agent.js`, generates a Chinese financing deck and an English product deck, renders each `previewHtml` with Playwright/Chromium via `page.setContent`, and screenshots every slide.
- The script writes inspected preview HTML plus slide PNGs under `evals/ppt-agent/.artifacts/preview-screenshot-smoke/<timestamp>/`.
- Checks include slide section count, `data-layout`, scenario and `data-polish="phase18"` markers, key slide bounding boxes, per-slide title/text/background presence, visible visual-block bounding boxes, screenshot PNG byte thresholds, Phase 1.8 quality score thresholds, and JSON/code-noise guardrails.
- Playwright/Chromium is intentionally not added to project dependencies by this eval. If the local runtime lacks Playwright, the script exits with a clear dependency hint; run it in a CI/browser-test image or other external runner that already provides Playwright.
- Run only after the daemon has been built and `apps/daemon/dist/ppt-agent.js` exists. The script does not read secrets, `.env`, cookies, private keys, production data, or deployment configuration.

## Phase 1.9 Template Diversity Gate

- `evals/ppt-agent/run-template-diversity-smoke.mjs` is a no-browser smoke gate for template-pack and scenario differentiation. It imports `apps/daemon/dist/ppt-agent.js` and generates four English 10-slide decks: investor pitch, operator training, franchise partner, and annual review.
- Per deck, it checks language, expected scenario, slide count, preview section count, `data-layout`, `data-scenario`, template/preset evidence, optional `delivery.checks.templateFitScore`, and JSON/code-noise guardrails.
- Across decks, it checks that scenario values, slide-type sequences, title sets, and template/preset signals are unique, with pairwise guards against overly similar slide sequences or title overlap.
- Template evidence is intentionally compatibility-oriented while Phase 1.9 lands: the script accepts preview attributes such as `data-template-pack`, `data-template`, `data-preset`, delivery fields such as `templatePack`, `templatePreset`, or `preset`, and optional `delivery.checks.templateFitScore` for per-deck fit scoring. Cross-deck identity still requires a real template/preset signal, so old outputs fail with a clear "missing template/preset markers" or "not unique" message.
- Run only after the daemon has been built and `apps/daemon/dist/ppt-agent.js` exists. The script does not install dependencies, use a browser, read secrets, read `.env`, read cookies, read private keys, access production data, or deploy.

## Phase 1.10 Template Visual Richness Gate

- `evals/ppt-agent/run-template-visual-richness-smoke.mjs` is a no-browser smoke gate for template visual richness and cross-template differentiation. It imports `apps/daemon/dist/ppt-agent.js` and generates four English 10-slide decks: investor pitch, operator training, franchise partner, and annual review.
- Per deck, it checks language, expected scenario, slide count, preview section count, `data-layout`, `data-scenario`, `data-template-pack`, a `phase110` polish marker such as `data-template-polish="phase110"`, per-slide `master-frame`, `insight-strip`, and `template-pack` markers, `templateFitScore >= 78`, optional `visualRichnessScore >= 80`, and JSON/code-noise guardrails.
- The script requires several new visual marker families across the preview DOM, including markers such as `template-hero`, `template-ribbon`, `template-panel`, `template-proof`, and `template-timeline`, so a deck cannot pass on template-pack identity alone.
- Across decks, it checks that scenario values, slide-type sequences, template signals, and visual marker signatures are unique, with pairwise guards against overly similar slide sequences, title overlap, or indistinguishable visual-marker profiles.
- Run only after the daemon has been built and `apps/daemon/dist/ppt-agent.js` exists. The script does not install dependencies, use a browser, read secrets, read `.env`, read cookies, read private keys, access production data, or deploy.

## Phase 1.11 Content Strategy Gate

- `evals/ppt-agent/run-content-strategy-smoke.mjs` is a no-browser smoke gate for narrative quality and page-level content strategy. It imports `apps/daemon/dist/ppt-agent.js` and generates four English 10-slide decks: investor pitch, operator training, franchise partner, and annual review.
- Per deck, it checks scenario, slide count, `narrativeQualityScore >= 78`, complete `contentStrategy` fields on every slide, `data-content-phase="phase111"`, `narrative-strip`, `data-content-strategy="message-evidence-takeaway"`, role variety, decision-question variety, and JSON/tool/error noise guardrails.
- Across decks, it checks that narrative signatures and decision-question sets are unique, so a deck cannot pass by reusing the same argument chain with a different visual template.
- Run only after the daemon has been built and `apps/daemon/dist/ppt-agent.js` exists. The script does not install dependencies, use a browser, read secrets, read `.env`, read cookies, read private keys, access production data, or deploy.

## Phase 4 Visual Usability Gate

- `evals/ppt-agent/run-preview-visual-smoke.mjs` now checks Phase 4 visual usability markers, visible reading-spine DOM, role/decision/takeaway usability parts, mobile CSS guards, and `visualUsabilityScore >= 84`.
- `evals/ppt-agent/run-template-visual-richness-smoke.mjs` now checks Phase 4 usability across investor pitch, operator training, franchise partner, annual review, and launch keynote decks. Product coverage remains in the preview visual and screenshot gates.
- `evals/ppt-agent/run-preview-screenshot-smoke.mjs` now checks in Chromium that every rendered slide has a visible usability rail, that the rail has a real bounding box, and that it does not overlap the title. It still writes inspected HTML and PNG screenshots under `evals/ppt-agent/.artifacts/preview-screenshot-smoke/<timestamp>/`.
- Run only after the daemon has been built and `apps/daemon/dist/ppt-agent.js` exists. The scripts do not read secrets, `.env`, cookies, private keys, production data, or deployment configuration.

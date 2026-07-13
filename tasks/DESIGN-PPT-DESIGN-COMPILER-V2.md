# Task Packet: DESIGN-PPT-DESIGN-COMPILER-V2

Status: FROZEN — Human GO received 2026-07-13.

## Goal

Deliver `PPT Design Compiler v2`, beginning with the **Executive Editorial** visual system. The user-facing outcome is an original, editable-or-hybrid PPTX whose first 10-page benchmark deck is visually suitable for normal commercial presentation use, rather than the existing repeated title/card/list treatment.

The primary comparison bar is the supplied Behance reference set: Corporate Professional PowerPoint Design and Alphaville Pitch Deck are the positive Executive Editorial references; Start-Up Presentation Template and Clean and Simple PowerPoint Presentation are the minimum normal-use references. The references are inspiration-only. Their images, assets, copy, layouts, and compositions must never be copied, embedded, trained on, or distributed.

## S-level and route

S4 milestone delivery under the active Goal. Each milestone follows: Terra implementation -> project-native checks -> Luna independent read-only review -> root Gate Report. The first implementation milestone is V2-A, `Executive Editorial design contract, three core proof pages, and one supplementary text page`. The route must not advance from the four-page evidence pack to the full ten-page vertical slice until the Human completes the frozen visual Gate for its three core pages.

## Frozen product contract

1. The first and only enabled V2 style is `executive-editorial`: editorial grid, deliberate whitespace, typography contrast, dark/light rhythm, controlled highlighter color, photography or original abstract visual treatment, and page-specific visual storytelling.
2. A deck is planned before rendering through a versioned `DesignBrief`, `DeckNarrative`, `PageIntent`, `Wireframe`, `ArtDirection`, and `AssetRequest` contract. A legacy `SlideSpec` remains compatible through an adapter.
3. A slide may use native PPTX primitives for editable text, tables, and basic charts plus sanitized SVG for complex, original diagrams or hero visuals. Full-slide rasterization is not the default.
4. Assets are limited to original generated abstract visuals, local project assets with recorded provenance, and later separately authorized legally usable public assets. No paid asset purchase, login, credential use, scraping, copied reference material, or remote provider call is permitted by this Packet.
5. The initial Chinese font is an implementation placeholder selected from locally available fonts. All type selection must be centralized in named tokens so a later licensed-font decision can replace it without layout-system redesign. Do not claim a font license decision has been made.
6. Content factual accuracy, enterprise RAG, long-term memory, training/fine-tuning, broad style catalogs, production deployment, and broad PPT Studio UX redesign are not V2-A acceptance goals.

### Authorized V2-A asset pilot

The Human's 2026-07-13 instruction that material supply follows the proposed legal-public-source policy authorizes one bounded local fixture pilot. It may use manually selected, free-to-use Pexels or Unsplash imagery only when the exact source page, creator, license page, retrieval date, SHA-256, local purpose, and non-reference relationship are recorded in a fixture-local manifest. No API key, account, paid material, automated scraping/crawling, image-search index, bulk library, or production runtime fetch is allowed. The pilot must use at most three manually selected assets, keep them out of global/public catalog claims, and remain removable with the V2-A fixture. Behance reference work remains strictly prohibited as source material.

## Milestones and rollback points

### V2-A — Executive Editorial contract, three core proof pages, and one supplementary text page

- Add the pure planning and art-direction contracts, an Executive Editorial token system, content-density / title-length constraints, page-role selection, and native/SVG capability boundary.
- Build the three original Gate A benchmark pages from one fixed prompt: a hero cover, a data/evidence page, and a matrix-or-architecture page. Add a fourth, supplementary native-text `narrative-core-claim` page that demonstrates prompt-derived prose without bullets, cards, charts, or image elements. The four pages must be visibly distinct, use no copied reference assets, and render through the actual PPT preview/PPTX path. Every SVG zone must be registered in the plan and evidence manifest; a licensed local photo and a local-original SVG are distinct asset classes.
- Add deterministic fixtures, rendered PNG evidence, structural/safety checks, and a visual-review pack that contains no model/version labels.
- **Human visual Gate A:** the Human marks all three pages `pass`, `close`, or `fail`. Any `fail` blocks V2-B; a `close` permits only the bounded repair described in the review result.
- Rollback: keep V2 behind a versioned style/feature selection seam; legacy Q1 planning/rendering remains callable and tested.

### V2-B — Executive Editorial ten-page vertical slice

- Implement the exact ten page-role set: cover, narrative opening, core claim, data/evidence, comparison, real matrix/capability map, process/architecture, roadmap, visual synthesis, and closing.
- Add deck-level dark/light, density, asset, and visual-motif rhythm rules. Each role requires distinct visual treatment; no repeated content in cards and bullets.
- Run the fixed benchmark and a small deterministic variation set. Capture actual preview/PPTX evidence and enforce safety, duplicate-content, unsupported-page-role, and page-similarity guards.
- **Human visual Gate B:** at least 8 of 10 pages are `pass`; cover, data/evidence, and matrix/architecture are each `pass`; the Human finds the deck comparable in normal commercial usability to the frozen reference quality band.
- Rollback: disable `executive-editorial` style selection and use legacy rendering; no database/API migration is involved.

### V2-C — bounded visual QA loop and production-readiness proposal

- Add a local visual-critic contract with at most two targeted re-layout attempts; it must inspect actual rendered evidence and report reasons, never self-certify Human visual acceptance.
- Produce a deployment-independent readiness proposal for external public-asset authorization, final Chinese font licensing, Office/WPS acceptance, and any future provider decision.
- This milestone does not deploy, modify production data, or enable external asset/provider traffic.

## Acceptance criteria

### Hard failures

The following fail the relevant milestone: clipped/overflowing text or elements; title typography that breaks the page; duplicated claims in cards and bullets; a declared matrix without an actual matrix; debug labels/placeholders; three consecutive materially identical structures; unrelated decoration; source-only SVG that does not match the actual preview/PPTX output; external/copyright-uncertain assets; or an unrecorded font substitution.

### Visual criteria

The Human is the final visual acceptor. The review rubric is: first-glance appeal, hierarchy, focal point, balance/whitespace, visual richness, role correctness, deck rhythm, and commercial professional quality. Automated geometry, determinism, and visual-critic checks are necessary evidence but cannot declare the visual bar met.

## Compatibility

Preserve legacy `/ppt-agent`, Design Run lifecycle/SSE/replay/cancel, authorization, ownership, billing/points, artifact/revision, O1 audit/protection behavior, existing public contracts, and legacy generation fallback. No database schema, migration, store, API breaking change, package/lockfile change, production environment change, or deployment is permitted.

## Authorization boundary

Allowed only in `D:\taolong-ai-worktrees\release-design-mvp-ppt`: source, focused tests, original fixtures and generated local evaluation artifacts, documents, task packets, gate reports, local commits, and later authorized push. The Human has authorized local development, testing, focused repair, and required review. Production writes/restarts/deployments, database actions, paid actions, secrets/config/credential access, login/private-browser use, remote application mutation, external provider calls, and external asset download remain forbidden unless separately authorized.

## Dirty baseline and ownership

Start point: `release/design-mvp-ppt@c2bdac1`, clean at intake. `D:\taolong-ai-src` main has user-owned work and is out of scope. Existing Q1 task packets, audits, fixtures, and public-reference constraints remain evidence and are not rewritten.

## Exact allowed changes

- `apps/daemon/src/ai/ppt/**` and directly related focused tests only;
- `apps/daemon/tests/ppt-*.test.ts`, `evals/ppt-agent/**`, and original local fixtures/evidence;
- `docs/design-mvp-ppt-design-compiler-v2*.md`, this Packet, and matching `audits/DESIGN-PPT-DESIGN-COMPILER-V2-*.md` reports;
- contracts only if a public web/daemon DTO actually requires it, with matching compatibility tests;
- bounded ignored non-secret Goal state under `.codex/harness-state/`.

## Verification and review

Run focused daemon/PPT tests, deterministic fixture rendering, actual preview/PPTX evidence capture, V1 geometry/sanitizer checks, role/duplicate/similarity checks, relevant package typecheck/build, `pnpm guard`, `pnpm typecheck`, and `git diff --check` where the available local toolchain permits. Record unavailable prerequisites rather than bypassing them.

Luna reviews every milestone read-only for scope/boundary preservation, compatibility, copied-asset risk, unsubstantiated visual claims, fallback viability, and evidence honesty. One narrow repair loop follows findings without a routine Human GO.

## Stop conditions

Stop only for a material contract change, protected authority, unsafe verification, a missing Human visual Gate, or the same concrete blocker after three focused repairs. External asset download, final font licensing, real provider use, Office/WPS acceptance, database action, deployment, and production restart each require their own explicit boundary decision.

Gate reports:

- `audits/DESIGN-PPT-DESIGN-COMPILER-V2-A-gate-report.md`
- `audits/DESIGN-PPT-DESIGN-COMPILER-V2-B-gate-report.md`
- `audits/DESIGN-PPT-DESIGN-COMPILER-V2-C-gate-report.md`

## V2-A Close amendment — 2026-07-13

Human Gate A marked the cover and capability matrix acceptable, and returned a bounded `close` for the data/evidence page: remove its lower-left English template label, replace the uncomfortable right-side trend chart, and demonstrate a native editable text-first layout for future prompt-generated content. This amendment authorizes only that repair. V2-A evidence is four pages in one ordered proof pack: the original three core Gate A proof roles (`hero-cover`, `data-evidence`, `capability-matrix`) plus one clearly marked supplementary `narrative-core-claim` text page. The supplementary page is not a fourth Gate A scoring requirement and is not an advance into V2-B. It must be a text-led composition (thesis, supporting prose, pull quote, marginal annotation), not a bullet/card template.

## V2-B implementation baseline — 2026-07-13

Human Gate A is **PASS**. V2-B now has a local, offline ten-page baseline in the exact frozen order: cover, narrative opening, core claim, data/evidence, comparison, real capability matrix, process/architecture, roadmap, visual synthesis, closing. The initial deterministic variation changes one narrative claim only; it is an offline fixture, not a public style selector. The V2-B rendering seam remains opt-in through a versioned plan; malformed, duplicate, unsupported, or debug-labelled plans fall back to the legacy renderer.

The V2-B rendering seam remains opt-in through a versioned plan. Admission validates every render-input string in `SlideSpec` and `DesignCompilerPlan` (including PageIntent, Wireframe, ArtDirection, and AssetRequest), rejects malformed, duplicate, unsupported, debug/placeholder-labelled plans, and rejects three consecutive equal `(visualFamily, structureSignature)` compositions. Any rejected plan falls back to the legacy renderer in both browser preview and PPTX generation. The fixed ten-role signature contract is: photo-overlay cover; two distinct editorial-prose structures; metric/evidence chain; two-column comparison; 3×3 matrix; node flow; stage axis; concentric synthesis; and next-move closing.

The bounded asset policy remains unchanged: cover only reuses the already recorded V2-A local Pexels fixture; every other V2-B visual is native original shape geometry. The V2-B R1 evidence pack is additive and never overwrites the first local capture.

## V2-B2 density-first amendment — 2026-07-13

Human Gate B is **STRUCTURAL CLOSE**, not a pass. The palette and cover/closing direction may remain, but the ten-page deck is not accepted when middle pages are decorative, sparse, or use a large icon/diagram in place of an argument. This amendment replaces the pending V2-B Gate with V2-B2; it does not claim the original V2-B passed.

- Slides 2–9 must each contain two or three semantically related information units. Each unit explicitly connects a claim, supporting evidence, and an action/decision; it is not a generic dashboard card. Cover and closing may remain deliberately minimal.
- Role 7 is `input → decision gate → rule/component → output/delivery`; every stage states its input/evidence and output/decision. Role 9 is a three-layer synthesis: shared-language definition, reusable assets, and organisational result/measure.
- Retain the exact ten-role order and offline/no-network asset boundary. Other than the already recorded cover fixture, use native editable shapes/text and original diagrams only; do not add licensed or unlicensed assets.
- Add typed `ContentBrief`, `ArgumentMap`, and `EvidenceUnit` seams. Current copy must stay labelled a deterministic illustrative fixture; this work neither implements nor claims a provider, RAG, production prompt analysis, or factual content generation.
- Hard layout safety is acceptance-critical: centralized tokens title >=35pt, section/subhead >=24pt, body >=16pt; no shrink-to-fit. Text is reflowed/rejected before overflow; all elements stay on canvas; text cannot intersect node/icon/connector safety zones; each role records safe zones. Long Chinese and English inputs must demonstrate legacy fallback instead of clipping.

V2-B2 evidence must be written to a new additive local directory. The human reviews the re-rendered ten pages; no visual-Gate pass may be claimed before that review.

### R5 node-local text-fit repair — 2026-07-13

The shared render-plan admission now invokes its fit estimator for every emitted `text` node against that node's exact rectangle and font token, including chrome. Role-level safe zones remain an early guard only and cannot admit a string that fails the geometry actually consumed by browser and PPTX.

The comparison action regressions mutate the first `EvidenceUnit.action`: exact Chinese `这是一个八字动作` and a deliberately long English action must both reject V2-B2 and select legacy fallback in preview and PPTX. The comparison role now uses two true stacked claim/evidence/action columns, while the matrix and process nodes received additional native vertical room without reducing the 35/24/16pt scale. R5 evidence is additive at `evals/ppt-agent/.artifacts/v2-b2-r5-node-fit/`; Human Gate B2 remains pending.

## V2-C dual-track layout amendment — 2026-07-13

Human Gate B2 is **not accepted**. Its evidence remains retained because it proves local renderability and admission safety, but it must not be repaired by adding more text to the same generic-node layout. The Human has frozen a replacement goal: preserve the previously accepted Executive Editorial *showcase* feeling where a page needs visual summary, and add distinct *text* page masters for the pages that must explain the argument.

### V2-C page contract

The fixed ten-page sequence remains compatible, but each role now has a declared presentation track:

| Page / role | Track | Required composition |
| --- | --- | --- |
| 1 hero-cover | showcase | Deliberately minimal hero; no body-content quota. |
| 2 narrative-opening | showcase | One strong thesis and a restrained summary/visual anchor. |
| 3 narrative-core-claim | text | One conclusion plus 2–3 ordered explanatory blocks; a native icon, number, rule, or annotation must clarify rather than decorate. |
| 4 data-evidence | showcase | A single readable evidence visual with a concise takeaway. |
| 5 comparison | text | Two asymmetric argument columns and one decision/implication line integrated into the grid; no free-floating bottom action labels and no equal generic cards. |
| 6 capability-matrix | text | A readable capability explanation with 2–3 grouped ideas; it may retain a matrix only where labels and relationships remain legible and text-led. |
| 7 process-architecture | text | A four-stage process with concise stage explanation and one visible decision relationship; it is not a row of empty circles. |
| 8 roadmap | showcase | Timeline or staged visual summary with restrained supporting copy. |
| 9 visual-synthesis | text | A conclusion, two supporting relationships, and a next implication, composed as an editorial page rather than a decorative diagram. |
| 10 closing | showcase | Deliberately minimal closing; no body-content quota. |

### V2-C acceptance

1. Showcase pages restore the visual hierarchy, controlled whitespace, rhythm, and restrained information load accepted in V2-A; they must not be filled merely to satisfy a density target.
2. Text pages carry the real explanatory load through one conclusion and two or three semantically connected text groups. A group may use a native icon, numeral, rule, small diagram, or data cue, but it must not be represented as a repeated generic card template.
3. Every text page uses an explicit editorial grid. Text baselines, icons, rules, nodes, and page chrome share that grid; card or column edges must align. The V2-B2 comparison composition shown to the Human is an explicit negative example.
4. The current `ContentBrief -> ArgumentMap -> EvidenceUnit` seam remains deterministic illustrative-fixture content only. V2-C does not implement or claim prompt understanding, provider calls, RAG, facts, or a style selector.
5. Layout safety remains hard: title >=35pt, section/subhead >=24pt, body >=16pt, no shrink-to-fit; text must neither overflow the slide nor intersect unowned visual/icon/connector safe zones. If a text group cannot fit, V2-C must reflow, simplify, choose another valid master, or fall back to legacy rather than clip or overlap.
6. Browser preview and editable/hybrid native PPTX must consume the same V2-C geometry/data ledger. A valid text mutation must be visible in both; unsafe Chinese and English mutations must choose legacy fallback.
7. Local evidence requires focused tests, daemon build, additive browser/PPTX capture, and hidden read-only local PowerPoint export. Human Gate V2-C is the only visual acceptance: at least 8/10 pages accepted, including text pages 3, 5, 6, 7, and 9; it must separately confirm that showcase pages feel visually composed and text pages are readable rather than decorative.

### Scope, authorization, and stop conditions

Allowed scope is the existing PPT planner/renderers, focused tests/evidence scripts, and this Packet/Gate Report. Preserve the branch/worktree and all V2-A/B evidence; no reset, cleanup of inherited work, provider call, external asset download, font/license decision, database migration, deployment, restart, push, or credential/private-browser access is authorized. A new external asset, licensed-font, real-content, production, or cross-machine/WPS claim is a separate boundary. Stop only for one of those boundaries, unsafe verification, a material visual-contract change, or the Human V2-C Gate.

## V2-C common-business-text-master reset — 2026-07-13

The Human rejects the V2-C text-page aesthetic while retaining the showcase track, palette, and original-brand boundary. The V2-C engineering evidence remains retained and is not a Human visual pass. This reset replaces the bespoke editorial-row text compositions with familiar, commercially common **business presentation information masters**. The Human explicitly authorizes the implementation to select these conventional layout grammars without submitting third-party reference pages for per-page review.

### Frozen text master mapping

| Text role | Master | Required information grammar |
| --- | --- | --- |
| 3 narrative-core-claim | Executive split | A short thesis/lead on one side; a numbered, icon-supported explanation stack on the other. |
| 5 comparison | Before/after comparison | Two balanced but visually differentiated lanes, three aligned comparison criteria, and one integrated outcome/decision band. |
| 6 capability-matrix | Capability heatmap | A labelled 3x3 business matrix with a highlighted focus relationship, row/column hierarchy, and a concise reading key; not nine generic cards. |
| 7 process-architecture | Four-step chevron process | Four connected stages, each with one concise title and explanation; the directional flow is the primary visual. |
| 9 visual-synthesis | Three-pillar executive summary | Three pillar blocks with an icon/number, concise supporting explanation, and a shared outcome line. |

### Reset acceptance

1. Text masters must resemble normal commercial PowerPoint information-page conventions at a structural level, while remaining an original implementation: no third-party template, screenshot, image, copy, SVG, font, or layout asset may be copied, embedded, downloaded, or distributed.
2. The existing Executive Editorial palette, central typography tokens, native editable PPTX shapes/text, local-only asset policy, showcase pages, role order, content seams, and fail-closed layout safety are retained.
3. Repeated bespoke editorial rows, equal large filled cards, free-floating action labels, and decoration that does not encode information are forbidden for text roles.
4. Every text master must use its stated visual grammar in both actual preview and PPTX geometry. It must preserve the 35/24/16pt minima, use no shrink-to-fit, align all rails/cells/steps to a shared grid, and choose legacy fallback for unsafe text input.
5. The verification sequence repeats focused tests, daemon build, `git diff --check`, additive browser/PPTX capture, hidden read-only local Office export, direct key-page inspection, and Luna read-only review. Human Gate remains required afterward.

### Research and non-goals

The design vocabulary is based on public, generic category research (editable executive-summary, comparison, process, matrix, and roadmap templates). Research is used only to identify common information structures; it imports no asset and grants no license. No external download, login, paid resource, provider call, real content planning, font decision, production change, database change, deployment, or WPS/cross-machine claim is authorized by this reset.

## V3 visual-proof-pack amendment — 2026-07-13

The Human has confirmed that the product's minimum visual target is the previously supplied blogger result: visually useful content pages with the same commercial credibility as the accepted V2-B showcase direction, not merely safe business templates. V2-C text-master engineering evidence remains retained but is **not** a Human visual pass and is not the V3 aesthetic baseline. V3 preserves the accepted V2-B showcase language while proving a different content-driven page-planning and visual-composition path before any ten-page expansion.

### Goal and communication job

Deliver an original six-page local proof pack for a business audience. By the end, the audience should understand a clear operating change and its evidence because every page turns one decision into a visually legible combination of claim, evidence, and implication. Visible copy remains deterministic illustrative-fixture content; V3 neither implements nor claims real provider content, RAG, factual research, or prompt understanding.

### Page taxonomy and proof pack

| Track | Purpose | Proof pages |
| --- | --- | --- |
| Showcase | One memorable claim with controlled whitespace, strong hierarchy, and a visual anchor. | Existing V2-B showcase baseline remains protected; it is not redesigned in this milestone. |
| Text | Explain logic, comparison, process, or a decision with text as the primary medium and structural visuals as support. | 3 pages: `decision-evidence`, `comparison-evidence`, `process-evidence`. |
| Text-display | Explain content through text plus a photo, illustration, data/table, or original visual anchor in a non-symmetric composition. | 3 pages: `photo-insight`, `data-narrative`, `case-bento`. |

Every proof page must own a `PageDesignBrief`: audience decision, central claim, 2–4 information units, relationship (parallel/cause/comparison/progression/layer), selected track, chosen composition, visual anchor, and an `AssetBrief`. The renderer must choose composition from this brief rather than from a fixed slide index.

### Composition contract

1. Text pages may use editorial split, evidence table, comparison, matrix, or process grammar, but must avoid equal generic cards, repeated decorative rows, and low-information whitespace.
2. Text-display pages use a content-driven asymmetric Bento, image/text split, data narrative, or case composition. Card sizes, hierarchy, and placement must reflect information weight; a visual anchor has a defined semantic role, not decorative filler.
3. At least four distinct compositions must appear across the six pages. No three consecutive material-equivalent compositions may be admitted.
4. Existing V2-B showcase render output is a non-regression baseline. V3 must not reduce its role order, local-only behavior, native editable-or-hybrid output, or accepted visual rhythm.
5. Preview and PPTX consume one V3 geometry ledger. Semantic type is title >=35pt, section >=24pt, body >=16pt; no shrink-to-fit. All text is exact-node fit checked, stays in canvas, and cannot overlap an unowned text/node/icon/connector safe zone. Unsafe Chinese or English input selects legacy fallback.

### Bounded free development fixtures

The Human authorizes manually selected local **development fixtures** from free sources only: Pexels or Unsplash photography, unDraw illustrations, and Material Symbols icons. Each selected fixture must record source URL, creator/attribution where supplied, source license URL/snapshot note, retrieval date, SHA-256, intended proof-page use, crop/transform note, and a statement that it is not a Behance/blogger/reference derivative. No account/login, paid item, API key, scraping/crawling, bulk ingestion, runtime fetch, or automatic catalog-building is allowed. At most six external fixtures may be downloaded for V3; all must be removable and kept in a fixture-local manifest. Do not use recognizable brands, logos, prominent real people, or copyrighted works as a visual anchor. Existing cover fixture remains unchanged.

### Acceptance and route

V3 is S4: Terra implementation -> focused checks -> browser/PPTX/local Office evidence -> Luna read-only review -> Human Gate. The Human evaluates the six proof pages as a group against the blogger/V2-B minimum: each page must feel purpose-composed rather than template-swapped; text must remain readable; text-display pages must have an integrated visual anchor; and no page may look materially weaker than V2-B showcase pages. A Human pass advances to ten-page expansion; feedback triggers a bounded V3 repair. No visual pass may be claimed from automated or engineering evidence.

### V3 Human Gate close — 2026-07-13

The Human has passed the frozen six-page V3 visual proof pack. This accepts the direction for the three text and three text-display compositions, with V2-B showcase output preserved as the visual baseline. It authorizes neither an automatic ten-page rollout nor any excluded boundary: real prompt/content planning, production provider calls, external runtime assets, final font licensing, database changes, WPS/cross-machine claim, push, deployment, or restart each remain separate decisions.

### Scope and exclusions

Allowed changes are the PPT planner/renderers/types, focused tests/evidence scripts, fixture-local assets/manifests, this Packet, and matching V3 Gate Report. No production deployment/restart, push, database change, provider call, secrets/config access, real-user data, external runtime fetch, broad asset library, final font decision, RAG, model training, multi-agent feature, or full ten-page redesign is included. WPS/cross-machine pixel equivalence remains a later boundary.

### R3 implementation correction — 2026-07-13

Luna's NO-GO requires the stated type and safe-layout contract to be enforced by the *actual* browser/PPTX render arguments, not a planning estimate. V2-B2 therefore owns one render-plan geometry ledger: exact semantic text rectangles, node rectangles, connector rectangles, allowed intended intersections, and shared 35pt title / 24pt section / 16pt body tokens. Preview and PPTX consume that ledger and consume the corresponding typed `EvidenceUnit` strings; fixed display copy is not an alternate source. Chrome is non-semantic and may use a documented 8pt token. A valid-unit mutation must be visible in both outputs; long/malicious content must choose legacy fallback. Any subsequent Office evidence pack is additive; the original R3 page-number failure remains retained evidence, and the R3 page-number-fix pack must visibly show `09 / 10` on page 9.

R4 preserves the fixed V2-B role invariants in actual geometry: role 6 is a semantic 3×3 matrix with three row labels, three column labels, and nine typed `EvidenceUnit`-derived cells in both renderers. Role 7 is the sole narrow density exception: it has exactly four concise independent stages (`input → decision gate → rule/component → output/delivery`), each carrying claim/evidence/action at no less than 16pt; it is not permitted to merge or shrink those stages. The geometry gate has explicit negative tests for out-of-canvas, text/text, text/node, and text/connector intersections; only declared text-in-own-container intersections are allowed.

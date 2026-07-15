import { SCENARIO_PERSONAS, TEMPLATE_PACKS, templatePackFor } from './catalog.js';
import type { PptLanguage, SlideSpec, SlideSpecSlide, SlideType } from './types.js';

export function countPreviewVisualBlocks(previewHtml: string): number {
  const structuralBlocks = previewHtml.match(/class="[^"]*(?:chart|matrix|process|timeline|comparison|case-study|brand-(?:positioning|moodboard|message|touchpoint|claim))-preview/g)?.length ?? 0;
  const metricBlocks = previewHtml.match(/class="metrics"/g)?.length ?? 0;
  return structuralBlocks + metricBlocks;
}

export function slideCorpus(spec: SlideSpec): string {
  return spec.slides
    .flatMap((slide) => [slide.title, slide.subtitle ?? '', slide.speakerNotes ?? '', slide.visualIntent ?? '', ...(slide.bullets ?? [])])
    .join(' ')
    .toLocaleLowerCase();
}

export function scoreContentDensity(spec: SlideSpec): number {
  const slides = spec.slides.filter((slide) => slide.type !== 'cover');
  const evidenceSlides = slides.filter((slide) => (slide.bullets?.length ?? 0) >= 2 || Boolean(slide.chart) || Boolean(slide.metrics?.length)).length;
  const noteSlides = spec.slides.filter((slide) => Boolean(slide.speakerNotes?.trim())).length;
  const titleDepth = spec.slides.filter((slide) => slide.title.trim().length >= (spec.language === 'zh-CN' ? 8 : 28)).length;
  const avgBullets = spec.slides.reduce((sum, slide) => sum + (slide.bullets?.length ?? 0), 0) / Math.max(1, spec.slides.length);
  return Math.min(100, Math.round(
    36 * (evidenceSlides / Math.max(1, slides.length)) +
    26 * (noteSlides / spec.slides.length) +
    22 * (titleDepth / spec.slides.length) +
    16 * Math.min(1, avgBullets / 2.4),
  ));
}

export function scoreScenarioFit(spec: SlideSpec): number {
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const presentTypes = new Set(spec.slides.map((slide) => slide.type));
  const requiredHit = persona.requiredTypes.filter((type) => presentTypes.has(type)).length / Math.max(1, persona.requiredTypes.length);
  const corpus = slideCorpus(spec);
  const keywords = spec.language === 'zh-CN' ? persona.keywordsZh : persona.keywordsEn;
  const keywordHit = keywords.filter((keyword) => corpus.includes(keyword.toLocaleLowerCase())).length;
  return Math.min(100, Math.round(58 * requiredHit + 42 * Math.min(1, keywordHit / 4)));
}

export function scoreVisualSignature(spec: SlideSpec, previewHtml: string, previewVisualBlocks: number): number {
  if (spec.visualSystemId) {
    const roles = new Set(Array.from(previewHtml.matchAll(/data-(?:blueprint|role)="([^"]+)"/g)).map((match) => match[1]));
    return Math.min(100, roles.size * 10);
  }
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const presentTypes = new Set(spec.slides.map((slide) => slide.type));
  const requiredHit = persona.requiredTypes.filter((type) => presentTypes.has(type)).length / Math.max(1, persona.requiredTypes.length);
  const hasScenarioData = previewHtml.includes(`data-scenario="${spec.scenario}"`) ? 1 : 0;
  const hasBadge = previewHtml.includes('scenario-badge') ? 1 : 0;
  return Math.min(100, Math.round(
    42 * requiredHit +
    28 * Math.min(1, previewVisualBlocks / 4) +
    15 * hasScenarioData +
    15 * hasBadge,
  ));
}

export function scoreVisualPolish(spec: SlideSpec, previewHtml: string, previewVisualBlocks: number): number {
  if (spec.visualSystemId) {
    const slides = previewHtml.match(/<section class="(?:r11-slide|slide )/g)?.length ?? 0;
    const nativePrimitives = previewHtml.match(/class="(?:r1[01]-(?:text|shape|connector|chart|table|icon)|ledger-(?:text|box|connector)|v3-(?:text|box|connector|photo))|data-wireframe=/g)?.length ?? 0;
    return Math.min(100, Math.round(60 * Math.min(1, slides / spec.slides.length) + 40 * Math.min(1, nativePrimitives / 24)));
  }
  const slideCount = Math.max(1, spec.slides.length);
  const masterFrames = previewHtml.match(/class="master-frame"/g)?.length ?? 0;
  const motifs = previewHtml.match(/class="motif motif-/g)?.length ?? 0;
  const insightStrips = previewHtml.match(/class="insight-strip"/g)?.length ?? 0;
  const polishMarkers = previewHtml.match(/data-polish="phase18"/g)?.length ?? 0;
  const darkHeroSlides = spec.slides.filter((slide) => ['cover', 'section', 'quote', 'closing'].includes(slide.type)).length;
  return Math.min(100, Math.round(
    20 * Math.min(1, masterFrames / slideCount) +
    18 * Math.min(1, motifs / slideCount) +
    18 * Math.min(1, insightStrips / slideCount) +
    14 * Math.min(1, polishMarkers / slideCount) +
    16 * Math.min(1, previewVisualBlocks / 4) +
    14 * Math.min(1, darkHeroSlides / 3),
  ));
}

export function scoreTemplateFit(spec: SlideSpec, previewHtml: string): number {
  if (spec.visualSystemId) {
    const roles = new Set(Array.from(previewHtml.matchAll(/data-(?:blueprint|role)="([^"]+)"/g)).map((match) => match[1]));
    return Math.min(100, roles.size * 10);
  }
  const templatePack = spec.templatePack ?? templatePackFor(spec.scenario, spec.language);
  const slideTypes = spec.slides.map((slide) => slide.type);
  const presentTypes = new Set(slideTypes);
  const preferredHit = templatePack.preferredTypes.filter((type) => presentTypes.has(type)).length / Math.max(1, templatePack.preferredTypes.length);
  const templateMarkers = previewHtml.match(new RegExp(`data-template-pack="${templatePack.id}"`, 'g'))?.length ?? 0;
  const templateBands = previewHtml.match(/class="template-pack"/g)?.length ?? 0;
  const earlyTypes = slideTypes.slice(2, Math.min(slideTypes.length - 1, 7));
  const earlyPreferred = earlyTypes.filter((type) => templatePack.preferredTypes.includes(type)).length;
  const identityMatch = templatePack.id === templatePackFor(spec.scenario, spec.language).id ? 1 : 0;
  return Math.min(100, Math.round(
    42 * preferredHit +
    24 * Math.min(1, templateMarkers / Math.max(1, spec.slides.length)) +
    16 * Math.min(1, templateBands / Math.max(1, spec.slides.length)) +
    10 * Math.min(1, earlyPreferred / 3) +
    8 * identityMatch,
  ));
}

export function scoreVisualRichness(spec: SlideSpec, previewHtml: string): number {
  if (spec.visualSystemId) {
    const primitives = previewHtml.match(/r1[01]-(?:shape|connector|chart|table|icon)|ledger-(?:text|box|connector)|v3-(?:text|box|connector|photo)|data-wireframe=/g)?.length ?? 0;
    const families = new Set(Array.from(previewHtml.matchAll(/(?:data-blueprint|data-role)="([^"]+)"/g)).map((match) => match[1]));
    return Math.min(100, Math.round(55 * Math.min(1, primitives / 18) + 45 * Math.min(1, families.size / 8)));
  }
  const slideCount = Math.max(1, spec.slides.length);
  const phaseMarkers = previewHtml.match(/data-template-polish="phase110"/g)?.length ?? 0;
  const templateVisuals = previewHtml.match(/data-template-visual="/g)?.length ?? 0;
  const visualKinds = new Set(Array.from(previewHtml.matchAll(/class="(template-(?:hero|ribbon|panel|proof|timeline))/g)).map((match) => match[1]));
  const motifClass = previewHtml.includes(`template-hero-${TEMPLATE_PACKS[spec.scenario].visualMotif}`) || previewHtml.includes(`template-panel-${TEMPLATE_PACKS[spec.scenario].visualMotif}`) ? 1 : 0;
  return Math.min(100, Math.round(
    28 * Math.min(1, phaseMarkers / slideCount) +
    26 * Math.min(1, templateVisuals / slideCount) +
    28 * Math.min(1, visualKinds.size / 4) +
    18 * motifClass,
  ));
}

export function scoreVisualUsability(spec: SlideSpec, previewHtml: string): number {
  if (spec.visualSystemId) {
    const safeSlides = previewHtml.match(/<section class="(?:r11-slide|slide )/g)?.length ?? 0;
    const hasOverflowGuard = previewHtml.includes('overflow:hidden') || previewHtml.includes('overflow: hidden');
    return Math.min(100, Math.round(82 * Math.min(1, safeSlides / spec.slides.length) + 18 * Number(hasOverflowGuard)));
  }
  const slideCount = Math.max(1, spec.slides.length);
  const phaseMarkers = previewHtml.match(/data-visual-usability="phase4"/g)?.length ?? 0;
  const rails = previewHtml.match(/class="visual-usability-rail"/g)?.length ?? 0;
  const roleParts = previewHtml.match(/data-usability-part="role"/g)?.length ?? 0;
  const decisionParts = previewHtml.match(/data-usability-part="decision"/g)?.length ?? 0;
  const takeawayParts = previewHtml.match(/data-usability-part="takeaway"/g)?.length ?? 0;
  const mobileGuard = previewHtml.includes('@media (max-width:720px)') ? 1 : 0;
  const overflowGuard = previewHtml.includes('overflow-wrap:anywhere') && previewHtml.includes('text-overflow:ellipsis') ? 1 : 0;
  const hiddenRail = previewHtml.includes('.visual-usability-rail { position:absolute; width:1px; height:1px; overflow:hidden;') ? 1 : 0;
  return Math.min(100, Math.round(
    24 * Math.min(1, phaseMarkers / slideCount) +
    24 * Math.min(1, rails / slideCount) +
    24 * Math.min(1, Math.min(roleParts, decisionParts, takeawayParts) / slideCount) +
    10 * mobileGuard +
    10 * overflowGuard +
    8 * hiddenRail,
  ));
}

export function scoreNarrativeQuality(spec: SlideSpec, previewHtml: string): number {
  if (spec.visualSystemId) {
    const titled = spec.slides.filter((slide) => slide.title.trim() && slide.subtitle?.trim()).length;
    const evidence = spec.slides.filter((slide) => (slide.bullets?.length ?? 0) > 0 || slide.chart || slide.metrics?.length).length;
    const notes = spec.slides.filter((slide) => slide.speakerNotes?.trim()).length;
    return Math.min(100, Math.round(45 * titled / spec.slides.length + 35 * evidence / spec.slides.length + 20 * notes / spec.slides.length));
  }
  const slideCount = Math.max(1, spec.slides.length);
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const presentTypes = new Set(spec.slides.map((slide) => slide.type));
  const strategyComplete = spec.slides.filter((slide) => {
    const strategy = slide.contentStrategy;
    return Boolean(
      strategy?.role?.trim()
      && strategy.decisionQuestion?.trim()
      && strategy.message?.trim()
      && strategy.evidence?.trim()
      && strategy.takeaway?.trim(),
    );
  }).length;
  const pointTitles = spec.slides.filter((slide) => isPointOfViewTitle(slide.title, slide.type, spec.language)).length;
  const specificSlides = spec.slides.filter((slide) => hasSpecificEvidenceOrAction(slide, spec.language)).length;
  const requiredHit = persona.requiredTypes.filter((type) => presentTypes.has(type)).length / Math.max(1, persona.requiredTypes.length);
  const hasCover = spec.slides[0]?.type === 'cover' ? 1 : 0;
  const hasAgenda = spec.slides.some((slide, index) => index <= 2 && slide.type === 'agenda') ? 1 : 0;
  const hasClose = spec.slides[spec.slides.length - 1]?.type === 'closing' ? 1 : 0;
  const arcScore = Math.min(1, (requiredHit * 0.55) + ((hasCover + hasAgenda + hasClose) / 3) * 0.45);
  const notes = spec.slides.filter((slide) => Boolean(slide.speakerNotes?.trim())).length;
  const phase111Markers = previewHtml.match(/data-content-phase="phase111"/g)?.length ?? 0;
  const narrativeStrips = previewHtml.match(/class="narrative-strip"/g)?.length ?? 0;
  return Math.min(100, Math.round(
    24 * Math.min(1, strategyComplete / slideCount) +
    18 * Math.min(1, pointTitles / slideCount) +
    20 * Math.min(1, specificSlides / slideCount) +
    18 * arcScore +
    10 * Math.min(1, notes / slideCount) +
    10 * Math.min(1, Math.min(phase111Markers, narrativeStrips) / slideCount),
  ));
}

export function isPointOfViewTitle(title: string, type: SlideType, language: PptLanguage): boolean {
  const text = title.trim();
  if (!text || isGenericPlaceholder(text)) return false;
  if (type === 'cover') return text.length >= 8;
  if (/^(problem|solution|market|roadmap|agenda|overview|summary|introduction|background)$/i.test(text)) return false;
  if (language === 'en-US') {
    const words = text.split(/\s+/).filter(Boolean);
    const hasVerbOrOutcome = /\b(can|must|needs?|turns?|creates?|drives?|proves?|reduces?|scales?|supports?|defines?|shows?|moves?|aligns?|clarifies?|lowers?|accelerates?|focus(?:es)?|builds?)\b/i.test(text);
    return words.length >= 5 && (hasVerbOrOutcome || text.length >= 34);
  }
  return text.length >= 8;
}

export function hasSpecificEvidenceOrAction(slide: SlideSpecSlide, language: PptLanguage): boolean {
  if (slide.chart || slide.metrics?.length) return true;
  const fields = [
    slide.subtitle ?? '',
    slide.contentStrategy?.evidence ?? '',
    slide.contentStrategy?.takeaway ?? '',
    ...(slide.bullets ?? []),
  ].join(' ');
  if (/\d|%|x\b|months?|weeks?|owners?|milestones?|metrics?|market|customer|user|partner|revenue|funding|pilot|workflow|practice|support|risk|roadmap|action|assumption/i.test(fields)) {
    return true;
  }
  if (language === 'zh-CN' && /[\u3400-\u9fff]/.test(fields) && fields.length >= 18) return true;
  const meaningfulBullets = (slide.bullets ?? []).filter((bullet) => bullet.trim().length >= 14).length;
  return meaningfulBullets >= 2;
}

function isGenericPlaceholder(value: string): boolean {
  return /关键补充|additional insight|placeholder|to be filled|待补充|detail must|market不能|concept to verifiable|module name/i.test(value);
}

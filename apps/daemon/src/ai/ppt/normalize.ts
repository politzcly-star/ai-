import { templatePackFor } from './catalog.js';
import { SLIDE_TYPES, isHex } from './schema.js';
import { cleanText } from './text-utils.js';
import type {
  ChartSpec,
  DeckScenario,
  MetricSpec,
  PptLanguage,
  SlideContentStrategy,
  SlideSpecSlide,
  SlideType,
  TemplatePackSpec,
} from './types.js';

export interface NormalizeSlideRequirements {
  policy: {
    pptLanguage: PptLanguage;
  };
}

export function normalizeTemplatePack(raw: unknown, scenario: DeckScenario, language: PptLanguage): TemplatePackSpec {
  const fallback = templatePackFor(scenario, language);
  const obj = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const preferredTypes = Array.isArray(obj.preferredTypes)
    ? obj.preferredTypes.filter((type): type is SlideType => typeof type === 'string' && SLIDE_TYPES.includes(type as SlideType)).slice(0, 6)
    : fallback.preferredTypes;
  return {
    id: fallback.id,
    name: cleanText(String(obj.name || fallback.name), fallback.name, 42),
    rhythm: cleanText(String(obj.rhythm || fallback.rhythm), fallback.rhythm, 96),
    proofPattern: cleanText(String(obj.proofPattern || fallback.proofPattern), fallback.proofPattern, 120),
    preferredTypes: preferredTypes.length ? preferredTypes : fallback.preferredTypes,
  };
}

export function normalizeSlide(raw: unknown, fallback: SlideSpecSlide, requirements: NormalizeSlideRequirements): SlideSpecSlide {
  const obj = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const type = typeof obj.type === 'string' && SLIDE_TYPES.includes(obj.type as SlideType) ? obj.type as SlideType : fallback.type;
  const bullets = Array.isArray(obj.bullets)
    ? obj.bullets.map((b) => cleanText(String(b), '', 96)).filter(Boolean).slice(0, 4)
    : fallback.bullets;
  return {
    type,
    title: cleanText(String(obj.title || fallback.title), fallback.title, 76),
    subtitle: obj.subtitle ? cleanText(String(obj.subtitle), '', 110) : fallback.subtitle,
    bullets,
    chart: normalizeChart(obj.chart, requirements.policy.pptLanguage === 'zh-CN') ?? fallback.chart,
    metrics: normalizeMetrics(obj.metrics) ?? fallback.metrics,
    speakerNotes: obj.speakerNotes ? cleanText(String(obj.speakerNotes), '', 180) : fallback.speakerNotes,
    visualIntent: obj.visualIntent ? cleanText(String(obj.visualIntent), '', 120) : fallback.visualIntent,
    contentStrategy: normalizeContentStrategy(obj.contentStrategy, fallback.contentStrategy),
    evidenceUnits: normalizeEvidenceUnits(obj.evidenceUnits, fallback.evidenceUnits),
  };
}

function normalizeEvidenceUnits(raw: unknown, fallback?: SlideSpecSlide['evidenceUnits']): SlideSpecSlide['evidenceUnits'] {
  if (!Array.isArray(raw)) return fallback;
  const units = raw.map((value) => {
    const obj = value && typeof value === 'object' ? value as Record<string, unknown> : {};
    return {
      id: cleanText(String(obj.id || ''), '', 40), claim: cleanText(String(obj.claim || ''), '', 40),
      evidence: cleanText(String(obj.evidence || ''), '', 80), action: cleanText(String(obj.action || ''), '', 48),
    };
  }).filter(unit => unit.id && unit.claim && unit.evidence && unit.action).slice(0, 4);
  return units.length ? units : fallback;
}

export function normalizeContentStrategy(raw: unknown, fallback?: SlideContentStrategy): SlideContentStrategy | undefined {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const strategy = {
    role: cleanText(String(obj.role || fallback?.role || ''), '', 48),
    decisionQuestion: cleanText(String(obj.decisionQuestion || fallback?.decisionQuestion || ''), '', 96),
    message: cleanText(String(obj.message || fallback?.message || ''), '', 110),
    evidence: cleanText(String(obj.evidence || fallback?.evidence || ''), '', 130),
    takeaway: cleanText(String(obj.takeaway || fallback?.takeaway || ''), '', 110),
  };
  return Object.values(strategy).some(Boolean) ? strategy : fallback;
}

export function normalizeChart(raw: unknown, zh: boolean): ChartSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const labels = Array.isArray(obj.labels) ? obj.labels.map((v) => cleanText(String(v), '', 18)).filter(Boolean).slice(0, 5) : [];
  const values = Array.isArray(obj.values) ? obj.values.map((v) => Math.max(0, Math.min(100, Number(v) || 0))).slice(0, labels.length) : [];
  if (labels.length < 2 || values.length < 2) return null;
  return { title: cleanText(String(obj.title || (zh ? '\u8d8b\u52bf' : 'Trend')), zh ? '\u8d8b\u52bf' : 'Trend', 32), labels, values };
}

export function normalizeMetrics(raw: unknown): MetricSpec[] | null {
  if (!Array.isArray(raw)) return null;
  const metrics = raw.map((item) => {
    const obj = item && typeof item === 'object' ? item as Record<string, unknown> : {};
    return {
      label: cleanText(String(obj.label || ''), '', 26),
      value: cleanText(String(obj.value || ''), '', 18),
      note: obj.note ? cleanText(String(obj.note), '', 40) : undefined,
    };
  }).filter((m) => m.label && m.value).slice(0, 3);
  return metrics.length ? metrics : null;
}

export function normalizeHex(value: unknown, fallback: string): string {
  const text = String(value || '').replace(/^#/, '').trim();
  return isHex(text) ? text.toUpperCase() : fallback;
}

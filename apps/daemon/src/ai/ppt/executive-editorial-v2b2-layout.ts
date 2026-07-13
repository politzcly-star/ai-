import { createV2B2RenderPlan, hasSafeV2B2RenderPlan } from './executive-editorial-v2b2-render-plan.js';
import type { DesignPageRole, EvidenceUnit, PageIntent, SlideSpecSlide } from './types.js';

export const EXECUTIVE_EDITORIAL_V2B2_TYPE = {
  title: 35,
  section: 24,
  body: 16,
  label: 16,
} as const;

export type Rect = Readonly<{ x: number; y: number; w: number; h: number }>;
const canvas = { w: 13.333, h: 7.5 } as const;

/** Safe zones are role-owned. Connectors and decorative geometry must stay out. */
export const EXECUTIVE_EDITORIAL_V2B2_SAFE_ZONES: Readonly<Record<DesignPageRole, readonly Rect[]>> = {
  'hero-cover': [{ x: .7, y: 1.1, w: 6.7, h: 4.6 }],
  'narrative-opening': [{ x: .7, y: 1.1, w: 5.8, h: 1.5 }, { x: .7, y: 3.0, w: 5.5, h: 2.8 }, { x: 7.2, y: 3.0, w: 5.3, h: 2.8 }],
  'narrative-core-claim': [{ x: .7, y: 1.1, w: 7.7, h: 1.5 }, { x: .7, y: 3.0, w: 5.7, h: 2.9 }, { x: 7.3, y: 3.0, w: 5.1, h: 2.9 }],
  'data-evidence': [{ x: .7, y: 1.1, w: 11.7, h: 1.35 }, { x: .7, y: 3.0, w: 2.9, h: 2.6 }, { x: 4.2, y: 3.0, w: 8.1, h: 2.75 }],
  'comparison': [{ x: .7, y: 1.1, w: 11.7, h: 1.35 }, { x: .8, y: 2.85, w: 5.2, h: 3.15 }, { x: 7.2, y: 2.85, w: 5.2, h: 3.15 }],
  'capability-matrix': [{ x: .7, y: 1.1, w: 11.7, h: 1.35 }, { x: 1.2, y: 2.7, w: 10.9, h: 3.4 }],
  'process-architecture': [{ x: .7, y: 1.1, w: 11.7, h: 1.35 }, { x: .7, y: 2.7, w: 12.0, h: 3.2 }],
  'roadmap': [{ x: .7, y: 1.1, w: 11.7, h: 1.35 }, { x: 1.0, y: 2.75, w: 11.2, h: 3.0 }],
  'visual-synthesis': [{ x: .7, y: 1.1, w: 11.7, h: 1.35 }, { x: .8, y: 2.75, w: 11.6, h: 3.15 }],
  'closing': [{ x: .7, y: 1.1, w: 6.7, h: 4.6 }],
};

export function rectWithinCanvas(rect: Rect): boolean {
  return rect.x >= 0 && rect.y >= 0 && rect.w > 0 && rect.h > 0 && rect.x + rect.w <= canvas.w && rect.y + rect.h <= canvas.h;
}

export function rectsOverlap(left: Rect, right: Rect): boolean {
  return left.x < right.x + right.w && left.x + left.w > right.x && left.y < right.y + right.h && left.y + left.h > right.y;
}

/** Conservative: reject/reflow at the planner seam rather than shrinking fonts. */
export function canFitEditorialText(text: string, rect: Rect, fontPt: number): boolean {
  if (!text || !rectWithinCanvas(rect) || fontPt < EXECUTIVE_EDITORIAL_V2B2_TYPE.body) return false;
  const charsPerLine = Math.max(6, Math.floor(rect.w * 72 / (fontPt * .92)));
  const lines = Math.ceil([...text].length / charsPerLine);
  const maxLines = Math.max(1, Math.floor(rect.h * 72 / (fontPt * 1.35)));
  return lines <= maxLines;
}

export function hasSafeV2B2Layout(role: DesignPageRole, slide: SlideSpecSlide, evidenceUnits: readonly EvidenceUnit[] | undefined, page?: PageIntent): boolean {
  const zones = EXECUTIVE_EDITORIAL_V2B2_SAFE_ZONES[role];
  if (!zones?.every(rectWithinCanvas) || !canFitEditorialText(slide.title, zones[0]!, EXECUTIVE_EDITORIAL_V2B2_TYPE.title)) return false;
  if (role === 'hero-cover' || role === 'closing') return true;
  // The process role is the narrow, explicit exception to the deck-wide
  // 2–3-unit density rule: its four independent stages are the frozen
  // input → decision gate → rule/component → output/delivery contract.
  const expectedUnits = role === 'process-architecture' ? 4 : undefined;
  if (!evidenceUnits || (expectedUnits ? evidenceUnits.length !== expectedUnits : evidenceUnits.length < 2 || evidenceUnits.length > 3)) return false;
  // One evidence unit has one purpose and must be short enough for its allocated editorial zone.
  if (!evidenceUnits.every((unit) => [unit.claim, unit.evidence, unit.action].every((part) => canFitEditorialText(part, zones[Math.min(1, zones.length - 1)]!, EXECUTIVE_EDITORIAL_V2B2_TYPE.body)))) return false;
  // The estimator is only an admission guard. The shared render-plan ledger is
  // the authoritative geometry consumed by preview and PPTX.
  return !!page && hasSafeV2B2RenderPlan(createV2B2RenderPlan(page, slide));
}

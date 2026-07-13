import type { DesignPageRole, EvidenceUnit, PageIntent, SlideSpecSlide } from './types.js';

/** The only semantic typography scale used by the V2-B2 renderers. */
export const EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY = {
  title: 35,
  section: 24,
  body: 16,
  chrome: 8,
} as const;

export type Rect = Readonly<{ x: number; y: number; w: number; h: number }>;
export type RenderNodeKind = 'text' | 'node' | 'connector' | 'container';
export interface RenderNode {
  id: string;
  kind: RenderNodeKind;
  rect: Rect;
  text?: string;
  fontPt?: number;
  /** Decorative chrome is deliberately outside the semantic type contract. */
  semantic?: boolean;
  /** A text item may sit inside its own background container, and nowhere else. */
  allows?: readonly string[];
}
export interface V2B2RenderPlan { role: DesignPageRole; nodes: readonly RenderNode[] }

const CANVAS = { w: 13.333, h: 7.5 } as const;
const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const unitY = [2.85, 4.18, 5.51] as const;

function matrixNodes(units: readonly EvidenceUnit[]): RenderNode[] {
  const nodes: RenderNode[] = [];
  const columns = ['判断', '证据', '行动'];
  columns.forEach((label, column) => nodes.push({ id: `matrix-column-${column + 1}`, kind: 'text', rect: rect(3.35 + column * 3.05, 2.72, 2.72, .25), text: label, fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.body, semantic: true }));
  units.forEach((unit, row) => {
    nodes.push({ id: `matrix-row-${row + 1}`, kind: 'text', rect: rect(.72, 3.14 + row * .82, 2.28, .42), text: `0${row + 1} ${unit.id}`, fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.body, semantic: true });
    ([unit.claim, unit.evidence, unit.action] as const).forEach((text, column) => {
      const id = `matrix-cell-${row + 1}-${column + 1}`;
      const box = `${id}-box`;
      nodes.push(
        { id: box, kind: 'node', rect: rect(3.35 + column * 3.05, 3.06 + row * .82, 2.72, .74), allows: [id] },
        { id, kind: 'text', rect: rect(3.53 + column * 3.05, 3.13 + row * .82, 2.36, .60), text, fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.body, semantic: true, allows: [box] },
      );
    });
  });
  return nodes;
}

function unitNodes(unit: EvidenceUnit, index: number, role: DesignPageRole): RenderNode[] {
  const id = `unit-${index + 1}`;
  // The four process stages intentionally use the same text grammar as every
  // other role. The visual role chooses geometry, not an alternative source.
  const column = role === 'comparison' && index < 2 ? index : 0;
  const x = role === 'comparison' && index < 2 ? .8 + column * 6.3 : .8;
  const w = role === 'comparison' && index < 2 ? 5.75 : 11.73;
  const y = role === 'process-architecture' ? 3.05 : unitY[index]!;
  const h = role === 'process-architecture' ? 2.45 : 1.08;
  const container = `${id}-box`;
  const compact = role === 'comparison' && index < 2;
  const claimW = compact ? 1.65 : Math.min(3.3, w - .44);
  const evidenceX = x + (compact ? 1.9 : 3.65);
  const evidenceW = compact ? 2.65 : Math.max(3.3, w - 6.4);
  const actionX = x + (compact ? 4.7 : w - 2.35);
  const actionW = compact ? .72 : 2.1;
  return [
    { id: container, kind: 'container', rect: rect(x, y, w, h), allows: [`${id}-claim`, `${id}-evidence`, `${id}-action`] },
    { id: `${id}-claim`, kind: 'text', rect: rect(x + .22, y + .16, claimW, .34), text: unit.claim, fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.section, semantic: true, allows: [container] },
    { id: `${id}-evidence`, kind: 'text', rect: rect(evidenceX, y + .16, evidenceW, .34), text: unit.evidence, fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.body, semantic: true, allows: [container] },
    { id: `${id}-action`, kind: 'text', rect: rect(actionX, y + .16, actionW, .34), text: unit.action, fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.body, semantic: true, allows: [container] },
  ];
}

/**
 * One authoritative geometry ledger feeds both render branches. It is built
 * from the exact PageIntent evidence units; hard-coded display copy is not a
 * second source of truth.
 */
export function createV2B2RenderPlan(page: PageIntent, slide: SlideSpecSlide): V2B2RenderPlan {
  const nodes: RenderNode[] = [
    { id: 'chrome-role', kind: 'text', rect: rect(.7, .55, 4.8, .18), text: page.role.replaceAll('-', ' / ').toUpperCase(), fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.chrome },
    { id: 'chrome-number', kind: 'text', rect: rect(10.55, .55, 2.1, .22), text: '', fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.chrome },
    { id: 'title', kind: 'text', rect: rect(.7, 1.05, 11.85, .86), text: slide.title, fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.title, semantic: true },
    { id: 'subtitle', kind: 'text', rect: rect(.74, 2.05, 11.4, .42), text: slide.subtitle ?? '', fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.section, semantic: true },
  ];
  if (page.role === 'hero-cover' || page.role === 'closing') return { role: page.role, nodes };
  const units = page.evidenceUnits ?? [];
  if (page.role === 'capability-matrix') {
    // A matrix is a semantic 3 x 3 relationship map, not three horizontal
    // evidence cards. Every cell is sourced from the typed unit fields.
    nodes.push(...matrixNodes(units));
  } else if (page.role === 'process-architecture') {
    units.forEach((unit, index) => {
      const x = .5 + index * 3.2;
      const id = `unit-${index + 1}`;
      const box = `${id}-box`;
      nodes.push(
        { id: box, kind: 'node', rect: rect(x, 3.0, 2.65, 2.62), allows: [`${id}-claim`, `${id}-evidence`, `${id}-action`] },
        { id: `${id}-claim`, kind: 'text', rect: rect(x + .18, 3.18, 2.25, .64), text: unit.claim, fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.section, semantic: true, allows: [box] },
        { id: `${id}-evidence`, kind: 'text', rect: rect(x + .18, 3.98, 2.25, .72), text: unit.evidence, fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.body, semantic: true, allows: [box] },
        { id: `${id}-action`, kind: 'text', rect: rect(x + .18, 4.88, 2.25, .56), text: unit.action, fontPt: EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.body, semantic: true, allows: [box] },
      );
      if (index) nodes.push({ id: `connector-${index}`, kind: 'connector', rect: rect(x - .42, 4.28, .3, .04) });
    });
  } else {
    units.forEach((unit, index) => nodes.push(...unitNodes(unit, index, page.role)));
  }
  return { role: page.role, nodes };
}

export function rectWithinCanvas(rectangle: Rect): boolean {
  return rectangle.x >= 0 && rectangle.y >= 0 && rectangle.w > 0 && rectangle.h > 0 && rectangle.x + rectangle.w <= CANVAS.w && rectangle.y + rectangle.h <= CANVAS.h;
}
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function canFitNodeText(text: string, rectangle: Rect, fontPt: number): boolean {
  const charsPerLine = Math.max(5, Math.floor(rectangle.w * 72 / (fontPt * .92)));
  const lines = Math.ceil([...text].length / charsPerLine);
  const maxLines = Math.max(1, Math.floor(rectangle.h * 72 / (fontPt * 1.35)));
  return lines <= maxLines;
}

/** Fails closed before either renderer sees unsafe geometry or undersized type. */
export function hasSafeV2B2RenderPlan(plan: V2B2RenderPlan): boolean {
  if (!plan.nodes.every((node) => rectWithinCanvas(node.rect))) return false;
  if (!plan.nodes.filter((node) => node.semantic).every((node) => node.kind === 'text' && (node.fontPt ?? 0) >= EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.body && !!node.text)) return false;
  for (let a = 0; a < plan.nodes.length; a += 1) for (let b = a + 1; b < plan.nodes.length; b += 1) {
    const left = plan.nodes[a]!; const right = plan.nodes[b]!;
    if (!rectsOverlap(left.rect, right.rect)) continue;
    const allowed = left.allows?.includes(right.id) || right.allows?.includes(left.id);
    if (!allowed && (left.kind === 'text' || right.kind === 'text') && (left.kind === 'node' || left.kind === 'connector' || right.kind === 'node' || right.kind === 'connector' || (left.kind === 'text' && right.kind === 'text'))) return false;
  }
  return true;
}

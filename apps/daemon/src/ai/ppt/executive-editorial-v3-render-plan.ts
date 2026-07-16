import { EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY, type Rect, type RenderNode, type V2B2RenderPlan } from './executive-editorial-v2b2-render-plan.js';
import type { EvidenceUnit, PageIntent, SlideSpecSlide, V3Composition } from './types.js';

const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const text = (id: string, bounds: Rect, value: string, fontPt: number, allows: readonly string[] = []): RenderNode => ({ id, kind: 'text', rect: bounds, text: value, fontPt, semantic: true, allows });
const box = (id: string, bounds: Rect, allows: readonly string[], shape: RenderNode['shape'] = 'rect'): RenderNode => ({ id, kind: 'node', rect: bounds, allows, shape });

function common(page: PageIntent, slide: SlideSpecSlide): RenderNode[] {
  return [
    { id: 'chrome-role', kind: 'text', rect: rect(.72, .55, 5.4, .18), text: page.pageDesignBrief!.composition.replaceAll('-', ' / ').toUpperCase(), fontPt: 8 },
    { id: 'chrome-number', kind: 'text', rect: rect(10.55, .55, 2.05, .18), text: '', fontPt: 8 },
    text('title', rect(.72, 1.02, 11.85, .82), slide.title, EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.title),
    text('subtitle', rect(.74, 2.05, 11.2, .42), slide.subtitle ?? '', EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.section),
  ];
}

function decision(units: readonly EvidenceUnit[]): RenderNode[] {
  const nodes: RenderNode[] = [
    { id: 'decision-rail', kind: 'connector', rect: rect(5.12, 2.85, .035, 3.48) },
    box('decision-lead-panel', rect(.72, 2.9, 3.7, 3.12), ['decision-lead', 'decision-lead-note'], 'focus'),
    text('decision-lead', rect(1.03, 3.28, 3.08, 1.16), units[0]!.claim, 24, ['decision-lead-panel']),
    text('decision-lead-note', rect(1.03, 4.86, 3.08, .72), units[0]!.evidence, 16, ['decision-lead-panel']),
  ];
  units.slice(0, 3).forEach((unit, index) => {
    const y = 2.92 + index * 1.08; const container = `decision-${index + 1}`;
    nodes.push(box(container, rect(5.75, y, 6.58, .94), [`decision-${index + 1}-number`, `decision-${index + 1}-claim`, `decision-${index + 1}-copy`]), text(`decision-${index + 1}-number`, rect(6.0, y + .18, .42, .26), `0${index + 1}`, 16, [container]), text(`decision-${index + 1}-claim`, rect(6.72, y + .12, 2.18, .32), unit.claim, 24, [container]), text(`decision-${index + 1}-copy`, rect(9.18, y + .12, 2.78, .62), `${unit.evidence} · ${unit.action}`, 16, [container]));
  });
  return nodes;
}

function comparison(units: readonly EvidenceUnit[]): RenderNode[] {
  const nodes: RenderNode[] = [];
  const columns = [{ x: .72, w: 4.22, unit: units[0]!, id: 'before' }, { x: 5.25, w: 7.08, unit: units[1]!, id: 'after' }];
  columns.forEach((column, index) => {
    const id = `comparison-${column.id}`; nodes.push(box(id, rect(column.x, 2.9, column.w, 2.58), [`${id}-label`, `${id}-claim`, `${id}-evidence`, `${id}-action`], index ? 'focus' : 'rect'), text(`${id}-label`, rect(column.x + .28, 3.08, 1.7, .62), index ? 'AFTER / 可复用' : 'BEFORE / 单次', 16, [id]), text(`${id}-claim`, rect(column.x + .28, 3.78, column.w - .56, .42), column.unit.claim, 24, [id]), text(`${id}-evidence`, rect(column.x + .28, 4.4, column.w - .56, .32), column.unit.evidence, 16, [id]), text(`${id}-action`, rect(column.x + .28, 4.9, column.w - .56, .25), column.unit.action, 16, [id]));
  });
  nodes.push(box('comparison-outcome', rect(.72, 5.82, 11.61, .62), ['comparison-outcome-title', 'comparison-outcome-copy'], 'focus'), text('comparison-outcome-title', rect(1.02, 5.99, 2.3, .24), units[2]!.claim, 16, ['comparison-outcome']), text('comparison-outcome-copy', rect(3.72, 5.99, 8.15, .24), `${units[2]!.evidence} · ${units[2]!.action}`, 16, ['comparison-outcome']));
  return nodes;
}

function process(units: readonly EvidenceUnit[]): RenderNode[] {
  const nodes: RenderNode[] = [{ id: 'process-rail', kind: 'connector', rect: rect(.94, 5.95, 11.2, .035) }];
  units.slice(0, 4).forEach((unit, index) => {
    const x = .7 + index * 3.12; const id = `process-${index + 1}`;
    nodes.push(box(id, rect(x, 3.0, 2.72, 2.42), [`${id}-ordinal`, `${id}-claim`, `${id}-evidence`, `${id}-action`], 'chevron'), text(`${id}-ordinal`, rect(x + .26, 3.24, .4, .22), `0${index + 1}`, 16, [id]), text(`${id}-claim`, rect(x + .26, 3.68, 1.95, .52), unit.claim, 24, [id]), text(`${id}-evidence`, rect(x + .26, 4.36, 1.95, .7), unit.evidence, 16, [id]), text(`${id}-action`, rect(x + .26, 5.14, 1.95, .22), unit.action, 16, [id]));
  });
  return nodes;
}

function photo(units: readonly EvidenceUnit[]): RenderNode[] {
  return [
    box('photo-anchor', rect(7.2, 2.72, 5.13, 3.58), ['photo-anchor-overlay'], 'focus'),
    text('photo-anchor-overlay', rect(7.58, 5.5, 4.38, .34), '现场 → 规则 → 可复用系统', 16, ['photo-anchor']),
    { id: 'photo-rule', kind: 'connector', rect: rect(.74, 3.0, 1.22, .035) },
    text('photo-claim', rect(.78, 3.4, 5.55, .64), units[0]!.claim, 24),
    text('photo-evidence', rect(.78, 4.38, 5.55, .46), units[0]!.evidence, 16),
    box('photo-insight', rect(.78, 5.18, 5.55, .92), ['photo-insight-title', 'photo-insight-copy']),
    // Office's Chinese line breaking is stricter than the generic estimator.
    text('photo-insight-title', rect(1.02, 5.38, 2.08, .52), units[1]!.claim, 16, ['photo-insight']),
    text('photo-insight-copy', rect(3.36, 5.32, 2.22, .62), units[1]!.action, 16, ['photo-insight']),
  ];
}

function data(units: readonly EvidenceUnit[]): RenderNode[] {
  const nodes: RenderNode[] = [
    box('data-number', rect(.78, 2.92, 2.72, 2.48), ['data-number-value', 'data-number-label'], 'focus'), text('data-number-value', rect(1.03, 3.4, 2.18, .6), units[0]!.claim, 35, ['data-number']), text('data-number-label', rect(1.03, 4.32, 2.18, .62), units[0]!.evidence, 16, ['data-number']),
    box('data-bars', rect(3.88, 2.92, 4.22, 2.48), ['data-bar-1', 'data-bar-2', 'data-bar-3', 'data-bar-4']),
    box('data-action', rect(8.52, 2.92, 3.8, 2.48), ['data-action-claim', 'data-action-evidence', 'data-action-next'], 'focus'), text('data-action-claim', rect(8.83, 3.28, 3.18, .42), units[1]!.claim, 24, ['data-action']), text('data-action-evidence', rect(8.83, 3.94, 3.18, .64), units[1]!.evidence, 16, ['data-action']), text('data-action-next', rect(8.83, 4.84, 3.18, .22), units[2]!.action, 16, ['data-action']),
    text('data-implication', rect(.8, 5.88, 11.5, .34), `${units[2]!.claim}：${units[2]!.evidence}`, 16),
  ];
  [1.12, 1.56, .82, 1.9].forEach((height, index) => nodes.push(box(`data-bar-${index + 1}`, rect(4.3 + index * .78, 5.0 - height, .45, height), [], index === 3 ? 'focus' : 'rect')));
  return nodes;
}

function bento(units: readonly EvidenceUnit[]): RenderNode[] {
  const combinedResult: EvidenceUnit = {
    id: 'combined-result',
    claim: /[\u3400-\u9fff]/.test(units.map(unit => unit.claim).join('')) ? '组合结果' : 'Combined outcome',
    evidence: units.slice(1).map(unit => unit.claim).join(' · '),
    action: units[2]!.action,
    visual: units[2]!.visual,
  };
  const nodes: RenderNode[] = [
    box('case-main', rect(.72, 2.9, 5.48, 3.42), ['case-main-label', 'case-main-claim', 'case-main-copy'], 'focus'), text('case-main-label', rect(1.04, 3.05, 1.5, .62), 'OPERATING CASE', 16, ['case-main']), text('case-main-claim', rect(1.04, 3.74, 4.72, .52), units[0]!.claim, 24, ['case-main']), text('case-main-copy', rect(1.04, 4.65, 4.72, .52), `${units[0]!.evidence} · ${units[0]!.action}`, 16, ['case-main']),
  ];
  [{ x: 6.58, y: 2.9, w: 2.62, h: 1.5, unit: units[1]!, id: 'asset' }, { x: 9.58, y: 2.9, w: 2.75, h: 1.5, unit: units[2]!, id: 'outcome' }, { x: 6.58, y: 4.8, w: 5.75, h: 1.52, unit: combinedResult, id: 'result' }].forEach((cell, index) => {
    const id = `case-${cell.id}`; nodes.push(box(id, rect(cell.x, cell.y, cell.w, cell.h), [`${id}-claim`, `${id}-copy`], index === 2 ? 'focus' : 'rect'), text(`${id}-claim`, rect(cell.x + .22, cell.y + .24, cell.w - .44, .32), cell.unit.claim, 24, [id]), text(`${id}-copy`, rect(cell.x + .22, cell.y + .62, cell.w - .44, .94), `${cell.unit.evidence} · ${cell.unit.action}`, 16, [id]));
  });
  return nodes;
}

/** One V3 ledger feeds both preview and PPTX; composition follows PageDesignBrief. */
export function createV3RenderPlan(page: PageIntent, slide: SlideSpecSlide): V2B2RenderPlan {
  const composition = page.pageDesignBrief?.composition; const units = page.evidenceUnits ?? []; const nodes = common(page, slide);
  if (composition === 'decision-editorial-split') nodes.push(...decision(units));
  else if (composition === 'comparison-asymmetric-bento') nodes.push(...comparison(units));
  else if (composition === 'process-evidence-rail') nodes.push(...process(units));
  else if (composition === 'photo-insight-split') nodes.push(...photo(units));
  else if (composition === 'data-narrative') nodes.push(...data(units));
  else if (composition === 'case-bento') nodes.push(...bento(units));
  return { role: page.role, nodes };
}

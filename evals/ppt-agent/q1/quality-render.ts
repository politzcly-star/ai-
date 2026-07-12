/** Offline Q1-B evidence renderer. It uses no remote assets or model output. */
export type QualityCheck = 'safeMargin48px' | 'cardGap20px' | 'noOverlapOrClipping' | 'bodyText18px' | 'footnote14px' | 'contrastThreshold' | 'onePrimaryFocalPoint' | 'hierarchy' | 'sanitizedSvg';

export interface QualityElement {
  id: string;
  tag: 'rect' | 'circle' | 'path' | 'text';
  role: 'layout' | 'text' | 'decorative';
  bbox: { x: number; y: number; width: number; height: number };
  fill?: string;
  background?: string;
  fontPx?: number;
  primary?: boolean;
}

export interface QualitySvgResult { svg: string; schema: QualityElement[]; checks: Record<QualityCheck, boolean>; evidence: Record<QualityCheck, unknown>; }

const CANVAS = { width: 1280, height: 720, margin: 48, minGap: 20 };
const escape = (value: string) => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char]!));

/**
 * This evidence channel does not need SVG links. Reject every URL-bearing
 * attribute, rather than attempting to recognize a safe scheme or fragment.
 * That keeps the sanitizer default-deny if this renderer is ever fed markup
 * outside its own deterministic templates.
 */
export function sanitizeSvg(svg: string): string {
  const forbidden = [
    /<(?:script|foreignObject|iframe|object|embed|image)\b/i,
    /\son[\w:-]+\s*=/i,
    /\s(?:href|xlink:href|src)\s*=/i,
    /\sstyle\s*=|<style\b/i,
  ];
  if (forbidden.some((pattern) => pattern.test(svg))) throw new Error('unsafe SVG rejected');
  return svg;
}

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });
const rect = (schema: QualityElement[], id: string, b: ReturnType<typeof box>, fill: string, role: QualityElement['role'] = 'layout', primary = false) => {
  schema.push({ id, tag: 'rect', role, bbox: b, fill, primary });
  return `<rect data-q1-id="${id}" x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="16" fill="${fill}"/>`;
};
const circle = (schema: QualityElement[], id: string, cx: number, cy: number, r: number, fill: string, primary = false) => {
  const b = box(cx - r, cy - r, r * 2, r * 2);
  schema.push({ id, tag: 'circle', role: 'layout', bbox: b, fill, primary });
  return `<circle data-q1-id="${id}" cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
};
const text = (schema: QualityElement[], id: string, x: number, y: number, value: string, size: number, fill: string, background: string, role: QualityElement['role'] = 'text') => {
  // The renderer owns its font set. The conservative width estimate is only
  // used for margin/collision evidence. Truncation is intentional in this
  // visual-only Q1 evidence renderer: an unwrapped string is not allowed to
  // silently overrun the safe rail and still receive a passing geometry claim.
  const capacity = Math.max(1, Math.floor((CANVAS.width - x - CANVAS.margin) / (size * 0.72)));
  const display = value.length > capacity ? `${value.slice(0, Math.max(1, capacity - 1))}…` : value;
  const b = box(x, y - size, display.length * size * 0.72, size * 1.25);
  schema.push({ id, tag: 'text', role, bbox: b, fill, background, fontPx: size });
  return `<text data-q1-id="${id}" x="${x}" y="${y}" font-family="Arial" font-size="${size}" font-weight="${size >= 24 ? '700' : '400'}" fill="${fill}">${escape(display)}</text>`;
};

function parseElementIds(svg: string): string[] {
  return Array.from(svg.matchAll(/<(rect|circle|path|text)\b[^>]*\bdata-q1-id="([^"]+)"[^>]*>/gi)).map((match) => match[2]!);
}
function disjoint(a: QualityElement['bbox'], b: QualityElement['bbox']) {
  return a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
}
function gap(a: QualityElement['bbox'], b: QualityElement['bbox']) {
  const horizontal = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width));
  const vertical = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.height, b.y + b.height));
  return horizontal || vertical;
}
function luminance(hex: string) {
  const channels = hex.replace('#', '').match(/.{2}/g)?.map((part) => Number.parseInt(part, 16) / 255) ?? [];
  const values = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * values[0]! + 0.7152 * values[1]! + 0.0722 * values[2]!;
}
function contrast(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** Parse the emitted SVG IDs, then verify every declared visible element. */
export function probeQualitySvg(svg: string, schema: readonly QualityElement[]): { checks: Record<QualityCheck, boolean>; evidence: Record<QualityCheck, unknown> } {
  let sanitized = true;
  try { sanitizeSvg(svg); } catch { sanitized = false; }
  const ids = parseElementIds(svg);
  const idsMatchSchema = ids.length === schema.length && ids.every((id, index) => id === schema[index]?.id);
  const visible = schema.filter((element) => element.role !== 'decorative');
  const layout = schema.filter((element) => element.role === 'layout');
  const textElements = schema.filter((element) => element.role === 'text');
  const withinCanvas = visible.every(({ bbox }) => bbox.x >= CANVAS.margin && bbox.y >= CANVAS.margin && bbox.x + bbox.width <= CANVAS.width - CANVAS.margin && bbox.y + bbox.height <= CANVAS.height - CANVAS.margin);
  const intersections = layout.flatMap((element, index) => layout.slice(index + 1).filter((other) => !disjoint(element.bbox, other.bbox)).map((other) => `${element.id}:${other.id}`));
  const layoutGaps = layout.flatMap((element, index) => layout.slice(index + 1).filter((other) => disjoint(element.bbox, other.bbox)).map((other) => ({ pair: `${element.id}:${other.id}`, gap: gap(element.bbox, other.bbox) })));
  const primary = layout.filter((element) => element.primary);
  const maxArea = Math.max(...layout.map((element) => element.bbox.width * element.bbox.height));
  const contrastEvidence = textElements.map((element) => ({ id: element.id, ratio: contrast(element.fill!, element.background!) }));
  const checks: Record<QualityCheck, boolean> = {
    safeMargin48px: idsMatchSchema && withinCanvas,
    cardGap20px: idsMatchSchema && layoutGaps.every((entry) => entry.gap >= CANVAS.minGap),
    noOverlapOrClipping: idsMatchSchema && intersections.length === 0 && withinCanvas,
    bodyText18px: textElements.some((element) => element.fontPx === 18),
    footnote14px: textElements.some((element) => element.fontPx === 14),
    contrastThreshold: contrastEvidence.every((entry) => entry.ratio >= 4.5),
    onePrimaryFocalPoint: primary.length === 1 && primary[0]!.bbox.width * primary[0]!.bbox.height === maxArea,
    hierarchy: textElements.some((element) => element.fontPx === 36) && textElements.some((element) => element.fontPx === 18),
    sanitizedSvg: sanitized,
  };
  return { checks, evidence: { safeMargin48px: { idsMatchSchema, withinCanvas, canvas: CANVAS }, cardGap20px: layoutGaps, noOverlapOrClipping: { intersections, withinCanvas }, bodyText18px: textElements.filter((element) => element.fontPx === 18).map((element) => element.id), footnote14px: textElements.filter((element) => element.fontPx === 14).map((element) => element.id), contrastThreshold: contrastEvidence, onePrimaryFocalPoint: primary.map((element) => element.id), hierarchy: textElements.map((element) => ({ id: element.id, fontPx: element.fontPx })), sanitizedSvg: { sanitized, forbiddenUrlBearingAttributes: true } } };
}

export function renderQualitySvg(slide: { type: string; title: string; bullets?: string[]; metrics?: Array<{ value: string }> }, index: number): QualitySvgResult {
  const family = slide.type === 'comparison' ? 'comparison' : ['process', 'timeline', 'roadmap'].includes(slide.type) ? 'path' : ['matrix', 'case-study'].includes(slide.type) ? 'ecosystem' : ['chart', 'big-number'].includes(slide.type) ? 'data' : 'focus';
  const schema: QualityElement[] = [];
  const title = slide.title;
  const bullets = slide.bullets ?? [];
  const base = `${rect(schema, 'bg', box(48, 48, 1184, 624), '#F8FAFC', 'decorative')}${rect(schema, 'accent', box(48, 48, 1184, 8), '#9A3412', 'decorative')}${text(schema, 'title', 64, 98, title, 36, '#172033', '#F8FAFC')}${text(schema, 'label', 64, 132, `${family.toUpperCase()} / ${String(index + 1).padStart(2, '0')}`, 14, '#475569', '#F8FAFC')}${text(schema, 'footnote', 64, 660, 'Q1 deterministic layout evidence', 14, '#475569', '#F8FAFC')}`;
  let body = '';
  if (family === 'comparison') body = [0, 1, 2].map((i) => { const x = 64 + i * 390; const fill = i === 2 ? '#172033' : i === 1 ? '#9A3412' : '#FFF7ED'; return `${rect(schema, `card-${i}`, box(x, 190, 350, 330), fill, 'layout', i === 2)}${text(schema, `body-${i}`, x + 28, 350, bullets[i] || `Decision ${i + 1}`, 18, i === 0 ? '#172033' : '#FFFFFF', fill)}`; }).join('');
  else if (family === 'path') { schema.push({ id: 'path-line', tag: 'path', role: 'decorative', bbox: box(150, 367, 980, 6), fill: '#9A3412' }); body = `<path data-q1-id="path-line" d="M150 370H1130" stroke="#9A3412" stroke-width="6"/>${[0, 1, 2, 3, 4].map((i) => { const cx = 150 + i * 245; const cy = i % 2 ? 430 : 310; const fill = i % 2 ? '#172033' : '#9A3412'; return `${circle(schema, `node-${i}`, cx, cy, 64, fill, i === 2)}${text(schema, `body-${i}`, cx - 44, cy + 6, bullets[i] || `Step ${i + 1}`, 18, '#FFFFFF', fill)}`; }).join('')}`; }
  else if (family === 'ecosystem') { const lines = [[640,370,220,250],[640,370,1060,250],[640,370,280,520],[640,370,1000,520]]; lines.forEach((line, i) => schema.push({ id: `line-${i}`, tag: 'path', role: 'decorative', bbox: box(Math.min(line[0], line[2]), Math.min(line[1], line[3]), Math.abs(line[2]-line[0]), Math.abs(line[3]-line[1])), fill: '#CBD5E1' })); body = `${lines.map((line, i) => `<path data-q1-id="line-${i}" d="M${line[0]} ${line[1]}L${line[2]} ${line[3]}" stroke="#CBD5E1" stroke-width="3"/>`).join('')}${rect(schema, 'hub', box(490, 300, 300, 140), '#172033', 'layout', true)}${text(schema, 'hub-text', 520, 380, title, 18, '#FFFFFF', '#172033')}${[0,1,2,3].map((i) => { const x = i < 2 ? 100 + i * 840 : 160 + (i - 2) * 780; const y = i < 2 ? 190 : 480; return `${rect(schema, `node-${i}`, box(x, y, 240, 80), '#FFF7ED')}${text(schema, `body-${i}`, x + 20, y + 48, bullets[i] || `Node ${i + 1}`, 18, '#172033', '#FFF7ED')}`; }).join('')}`; }
  else if (family === 'data') body = `${rect(schema, 'metric', box(64, 190, 350, 360), '#172033', 'layout', true)}${text(schema, 'metric-text', 100, 390, slide.metrics?.[0]?.value || '10x', 36, '#FFFFFF', '#172033')}${[0,1,2,3,4].map((i) => rect(schema, `bar-${i}`, box(500+i*125, 500-i*50, 72, 80+i*50), '#9A3412')).join('')}${text(schema, 'body-data', 500, 590, bullets[0] || 'Signal trend', 18, '#172033', '#F8FAFC')}`;
  else body = `${rect(schema, 'hero', box(64, 190, 720, 360), '#172033', 'layout', true)}${text(schema, 'hero-text', 100, 370, bullets[0] || title, 18, '#FFFFFF', '#172033')}${rect(schema, 'side-1', box(830, 190, 386, 160), '#FFF7ED')}${rect(schema, 'side-2', box(830, 390, 386, 160), '#9A3412')}${text(schema, 'body-side-1', 860, 280, bullets[1] || 'Evidence', 18, '#172033', '#FFF7ED')}${text(schema, 'body-side-2', 860, 480, bullets[2] || 'Decision', 18, '#FFFFFF', '#9A3412')}`;
  const svg = sanitizeSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" role="img">${base}${body}</svg>`);
  const { checks, evidence } = probeQualitySvg(svg, schema);
  return { svg, schema, checks, evidence };
}

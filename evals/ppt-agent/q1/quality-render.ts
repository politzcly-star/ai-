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
    /url\s*\(/i,
  ];
  if (forbidden.some((pattern) => pattern.test(svg))) throw new Error('unsafe SVG rejected');
  return svg;
}

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });
const rect = (schema: QualityElement[], id: string, b: ReturnType<typeof box>, fill: string, role: QualityElement['role'] = 'layout', primary = false) => {
  schema.push({ id, tag: 'rect', role, bbox: b, fill, primary });
  return `<rect data-q1-id="${id}" data-q1-role="${role}" x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="16" fill="${fill}"/>`;
};
const circle = (schema: QualityElement[], id: string, cx: number, cy: number, r: number, fill: string, primary = false) => {
  const b = box(cx - r, cy - r, r * 2, r * 2);
  schema.push({ id, tag: 'circle', role: 'layout', bbox: b, fill, primary });
  return `<circle data-q1-id="${id}" data-q1-role="layout" cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
};
const text = (schema: QualityElement[], id: string, x: number, y: number, value: string, size: number, fill: string, background: string, role: QualityElement['role'] = 'text', maxWidth = CANVAS.width - x - CANVAS.margin) => {
  // The renderer owns its font set. The conservative width estimate is only
  // used for margin/collision evidence. Truncation is intentional in this
  // visual-only Q1 evidence renderer: an unwrapped string is not allowed to
  // silently overrun the safe rail and still receive a passing geometry claim.
  const capacity = Math.max(1, Math.floor(maxWidth / (size * 0.72)));
  const display = value.length > capacity ? `${value.slice(0, Math.max(1, capacity - 1))}…` : value;
  const b = box(x, y - size, display.length * size * 0.72, size * 1.25);
  schema.push({ id, tag: 'text', role, bbox: b, fill, background, fontPx: size });
  return `<text data-q1-id="${id}" data-q1-role="${role}" x="${x}" y="${y}" font-family="Arial" font-size="${size}" font-weight="${size >= 24 ? '700' : '400'}" fill="${fill}">${escape(display)}</text>`;
};

type ParsedElement = QualityElement & { primary: boolean; text?: string };
const VISIBLE_TAGS = new Set<QualityElement['tag']>(['rect', 'circle', 'path', 'text']);
const ROLES = new Set<QualityElement['role']>(['layout', 'text', 'decorative']);
const NUMBER = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const decode = (value: string) => value.replace(/&(amp|lt|gt|quot|apos);/g, (_all, name: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[name]!));
function attrs(source: string): Record<string, string> | undefined {
  source = source.trim().replace(/\/$/, '').trim();
  const result: Record<string, string> = {};
  const matcher = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let cursor = 0; let match: RegExpExecArray | null;
  while ((match = matcher.exec(source))) {
    if (source.slice(cursor, match.index).trim()) return undefined;
    const name = match[1]!;
    if (name in result) return undefined;
    result[name] = match[2] ?? match[3] ?? '';
    cursor = matcher.lastIndex;
  }
  return source.slice(cursor).trim() ? undefined : result;
}
const number = (value: string | undefined) => value && NUMBER.test(value) ? Number(value) : undefined;
function pathBox(d: string, stroke: number): QualityElement['bbox'] | undefined {
  // Q1's deterministic path vocabulary is deliberately small. A complex path
  // has no trustworthy local bounding-box implementation and therefore fails.
  const tokens = Array.from(d.matchAll(/([MLHV])\s*(-?(?:\d+(?:\.\d+)?|\.\d+))(?:\s*[ ,]\s*(-?(?:\d+(?:\.\d+)?|\.\d+)))?/gi));
  if (!tokens.length || tokens.map((m) => m[0]).join('').replace(/[\s,]/g, '') !== d.replace(/[\s,]/g, '')) return undefined;
  let x = 0; let y = 0; const points: Array<[number, number]> = [];
  for (const token of tokens) {
    const command = token[1]!.toUpperCase(); const first = Number(token[2]); const second = token[3] === undefined ? undefined : Number(token[3]);
    if ((command === 'M' || command === 'L') && second === undefined) return undefined;
    if (command === 'M' || command === 'L') { x = first; y = second!; }
    else if (command === 'H') x = first;
    else y = first;
    points.push([x, y]);
  }
  const xs = points.map((point) => point[0]); const ys = points.map((point) => point[1]);
  return box(Math.min(...xs) - stroke / 2, Math.min(...ys) - stroke / 2, Math.max(...xs) - Math.min(...xs) + stroke, Math.max(...ys) - Math.min(...ys) + stroke);
}
function parseVisibleElements(svg: string): { elements: ParsedElement[]; valid: boolean; reason?: string } {
  const stripped = svg.replace(/^\s*<svg\b[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');
  const tags = Array.from(stripped.matchAll(/<\/?([a-z][\w:-]*)\b/gi)).map((match) => match[1]!.toLowerCase());
  if (stripped === svg || tags.some((tag) => !VISIBLE_TAGS.has(tag as QualityElement['tag']))) return { elements: [], valid: false, reason: 'unknown SVG element' };
  const elements: ParsedElement[] = []; const tagPattern = /<(rect|circle|path)\b([^>]*)\/?\s*>|<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
  let match: RegExpExecArray | null; let consumed = 0;
  while ((match = tagPattern.exec(stripped))) {
    if (stripped.slice(consumed, match.index).trim()) return { elements, valid: false, reason: 'unparsed SVG content' };
    consumed = tagPattern.lastIndex;
    const tag = (match[1] ?? 'text') as QualityElement['tag'];
    const attributes = attrs(match[2] ?? match[3] ?? '');
    if (!attributes || !VISIBLE_TAGS.has(tag)) return { elements, valid: false, reason: 'malformed attributes' };
    const allowed = tag === 'rect' ? new Set(['data-q1-id', 'data-q1-role', 'x', 'y', 'width', 'height', 'rx', 'fill'])
      : tag === 'circle' ? new Set(['data-q1-id', 'data-q1-role', 'cx', 'cy', 'r', 'fill'])
        : tag === 'path' ? new Set(['data-q1-id', 'data-q1-role', 'd', 'stroke', 'stroke-width', 'fill'])
          : new Set(['data-q1-id', 'data-q1-role', 'x', 'y', 'font-family', 'font-size', 'font-weight', 'fill']);
    if (Object.keys(attributes).some((name) => !allowed.has(name))) return { elements, valid: false, reason: 'non-whitelisted attribute' };
    const id = attributes['data-q1-id']; const role = attributes['data-q1-role'] as QualityElement['role'] | undefined;
    if (!id || !role || !ROLES.has(role)) return { elements, valid: false, reason: 'missing Q1 identity or role' };
    const fill = attributes.fill ?? attributes.stroke;
    if (!fill || !COLOR.test(fill)) return { elements, valid: false, reason: 'unparseable fill' };
    let bbox: QualityElement['bbox'] | undefined; let fontPx: number | undefined;
    if (tag === 'rect') { const x = number(attributes.x); const y = number(attributes.y); const width = number(attributes.width); const height = number(attributes.height); if (x !== undefined && y !== undefined && width !== undefined && height !== undefined && width >= 0 && height >= 0) bbox = box(x, y, width, height); }
    else if (tag === 'circle') { const cx = number(attributes.cx); const cy = number(attributes.cy); const r = number(attributes.r); if (cx !== undefined && cy !== undefined && r !== undefined && r >= 0) bbox = box(cx - r, cy - r, r * 2, r * 2); }
    else if (tag === 'path') { const stroke = number(attributes['stroke-width']); if (stroke !== undefined && stroke >= 0) bbox = pathBox(attributes.d ?? '', stroke); }
    else { const x = number(attributes.x); const y = number(attributes.y); fontPx = number(attributes['font-size']); const content = decode(match[4] ?? ''); if (x !== undefined && y !== undefined && fontPx !== undefined && fontPx > 0 && !/[<>]/.test(content)) bbox = box(x, y - fontPx, content.length * fontPx * 0.72, fontPx * 1.25); }
    if (!bbox) return { elements, valid: false, reason: 'unparseable geometry' };
    elements.push({ id, tag, role, bbox, fill, fontPx, primary: false, text: tag === 'text' ? decode(match[4] ?? '') : undefined });
  }
  return stripped.slice(consumed).trim() ? { elements, valid: false, reason: 'unparsed SVG content' } : { elements, valid: true };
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

/**
 * Probe SVG bytes, not the renderer's side-channel schema. The schema is only
 * an allow-list for the identities and roles the deterministic renderer is
 * permitted to emit; all dimensions, colours and collisions come from markup.
 */
export function probeQualitySvg(svg: string, schema: readonly QualityElement[]): { checks: Record<QualityCheck, boolean>; evidence: Record<QualityCheck, unknown> } {
  let sanitized = true;
  try { sanitizeSvg(svg); } catch { sanitized = false; }
  const parsed = parseVisibleElements(svg);
  const actual = parsed.elements;
  const expected = new Map(schema.map((element) => [element.id, element]));
  const ids = actual.map((element) => element.id);
  const uniqueIds = new Set(ids).size === ids.length;
  const idsMatchSchema = parsed.valid && uniqueIds && actual.length === schema.length && actual.every((element, index) => {
    const declared = expected.get(element.id);
    return declared?.tag === element.tag && declared.role === element.role && schema[index]?.id === element.id;
  });
  const visible = actual.filter((element) => element.role !== 'decorative');
  const layout = actual.filter((element) => element.role === 'layout');
  const textElements = actual.filter((element) => element.role === 'text');
  const withinCanvas = visible.every(({ bbox }) => bbox.x >= CANVAS.margin && bbox.y >= CANVAS.margin && bbox.x + bbox.width <= CANVAS.width - CANVAS.margin && bbox.y + bbox.height <= CANVAS.height - CANVAS.margin);
  const intersections = layout.flatMap((element, index) => layout.slice(index + 1).filter((other) => !disjoint(element.bbox, other.bbox)).map((other) => `${element.id}:${other.id}`));
  const textLayoutIntersections = textElements.flatMap((element) => layout.filter((other) => !disjoint(element.bbox, other.bbox) && !(other.bbox.x <= element.bbox.x && other.bbox.y <= element.bbox.y && other.bbox.x + other.bbox.width >= element.bbox.x + element.bbox.width && other.bbox.y + other.bbox.height >= element.bbox.y + element.bbox.height)).map((other) => `${element.id}:${other.id}`));
  const textIntersections = textElements.flatMap((element, index) => textElements.slice(index + 1).filter((other) => !disjoint(element.bbox, other.bbox)).map((other) => `${element.id}:${other.id}`));
  const layoutGaps = layout.flatMap((element, index) => layout.slice(index + 1).filter((other) => disjoint(element.bbox, other.bbox)).map((other) => ({ pair: `${element.id}:${other.id}`, gap: gap(element.bbox, other.bbox) })));
  const primary = layout.filter((element) => expected.get(element.id)?.primary);
  const maxArea = Math.max(...layout.map((element) => element.bbox.width * element.bbox.height));
  const contrastEvidence = textElements.map((element) => {
    const backgrounds = actual.filter((candidate) => candidate.role !== 'text' && candidate.bbox.x <= element.bbox.x && candidate.bbox.y <= element.bbox.y && candidate.bbox.x + candidate.bbox.width >= element.bbox.x + element.bbox.width && candidate.bbox.y + candidate.bbox.height >= element.bbox.y + element.bbox.height);
    const background = backgrounds.sort((a, b) => a.bbox.width * a.bbox.height - b.bbox.width * b.bbox.height)[0]?.fill;
    return { id: element.id, background, ratio: background ? contrast(element.fill!, background) : 0 };
  });
  const checks: Record<QualityCheck, boolean> = {
    safeMargin48px: idsMatchSchema && withinCanvas,
    cardGap20px: idsMatchSchema && layoutGaps.every((entry) => entry.gap >= CANVAS.minGap),
    noOverlapOrClipping: idsMatchSchema && intersections.length === 0 && textLayoutIntersections.length === 0 && textIntersections.length === 0 && withinCanvas,
    bodyText18px: idsMatchSchema && textElements.some((element) => element.fontPx === 18),
    footnote14px: idsMatchSchema && textElements.some((element) => element.fontPx === 14),
    contrastThreshold: contrastEvidence.every((entry) => entry.ratio >= 4.5),
    onePrimaryFocalPoint: primary.length === 1 && primary[0]!.bbox.width * primary[0]!.bbox.height === maxArea,
    hierarchy: idsMatchSchema && textElements.some((element) => element.fontPx === 36) && textElements.some((element) => element.fontPx === 18),
    sanitizedSvg: sanitized && parsed.valid && idsMatchSchema,
  };
  return { checks, evidence: { safeMargin48px: { idsMatchSchema, withinCanvas, canvas: CANVAS, parse: parsed.reason }, cardGap20px: layoutGaps, noOverlapOrClipping: { intersections, textLayoutIntersections, textIntersections, withinCanvas }, bodyText18px: textElements.filter((element) => element.fontPx === 18).map((element) => element.id), footnote14px: textElements.filter((element) => element.fontPx === 14).map((element) => element.id), contrastThreshold: contrastEvidence, onePrimaryFocalPoint: primary.map((element) => element.id), hierarchy: textElements.map((element) => ({ id: element.id, fontPx: element.fontPx })), sanitizedSvg: { sanitized, parsed: parsed.valid, idsMatchSchema, forbiddenUrlBearingAttributes: true } } };
}

export function renderQualitySvg(slide: { type: string; title: string; bullets?: string[]; metrics?: Array<{ value: string }> }, index: number): QualitySvgResult {
  const family = slide.type === 'comparison' ? 'comparison' : ['process', 'timeline', 'roadmap'].includes(slide.type) ? 'path' : ['matrix', 'case-study'].includes(slide.type) ? 'ecosystem' : ['chart', 'big-number'].includes(slide.type) ? 'data' : 'focus';
  const schema: QualityElement[] = [];
  const title = slide.title;
  const bullets = slide.bullets ?? [];
  const base = `${rect(schema, 'bg', box(48, 48, 1184, 624), '#F8FAFC', 'decorative')}${rect(schema, 'accent', box(48, 48, 1184, 8), '#9A3412', 'decorative')}${text(schema, 'title', 64, 98, title, 36, '#172033', '#F8FAFC')}${text(schema, 'label', 64, 132, `${family.toUpperCase()} / ${String(index + 1).padStart(2, '0')}`, 14, '#475569', '#F8FAFC')}${text(schema, 'footnote', 64, 660, 'Q1 deterministic layout evidence', 14, '#475569', '#F8FAFC')}`;
  let body = '';
  if (family === 'comparison') body = [0, 1, 2].map((i) => { const x = 64 + i * 390; const fill = i === 2 ? '#172033' : i === 1 ? '#9A3412' : '#FFF7ED'; return `${rect(schema, `card-${i}`, box(x, 190, 350, 330), fill, 'layout', i === 2)}${text(schema, `body-${i}`, x + 28, 350, bullets[i] || `Decision ${i + 1}`, 18, i === 0 ? '#172033' : '#FFFFFF', fill, 'text', 294)}`; }).join('');
  else if (family === 'path') { schema.push({ id: 'path-line', tag: 'path', role: 'decorative', bbox: box(150, 367, 980, 6), fill: '#9A3412' }); body = `<path data-q1-id="path-line" data-q1-role="decorative" d="M150 370H1130" stroke="#9A3412" stroke-width="6"/>${[0, 1, 2, 3, 4].map((i) => { const cx = 150 + i * 245; const cy = i % 2 ? 430 : 310; const fill = i % 2 ? '#172033' : '#9A3412'; return `${circle(schema, `node-${i}`, cx, cy, 64, fill, i === 2)}${text(schema, `body-${i}`, cx - 44, cy + 6, bullets[i] || `Step ${i + 1}`, 18, '#FFFFFF', fill, 'text', 88)}`; }).join('')}`; }
  else if (family === 'ecosystem') { const lines = [[640,370,220,250],[640,370,1060,250],[640,370,280,520],[640,370,1000,520]]; lines.forEach((line, i) => schema.push({ id: `line-${i}`, tag: 'path', role: 'decorative', bbox: box(Math.min(line[0], line[2]), Math.min(line[1], line[3]), Math.abs(line[2]-line[0]), Math.abs(line[3]-line[1])), fill: '#CBD5E1' })); body = `${lines.map((line, i) => `<path data-q1-id="line-${i}" data-q1-role="decorative" d="M${line[0]} ${line[1]}L${line[2]} ${line[3]}" stroke="#CBD5E1" stroke-width="3"/>`).join('')}${rect(schema, 'hub', box(490, 300, 300, 140), '#172033', 'layout', true)}${text(schema, 'hub-text', 520, 380, title, 18, '#FFFFFF', '#172033', 'text', 240)}${[0,1,2,3].map((i) => { const x = i < 2 ? 100 + i * 840 : 160 + (i - 2) * 780; const y = i < 2 ? 190 : 480; return `${rect(schema, `node-${i}`, box(x, y, 240, 80), '#FFF7ED')}${text(schema, `body-${i}`, x + 20, y + 48, bullets[i] || `Node ${i + 1}`, 18, '#172033', '#FFF7ED', 'text', 200)}`; }).join('')}`; }
  else if (family === 'data') body = `${rect(schema, 'metric', box(64, 190, 350, 360), '#172033', 'layout', true)}${text(schema, 'metric-text', 100, 390, slide.metrics?.[0]?.value || '10x', 36, '#FFFFFF', '#172033', 'text', 278)}${[0,1,2,3,4].map((i) => rect(schema, `bar-${i}`, box(500+i*125, 500-i*50, 72, 80+i*50), '#9A3412')).join('')}${text(schema, 'body-data', 500, 620, bullets[0] || 'Signal trend', 18, '#172033', '#F8FAFC', 'text', 700)}`;
  else body = `${rect(schema, 'hero', box(64, 190, 720, 360), '#172033', 'layout', true)}${text(schema, 'hero-text', 100, 370, bullets[0] || title, 18, '#FFFFFF', '#172033', 'text', 648)}${rect(schema, 'side-1', box(830, 190, 386, 160), '#FFF7ED')}${rect(schema, 'side-2', box(830, 390, 386, 160), '#9A3412')}${text(schema, 'body-side-1', 860, 280, bullets[1] || 'Evidence', 18, '#172033', '#FFF7ED', 'text', 326)}${text(schema, 'body-side-2', 860, 480, bullets[2] || 'Decision', 18, '#FFFFFF', '#9A3412', 'text', 326)}`;
  const svg = sanitizeSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" role="img">${base}${body}</svg>`);
  const { checks, evidence } = probeQualitySvg(svg, schema);
  return { svg, schema, checks, evidence };
}

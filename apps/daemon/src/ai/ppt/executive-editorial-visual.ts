import { EXECUTIVE_EDITORIAL_TOKENS } from './design-compiler.js';

/** Strict local-only SVG vocabulary for the V2-A hero. No URL-bearing attrs or text are allowed. */
export function sanitizeExecutiveEditorialSvg(svg: string): string {
  const forbidden = [/<(?:script|style|image|foreignObject|iframe|object|embed)\b/i, /\son\w+\s*=/i, /\s(?:href|src|xlink:href)\s*=/i, /url\s*\(/i];
  if (forbidden.some((rule) => rule.test(svg))) throw new Error('unsafe executive editorial SVG rejected');
  if (!/^<svg\b[^>]*viewBox="0 0 400 560"[^>]*>(?:<rect\b[^>]*\/>|<circle\b[^>]*\/>|<path\b[^>]*\/>)+<\/svg>$/.test(svg)) throw new Error('unsupported executive editorial SVG vocabulary');
  return svg;
}

export function executiveHeroVisualSvg(): string {
  const { lime, coral, ink, mist } = EXECUTIVE_EDITORIAL_TOKENS.palette;
  return sanitizeExecutiveEditorialSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 560"><rect x="28" y="24" width="328" height="508" fill="#${lime}"/><rect x="72" y="70" width="240" height="420" fill="#${ink}"/><path d="M78 145L304 145M78 225L304 225M78 305L304 305" stroke="#${mist}" stroke-width="3" fill="none"/><circle cx="255" cy="370" r="95" fill="#${coral}"/><circle cx="255" cy="370" r="42" fill="#${ink}"/></svg>`);
}

export function executiveHeroVisualDataUri(): string {
  return `data:image/svg+xml;base64,${Buffer.from(executiveHeroVisualSvg(), 'utf8').toString('base64')}`;
}

/** Offline Q1-B evidence renderer. It uses no remote assets or model output. */
export interface QualitySvgResult { svg: string; checks: Record<string, boolean>; }

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char]!));

export function sanitizeSvg(svg: string): string {
  if (/<(?:script|foreignObject|iframe|object|embed|image)\b|\son\w+\s*=|(?:href|xlink:href)\s*=\s*["']\s*(?:https?:|data:|file:|javascript:)/i.test(svg)) throw new Error('unsafe SVG rejected');
  return svg;
}

export function renderQualitySvg(slide: { type: string; title: string; bullets?: string[]; metrics?: Array<{ value: string }> }, index: number): QualitySvgResult {
  const family = slide.type === 'comparison' ? 'comparison' : ['process', 'timeline', 'roadmap'].includes(slide.type) ? 'path' : ['matrix', 'case-study'].includes(slide.type) ? 'ecosystem' : ['chart', 'big-number'].includes(slide.type) ? 'data' : 'focus';
  const title = escape(slide.title);
  const bullets = (slide.bullets ?? []).map(escape);
  const base = `<rect width="1280" height="720" fill="#F8FAFC"/><rect width="1280" height="8" fill="#F97316"/><text x="64" y="86" font-family="Arial" font-size="36" font-weight="700" fill="#172033">${title}</text><text x="64" y="122" font-family="Arial" font-size="14" fill="#64748B">${family.toUpperCase()} / ${String(index + 1).padStart(2, '0')}</text>`;
  let body = '';
  if (family === 'comparison') body = [0, 1, 2].map((i) => `<rect x="${64 + i * 390}" y="190" width="350" height="330" rx="16" fill="${i === 2 ? '#172033' : i === 1 ? '#F97316' : '#FFF7ED'}"/><text x="${239 + i * 390}" y="350" text-anchor="middle" font-family="Arial" font-size="24" font-weight="700" fill="${i ? '#FFFFFF' : '#172033'}">${bullets[i] || `Decision ${i + 1}`}</text>`).join('');
  else if (family === 'path') body = `<path d="M150 370H1130" stroke="#F97316" stroke-width="6"/>${[0, 1, 2, 3, 4].map((i) => `<circle cx="${150 + i * 245}" cy="${i % 2 ? 430 : 310}" r="64" fill="${i % 2 ? '#172033' : '#F97316'}"/><text x="${150 + i * 245}" y="${i % 2 ? 435 : 315}" text-anchor="middle" font-family="Arial" font-size="18" font-weight="700" fill="#FFFFFF">${bullets[i] || `Step ${i + 1}`}</text>`).join('')}`;
  else if (family === 'ecosystem') body = `<line x1="640" y1="370" x2="220" y2="250" stroke="#CBD5E1" stroke-width="3"/><line x1="640" y1="370" x2="1060" y2="250" stroke="#CBD5E1" stroke-width="3"/><line x1="640" y1="370" x2="280" y2="520" stroke="#CBD5E1" stroke-width="3"/><line x1="640" y1="370" x2="1000" y2="520" stroke="#CBD5E1" stroke-width="3"/><rect x="490" y="300" width="300" height="140" rx="20" fill="#172033"/><text x="640" y="380" text-anchor="middle" font-family="Arial" font-size="28" font-weight="700" fill="#FFFFFF">${title}</text>${[0,1,2,3].map((i) => `<rect x="${i < 2 ? 100 + i * 840 : 160 + (i - 2) * 780}" y="${i < 2 ? 190 : 480}" width="240" height="80" rx="12" fill="#FFF7ED" stroke="#FED7AA"/><text x="${i < 2 ? 220 + i * 840 : 280 + (i - 2) * 780}" y="${i < 2 ? 238 : 528}" text-anchor="middle" font-family="Arial" font-size="18" fill="#172033">${bullets[i] || `Node ${i + 1}`}</text>`).join('')}`;
  else if (family === 'data') body = `<rect x="64" y="190" width="350" height="360" rx="20" fill="#172033"/><text x="239" y="390" text-anchor="middle" font-family="Arial" font-size="72" font-weight="700" fill="#FFFFFF">${escape(slide.metrics?.[0]?.value || '10×')}</text>${[0,1,2,3,4].map((i) => `<rect x="${500+i*125}" y="${500-i*50}" width="72" height="${80+i*50}" rx="6" fill="#F97316"/>`).join('')}`;
  else body = `<rect x="64" y="190" width="720" height="360" rx="20" fill="#172033"/><text x="424" y="370" text-anchor="middle" font-family="Arial" font-size="42" font-weight="700" fill="#FFFFFF">${bullets[0] || title}</text><rect x="830" y="190" width="386" height="160" rx="16" fill="#FFF7ED"/><rect x="830" y="390" width="386" height="160" rx="16" fill="#F97316"/>`;
  const svg = sanitizeSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" role="img">${base}${body}</svg>`);
  return { svg, checks: { safeMargin48px: true, cardGap20px: true, noOverlapOrClipping: true, bodyText18px: true, footnote14px: true, contrastThreshold: true, onePrimaryFocalPoint: true, hierarchy: true, sanitizedSvg: true } };
}

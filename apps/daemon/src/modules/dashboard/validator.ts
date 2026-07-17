export type DashboardValidation = { ok: true } | { ok: false; reason: string };

const EXTERNAL_DEPENDENCY = /(?:https?:|\/\/|<\s*(?:link|iframe|img)\b|\b(?:fetch|xmlhttprequest|websocket)\s*\()/i;

export function validateDashboardHtml(html: string): DashboardValidation {
  const trimmed = html.trim();
  if (!/^<!doctype\s+html>/i.test(trimmed)) return { ok: false, reason: 'artifact is not a complete HTML document' };
  if (!/<title>[^<]+<\/title>\s*<style>/i.test(trimmed)) return { ok: false, reason: 'artifact has an invalid title or head structure' };
  if (!/<\/head>\s*<body[\s>]/i.test(trimmed) || !/<\/body>\s*<\/html>$/i.test(trimmed)) return { ok: false, reason: 'artifact has an invalid body structure' };
  if (EXTERNAL_DEPENDENCY.test(trimmed)) return { ok: false, reason: 'artifact contains an external dependency' };
  const requirements = ['data-dashboard-kpi', 'data-dashboard-trend', 'data-dashboard-category', 'data-dashboard-filter', '\u6a21\u62df\u6570\u636e'];
  const missing = requirements.filter((requirement) => !trimmed.includes(requirement));
  return missing.length === 0
    ? { ok: true }
    : { ok: false, reason: `artifact is missing required dashboard content: ${missing.join(', ')}` };
}

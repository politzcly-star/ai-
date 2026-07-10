import { normalizeHex } from './normalize.js';
import { isTheme } from './schema.js';
import { cleanText } from './text-utils.js';
import { chooseTheme } from './theme-title.js';
import type { DeckScenario, PptLanguage, SlideSpec } from './types.js';

export interface NormalizeThemeRequirements {
  scenario: DeckScenario;
  theme: SlideSpec['theme'];
  policy: {
    pptLanguage: PptLanguage;
  };
}

export function normalizeTheme(theme: unknown, requirements: NormalizeThemeRequirements): SlideSpec['theme'] {
  const base = requirements.theme;
  const raw = theme && typeof theme === 'object' ? theme as Record<string, unknown> : {};
  const id = typeof raw.id === 'string' && isTheme(raw.id) ? raw.id : base.id;
  const chosen = chooseTheme(id, requirements.scenario, requirements.policy.pptLanguage);
  return {
    ...chosen,
    style: cleanText(String(raw.style || chosen.style), chosen.style, 40),
    primaryColor: normalizeHex(raw.primaryColor, chosen.primaryColor),
    accentColor: normalizeHex(raw.accentColor, chosen.accentColor),
    backgroundColor: normalizeHex(raw.backgroundColor, chosen.backgroundColor),
    textColor: normalizeHex(raw.textColor, chosen.textColor),
    fontFamily: cleanText(String(raw.fontFamily || chosen.fontFamily), chosen.fontFamily, 32),
  };
}

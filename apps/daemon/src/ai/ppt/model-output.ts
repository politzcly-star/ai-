import type { DeckScenario, PptLanguage, SlideSpec } from './types.js';

export interface SlideSpecPromptAnchorRequirements {
  prompt: string;
  scenario: DeckScenario;
}

export function slideSpecMatchesPromptAnchors(
  spec: SlideSpec,
  requirements: SlideSpecPromptAnchorRequirements,
): boolean {
  const prompt = requirements.prompt;
  const text = slideSpecSearchText(spec);
  const promptMentionsEducation = /K\s*12|\u6559\u80b2|\u6559\u5b66|\u5b66\u6821|\u8bfe\u5802|\u8bfe\u7a0b|\u8bfe\u4ef6|\u57f9\u8bad|education|school|classroom|course|training/i.test(prompt);
  const specMentionsEducation = /K\s*12|\u6559\u80b2|\u6559\u5b66|\u5b66\u6821|\u8bfe\u5802|\u8bfe\u7a0b|\u8bfe\u4ef6|\u57f9\u8bad|education|school|classroom|course|training/i.test(text);
  if (!promptMentionsEducation && specMentionsEducation) return false;
  if (requirements.scenario === 'pitch' && !/\u878d\u8d44|\u8def\u6f14|\u6295\u8d44|\u6295\u8d44\u4eba|\u8d44\u91d1|funding|fundraising|investor|pitch|capital/i.test(text)) {
    return false;
  }
  return true;
}

export function slideSpecSearchText(spec: SlideSpec): string {
  return [
    spec.title,
    spec.templatePack.name,
    spec.templatePack.rhythm,
    spec.templatePack.proofPattern,
    ...spec.slides.flatMap((slide) => [
      slide.title,
      slide.subtitle ?? '',
      slide.speakerNotes ?? '',
      slide.visualIntent ?? '',
      slide.contentStrategy?.role ?? '',
      slide.contentStrategy?.decisionQuestion ?? '',
      slide.contentStrategy?.message ?? '',
      slide.contentStrategy?.evidence ?? '',
      slide.contentStrategy?.takeaway ?? '',
      ...(slide.evidenceUnits ?? []).flatMap((unit) => [unit.id, unit.claim, unit.evidence, unit.action]),
      ...(slide.bullets ?? []),
      ...(slide.metrics ?? []).flatMap((metric) => [metric.label, metric.value, metric.note ?? '']),
      slide.chart?.title ?? '',
      ...(slide.chart?.labels ?? []),
    ]),
  ].join(' ');
}

export function slideSpecMatchesLanguage(spec: SlideSpec, language: PptLanguage): boolean {
  const text = slideSpecSearchText(spec);
  const zhChars = (text.match(/[\u3400-\u9fff]/g) ?? []).length;
  const latinWords = (text.match(/[A-Za-z]{2,}/g) ?? []).length;
  if (language === 'zh-CN') return zhChars >= 24 && zhChars >= Math.max(8, latinWords);
  return latinWords >= 24;
}

export function parseJsonObject(text: string): Record<string, any> {
  const trimmed = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('Model returned malformed JSON');
  }
}

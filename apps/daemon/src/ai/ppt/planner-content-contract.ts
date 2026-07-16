import type { SlideSpec } from './types.js';

export const PPT_PLANNER_CONTENT_CONTRACT_VERSION = 'ppt-content-m7@1' as const;

export const FORBIDDEN_AUDIENCE_RESIDUE = [
  '方案一', '方案二', '维度一', '维度二', '维度三', '连续证据', '明确行动', '取舍',
  'Option A', 'Option B', 'Dimension 1', 'Dimension 2', 'Dimension 3', 'Continuous evidence', 'Clear action', 'Trade-off',
] as const;

const GENERIC_AUDIENCE_RESIDUE = /^(?:方案[一二]|维度[一二三]|连续证据|明确行动|取舍|option\s*[ab]|(?:area|dimension)\s*[123]|continuous\s+evidence|clear\s+action|trade[ -]?off)(?:[：:]?(?:依据|说明|内容|结果|行动|proof|detail|result|action))?$/i;

function normalized(value: string): string {
  return value.replace(/[\s。；，、.!;,]+/g, ' ').trim();
}

export function isGenericAudienceResidue(value: string): boolean {
  return GENERIC_AUDIENCE_RESIDUE.test(normalized(value));
}

function audienceEntries(spec: Partial<SlideSpec>): Array<{ context: string; value: unknown }> {
  const entries: Array<{ context: string; value: unknown }> = [{ context: 'deck title', value: spec.title }];
  if (!Array.isArray(spec.slides)) return entries;
  spec.slides.forEach((slide, index) => {
    if (!slide || typeof slide !== 'object') return;
    const page = index + 1;
    entries.push(
      { context: `slide ${page} title`, value: slide.title },
      { context: `slide ${page} subtitle`, value: slide.subtitle },
      { context: `slide ${page} speaker notes`, value: slide.speakerNotes },
      { context: `slide ${page} visual intent`, value: slide.visualIntent },
    );
    slide.bullets?.forEach((value, unit) => entries.push({ context: `slide ${page} bullet ${unit + 1}`, value }));
    if (slide.chart) {
      entries.push({ context: `slide ${page} chart title`, value: slide.chart.title });
      slide.chart.labels.forEach((value, unit) => entries.push({ context: `slide ${page} chart label ${unit + 1}`, value }));
    }
    slide.metrics?.forEach((metric, unit) => entries.push(
      { context: `slide ${page} metric ${unit + 1} label`, value: metric.label },
      { context: `slide ${page} metric ${unit + 1} value`, value: metric.value },
      { context: `slide ${page} metric ${unit + 1} note`, value: metric.note },
    ));
    if (slide.contentStrategy) entries.push(
      { context: `slide ${page} role`, value: slide.contentStrategy.role },
      { context: `slide ${page} decision question`, value: slide.contentStrategy.decisionQuestion },
      { context: `slide ${page} message`, value: slide.contentStrategy.message },
      { context: `slide ${page} evidence`, value: slide.contentStrategy.evidence },
      { context: `slide ${page} takeaway`, value: slide.contentStrategy.takeaway },
    );
    slide.evidenceUnits?.forEach((unit, unitIndex) => entries.push(
      { context: `slide ${page} evidence unit ${unitIndex + 1} claim`, value: unit.claim },
      { context: `slide ${page} evidence unit ${unitIndex + 1} evidence`, value: unit.evidence },
      { context: `slide ${page} evidence unit ${unitIndex + 1} action`, value: unit.action },
    ));
  });
  return entries;
}

export function assertPlannerAudienceContent(spec: Partial<SlideSpec>): void {
  for (const entry of audienceEntries(spec)) {
    if (typeof entry.value === 'string' && isGenericAudienceResidue(entry.value)) {
      throw new Error(`Planner ${entry.context} contains forbidden generic audience residue: "${entry.value.trim()}".`);
    }
  }
}

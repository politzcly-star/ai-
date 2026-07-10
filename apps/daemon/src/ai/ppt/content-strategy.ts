import { cleanText } from './text-utils.js';
import type { DeckScenario, SlideContentStrategy, SlideSpec, SlideSpecSlide, SlideType, TemplatePackSpec } from './types.js';

export interface ContentStrategyRequirements {
  templatePack: Pick<TemplatePackSpec, 'proofPattern'>;
}

export function repairContentStrategy(
  strategy: SlideContentStrategy | undefined,
  slide: SlideSpecSlide,
  index: number,
  spec: Pick<SlideSpec, 'language' | 'scenario' | 'slides'>,
  requirements: ContentStrategyRequirements,
): SlideContentStrategy {
  const derived = deriveContentStrategy(slide, index, spec, requirements);
  return {
    role: cleanText(strategy?.role || derived.role, derived.role, 48),
    decisionQuestion: cleanText(strategy?.decisionQuestion || derived.decisionQuestion, derived.decisionQuestion, 96),
    message: cleanText(strategy?.message || derived.message, derived.message, 110),
    evidence: cleanText(strategy?.evidence || derived.evidence, derived.evidence, 130),
    takeaway: cleanText(strategy?.takeaway || derived.takeaway, derived.takeaway, 110),
  };
}

export function deriveContentStrategy(
  slide: SlideSpecSlide,
  index: number,
  spec: Pick<SlideSpec, 'language' | 'scenario' | 'slides'>,
  requirements: ContentStrategyRequirements,
): SlideContentStrategy {
  const zh = spec.language === 'zh-CN';
  const role = slideRole(slide.type, index, spec.slides.length, spec.scenario, zh);
  const decisionQuestion = decisionQuestionFor(spec.scenario, slide.type, zh);
  const firstEvidence = slide.metrics?.[0]
    ? `${slide.metrics[0].label}: ${slide.metrics[0].value}`
    : slide.chart
      ? `${slide.chart.title}: ${slide.chart.labels.slice(0, 3).join(' / ')}`
      : (slide.bullets ?? [])[0] || slide.subtitle || requirements.templatePack.proofPattern;
  const message = slide.title;
  const takeaway = (slide.bullets ?? [])[1] || slide.subtitle || slide.title;
  return {
    role,
    decisionQuestion,
    message,
    evidence: firstEvidence,
    takeaway,
  };
}

export function slideRole(type: SlideType, index: number, total: number, scenario: DeckScenario, zh: boolean): string {
  if (type === 'cover') return zh ? '\u5f00\u573a\u4e3b\u5f20' : 'story opener';
  if (type === 'agenda') return zh ? '\u5224\u65ad\u5730\u56fe' : 'decision map';
  if (type === 'closing' || index === total - 1) return zh ? '\u884c\u52a8\u6536\u53e3' : 'commitment close';
  const map: Record<SlideType, string> = {
    cover: zh ? '\u5f00\u573a\u4e3b\u5f20' : 'story opener',
    agenda: zh ? '\u5224\u65ad\u5730\u56fe' : 'decision map',
    section: zh ? '\u7ae0\u8282\u95ee\u9898' : 'chapter question',
    content: zh ? '\u6838\u5fc3\u8bba\u70b9' : 'core argument',
    'big-number': zh ? '\u6570\u5b57\u8bc1\u636e' : 'metric proof',
    chart: zh ? '\u8d8b\u52bf\u8bc1\u636e' : 'trend proof',
    comparison: zh ? '\u9009\u62e9\u6846\u67b6' : 'choice frame',
    timeline: zh ? '\u6267\u884c\u8282\u594f' : 'execution rhythm',
    matrix: zh ? '\u80fd\u529b\u5730\u56fe' : 'capability map',
    process: zh ? '\u8fd0\u8425\u6a21\u578b' : 'operating model',
    'case-study': zh ? '\u6848\u4f8b\u8bc1\u660e' : 'use-case proof',
    roadmap: zh ? '\u91cc\u7a0b\u7891\u8ba1\u5212' : 'milestone plan',
    quote: zh ? '\u8bb0\u5fc6\u951a\u70b9' : 'memorable anchor',
    closing: zh ? '\u884c\u52a8\u6536\u53e3' : 'commitment close',
  };
  return `${map[type]}:${scenario}`;
}

export function decisionQuestionFor(scenario: DeckScenario, type: SlideType, zh: boolean): string {
  const en: Record<DeckScenario, string> = {
    pitch: 'Why should investors believe this can become a scalable business?',
    annual: 'What result, lesson, or action should management align on?',
    launch: 'Why will users care now, and how should go-to-market move?',
    training: 'What should learners understand, practice, and apply next?',
    franchise: 'Why should a partner trust the model, support, and return path?',
    product: 'Which user problem does this capability solve, and how can it land?',
    finance: 'What financial result, risk, or budget action should management decide?',
    healthcare: 'How does this solution stay trusted, compliant, and feasible for departments?',
    government: 'How does this program satisfy policy goals and produce measurable public value?',
    event: 'How does this event design convert audience attention into business outcomes?',
    brand: 'What positioning and visual decision should make the brand easier to remember?',
  };
  const zhFallback: Record<DeckScenario, string> = {
    pitch: '\u8fd9\u4e00\u9875\u8981\u5e2e\u52a9\u6295\u8d44\u4eba\u76f8\u4fe1\u4ec0\u4e48\uff1f',
    annual: '\u8fd9\u4e00\u9875\u8981\u8ba9\u7ba1\u7406\u5c42\u5bf9\u9f50\u54ea\u9879\u884c\u52a8\uff1f',
    launch: '\u8fd9\u4e00\u9875\u8981\u5f3a\u5316\u54ea\u4e2a\u53d1\u5e03\u51b3\u7b56\uff1f',
    training: '\u8fd9\u4e00\u9875\u8981\u6539\u53d8\u5b66\u5458\u7684\u54ea\u4e2a\u884c\u4e3a\uff1f',
    franchise: '\u8fd9\u4e00\u9875\u8981\u6d88\u9664\u4f19\u4f34\u7684\u54ea\u4e2a\u987e\u8651\uff1f',
    product: '\u8fd9\u4e00\u9875\u8981\u56de\u7b54\u54ea\u4e2a\u4ea7\u54c1\u91c7\u7528\u95ee\u9898\uff1f',
    finance: '\u8fd9\u4e00\u9875\u8981\u8ba9\u7ba1\u7406\u5c42\u505a\u51fa\u54ea\u4e2a\u8d22\u52a1\u5224\u65ad\uff1f',
    healthcare: '\u8fd9\u4e00\u9875\u8981\u8bc1\u660e\u65b9\u6848\u5728\u54ea\u4e2a\u5408\u89c4\u6216\u79d1\u5ba4\u6d41\u7a0b\u4e0a\u53ef\u4fe1\uff1f',
    government: '\u8fd9\u4e00\u9875\u8981\u652f\u6491\u54ea\u4e2a\u653f\u7b56\u76ee\u6807\u6216\u5efa\u8bbe\u51b3\u7b56\uff1f',
    event: '\u8fd9\u4e00\u9875\u8981\u63a8\u52a8\u54ea\u4e2a\u6d3b\u52a8\u6267\u884c\u6216\u8f6c\u5316\u51b3\u7b56\uff1f',
    brand: '\u8fd9\u4e00\u9875\u8981\u5e2e\u52a9\u56e2\u961f\u786e\u8ba4\u54ea\u4e2a\u54c1\u724c\u8868\u8fbe\u9009\u62e9\uff1f',
  };
  if (type === 'cover') return zh ? '\u6574\u4efd PPT \u7684\u6838\u5fc3\u4e3b\u5f20\u662f\u4ec0\u4e48\uff1f' : 'What is the deck thesis?';
  if (type === 'agenda') return zh ? '\u8fd9\u6761\u53d9\u4e8b\u94fe\u5982\u4f55\u88ab\u8bc1\u660e\uff1f' : 'How will the story be proven?';
  if (type === 'closing') return zh ? '\u4e0b\u4e00\u6b65\u8981\u5f62\u6210\u4ec0\u4e48\u627f\u8bfa\uff1f' : 'What commitment comes next?';
  return zh ? zhFallback[scenario] : en[scenario];
}

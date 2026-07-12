import type { DeckScenario, DeckThemeId, PptLanguage, SlideSpec } from './types.js';
import { titleCase } from './text-utils.js';
import { visualSystemFor } from './visual-system.js';

const TAOLONG_ORANGE = 'F97316';
const DARK_INK = '172033';

export function chooseTheme(prompt: string, scenario: DeckScenario, language: PptLanguage): SlideSpec['theme'] {
  const themeId: DeckThemeId = /深色|黑|dark|investor/i.test(prompt)
    ? 'investor-dark'
    : /\u6559\u80b2|\u57f9\u8bad|\u8bfe\u4ef6|education|training|course/i.test(prompt) || scenario === 'training'
      ? 'education-fresh'
      : /发布会|launch|炫酷|show/i.test(prompt) || scenario === 'launch'
        ? 'launch-show'
        : /政企|稳重|政府|政务|医疗|医院|enterprise|government|healthcare/i.test(prompt) || scenario === 'government' || scenario === 'healthcare'
          ? 'enterprise-stable'
          : /极简|minimal|白/i.test(prompt)
            ? 'minimal-orange'
            : 'tech-orange-dark';
  const fontFamily = language === 'zh-CN' ? 'Microsoft YaHei' : 'Aptos';
  const map: Record<DeckThemeId, Omit<SlideSpec['theme'], 'fontFamily'>> = {
    'tech-orange-dark': { id: 'tech-orange-dark', style: language === 'zh-CN' ? '科技橙黑' : 'tech orange dark', primaryColor: TAOLONG_ORANGE, accentColor: 'FDBA74', backgroundColor: 'FFF7ED', textColor: DARK_INK },
    'minimal-orange': { id: 'minimal-orange', style: language === 'zh-CN' ? '极简白橙' : 'minimal orange', primaryColor: 'EA580C', accentColor: 'FFEDD5', backgroundColor: 'FFFFFF', textColor: '111827' },
    'investor-dark': { id: 'investor-dark', style: language === 'zh-CN' ? '投资人深色' : 'investor dark', primaryColor: 'F97316', accentColor: 'FED7AA', backgroundColor: 'F8FAFC', textColor: '111827' },
    'education-fresh': { id: 'education-fresh', style: language === 'zh-CN' ? '教育清爽' : 'education fresh', primaryColor: '0F766E', accentColor: '99F6E4', backgroundColor: 'F0FDFA', textColor: '134E4A' },
    'enterprise-stable': { id: 'enterprise-stable', style: language === 'zh-CN' ? '政企稳重' : 'enterprise stable', primaryColor: '2563EB', accentColor: 'BFDBFE', backgroundColor: 'EFF6FF', textColor: '172554' },
    'launch-show': { id: 'launch-show', style: language === 'zh-CN' ? '发布会视觉风' : 'launch show', primaryColor: 'E11D48', accentColor: 'FDA4AF', backgroundColor: 'FFF1F2', textColor: '1F2937' },
  };
  const visual = visualSystemFor(scenario, language);
  return {
    ...map[themeId],
    style: language === 'zh-CN' ? visual.styleZh : visual.styleEn,
    primaryColor: visual.primary,
    accentColor: visual.accent,
    backgroundColor: visual.background,
    textColor: visual.text,
    fontFamily,
  };
}

export function cleanDeckTitlePhrase(value: string, language: PptLanguage): string {
  const hardStop = value.split(/(?:\u8981\u6c42|\u98ce\u683c|\u53d7\u4f17|\u76ee\u6807|\u5efa\u8bae\u7ed3\u6784|\u4e0d\u8981|\u8bf7\u751f\u6210|please include|requirements?|audience|goal|style)[:\uff1a]?/i)[0] ?? value;
  return hardStop
    .replace(/(?:\u5e2e\u6211|\u8bf7|please|create|make|generate|\u505a\u4e00\u4e2a|\u5236\u4f5c\u4e00\u4e2a|\u751f\u6210\u4e00\u4e2a|\u751f\u6210\u4e00\u4efd|\u4e00\u4efd|\u4e00\u5957|\u4e00\u4e2a)/gi, '')
    .replace(/\d{1,2}\s*(?:\u9875|\u5f35|\u5f20|slides?|p(?:ages?)?)/gi, '')
    .replace(/(?:pptx?|powerpoint|slide deck|slides|presentation|deck|\u6f14\u793a\u6587\u7a3f|\u5e7b\u706f\u7247)/gi, '')
    .replace(/(?:\u5185\u5bb9\u7528\u82f1\u6587|\u7528\u82f1\u6587|\u7528\u4e2d\u6587|\u4e2d\u6587|\u82f1\u6587)/gi, '')
    .replace(/(?:\u79d1\u6280\u611f|\u6a59\u8272\u54c1\u724c\u98ce\u683c|\u54c1\u724c\u98ce\u683c|\u4e13\u4e1a|\u9ad8\u7aef|\u514b\u5236|\u5546\u4e1a\u8d28\u611f|\u6295\u8d44\u4eba\u8def\u6f14\u98ce|tech style|orange brand color)/gi, '')
    .replace(/^[\u7684\s:\uff1a,\uff0c\u3002.!\uff01]+|[\s:\uff1a,\uff0c\u3002.!\uff01]+$/g, '')
    .replace(/[,\uff0c\u3002.!\uff01]/g, ' ')
    .replace(/\s+/g, language === 'zh-CN' ? '' : ' ')
    .trim();
}

export function conciseScenarioTitle(cleaned: string, language: PptLanguage, projectName: string | null | undefined, scenario: DeckScenario): string | null {
  if (language !== 'zh-CN') return null;
  const normalized = cleaned.replace(/^\u4e3a/, '').replace(/\s+/g, '').trim();
  const project = projectName && !/^\u539f\u578b/.test(projectName) ? projectName.replace(/\s+/g, '') : '\u6dd8\u9f99AI';
  if (scenario === 'pitch' && /(?:\u878d\u8d44|\u8def\u6f14)/.test(normalized)) {
    const match = normalized.match(/^(.{2,24}?)(?:\u5e73\u53f0)?(?:\u878d\u8d44\u8def\u6f14|\u8def\u6f14|\u878d\u8d44)/);
    const prefix = (match?.[1] || project).replace(/^\u4e3a/, '').slice(0, 18);
    const platform = normalized.includes('\u5e73\u53f0') && !prefix.includes('\u5e73\u53f0') ? '\u5e73\u53f0' : '';
    return `${prefix}${platform}\u878d\u8d44\u8def\u6f14`;
  }
  if (scenario === 'annual' && /(?:\u5e74\u5ea6|\u7ecf\u8425|\u603b\u7ed3|\u590d\u76d8)/.test(normalized)) {
    return normalized.includes('\u4e0b\u534a\u5e74') ? '\u7ecf\u8425\u603b\u7ed3\u4e0e\u589e\u957f\u8ba1\u5212' : `${project}\u5e74\u5ea6\u7ecf\u8425\u603b\u7ed3`;
  }
  if (scenario === 'launch' && /(?:\u53d1\u5e03|\u65b0\u54c1)/.test(normalized)) return `${project}\u4ea7\u54c1\u53d1\u5e03\u4f1a`;
  if (scenario === 'training' && /(?:\u57f9\u8bad|\u8bfe\u4ef6)/.test(normalized)) return `${project}\u57f9\u8bad\u8bfe\u4ef6`;
  if (scenario === 'franchise' && /(?:\u62db\u5546|\u52a0\u76df)/.test(normalized)) return `${project}\u62db\u5546\u52a0\u76df\u4ecb\u7ecd`;
  if (scenario === 'finance' && /(?:\u8d22\u52a1|\u7ecf\u8425\u5206\u6790|Q[1-4])/.test(normalized)) return `${project}\u8d22\u52a1\u7ecf\u8425\u5206\u6790`;
  if (scenario === 'healthcare' && /(?:\u533b\u9662|\u79d1\u5ba4|\u533b\u7597)/.test(normalized)) return `${project}\u533b\u7597\u884c\u4e1a\u89e3\u51b3\u65b9\u6848`;
  if (scenario === 'government' && /(?:\u653f\u5e9c|\u653f\u52a1|\u56ed\u533a|\u4ea7\u4e1a|\u57ce\u5e02)/.test(normalized)) return `${project}\u653f\u5e9c\u6570\u5b57\u5316\u5efa\u8bbe\u65b9\u6848`;
  if (scenario === 'event' && /(?:\u6d3b\u52a8|\u4f53\u9a8c\u65e5|\u53d1\u5e03\u4f1a)/.test(normalized)) return `${project}\u6d3b\u52a8\u7b56\u5212\u65b9\u6848`;
  if (scenario === 'brand' && /(?:\u54c1\u724c|\u5b9a\u4f4d|\u89c6\u89c9)/.test(normalized)) return `${project}\u54c1\u724c\u5347\u7ea7\u65b9\u6848`;
  return null;
}

export function deriveTitle(prompt: string, language: PptLanguage, projectName: string | null | undefined, scenario: DeckScenario): string {
  const bracketTitle = prompt.match(/\u300a([^\u300b]{4,80})\u300b|["\u201c]([^"\u201d]{4,80})["\u201d]/);
  const bracketed = bracketTitle?.[1] || bracketTitle?.[2];
  if (bracketed) return titleCase(cleanDeckTitlePhrase(bracketed, language).slice(0, 44), language);
  const cleaned = cleanDeckTitlePhrase(prompt, language);
  const concise = conciseScenarioTitle(cleaned, language, projectName, scenario);
  if (concise) return titleCase(concise.slice(0, 34), language);
  if (cleaned.length >= 4) return titleCase(cleaned.slice(0, language === 'zh-CN' ? 34 : 52), language);
  const fallback = scenario === 'pitch' ? 'Investor Pitch Deck' : scenario === 'training' ? 'Training Deck' : 'Presentation';
  return language === 'zh-CN' ? `${projectName || '\u6dd8\u9f99 AI'} \u6f14\u793a\u6587\u7a3f` : `${projectName || 'Taolong AI'} ${fallback}`;
}

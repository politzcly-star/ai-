import type { DeckScenario, PptLanguage } from './types.js';

export function classifyIntent(prompt: string): { isPpt: boolean } {
  const text = prompt.toLowerCase();
  return {
    isPpt: /ppt|pptx|powerpoint|slide deck|slides|presentation|deck/.test(text) || /演示文稿|幻灯片|路演|课件/.test(prompt),
  };
}

export function detectLanguageAndOutputPolicy(prompt: string): {
  inputLanguage: PptLanguage;
  pptLanguage: PptLanguage;
  responseLanguage: PptLanguage;
} {
  const zhChars = (prompt.match(/[\u3400-\u9fff]/g) ?? []).length;
  const latinWords = (prompt.match(/[A-Za-z]{2,}/g) ?? []).length;
  const inputLanguage: PptLanguage = zhChars >= 2 || zhChars >= latinWords ? 'zh-CN' : 'en-US';
  const wantsEnglish = /(?:ppt|deck|slides?|content|write|output)?\s*(?:in|用|使用)?\s*(?:english|英文|英语)/i.test(prompt);
  const wantsChinese = /(?:ppt|deck|slides?|content|write|output)?\s*(?:in|用|使用)?\s*(?:chinese|中文|汉语|简体中文)/i.test(prompt);
  let pptLanguage = inputLanguage;
  if (wantsEnglish && !wantsChinese) pptLanguage = 'en-US';
  if (wantsChinese && !wantsEnglish) pptLanguage = 'zh-CN';
  const responseLanguage = /回复.*英文|respond in english/i.test(prompt)
    ? 'en-US'
    : /回复.*中文|respond in chinese/i.test(prompt)
      ? 'zh-CN'
      : inputLanguage;
  return { inputLanguage, pptLanguage, responseLanguage };
}

export function parseSlideCount(prompt: string): number | null {
  const match = prompt.match(/(\d{1,2})\s*(?:页|張|张|slides?|p(?:ages?)?)/i);
  return match ? Number(match[1]) : null;
}

export function clampSlideCount(count: number): number {
  return Math.max(4, Math.min(20, Math.round(count)));
}

export function detectScenario(prompt: string): DeckScenario {
  if (/医院|科室|医疗|医护|合规|healthcare|hospital|clinical|medical/i.test(prompt)) return 'healthcare';
  if (/政府|政务|园区|产业部门|政策|中小企业AI服务平台|government|policy|public sector/i.test(prompt)) return 'government';
  if (/活动策划|体验日|议程|场地|动线|招商权益|event planning|venue|agenda/i.test(prompt)) return 'event';
  if (/发布会|新品|launch|release/i.test(prompt)) return 'launch';
  if (/教育|培训|课件|training|course|lesson/i.test(prompt)) return 'training';
  if (/招商|加盟|franchise|partner/i.test(prompt)) return 'franchise';
  if (/品牌(?:升级|定位|战略|策略|咨询|提案)|定位策略|视觉升级|传播语|内容矩阵|brand (?:strategy|positioning|identity)|positioning|visual identity/i.test(prompt)) return 'brand';
  if (/融资|路演|投资人|investor|pitch|fundraising/i.test(prompt)) return 'pitch';
  if (
    /财务|CFO|毛利|现金流|收入结构|续费|financial|finance|cashflow|margin/i.test(prompt)
    || (/预算|费用|budget|expense/i.test(prompt) && /财务|经营分析|CFO|收入|毛利|现金流|Q[1-4]|financial|finance|revenue|margin|cashflow/i.test(prompt))
  ) return 'finance';
  if (/年度|总结|经营|复盘|annual|review|summary/i.test(prompt)) return 'annual';
  return 'product';
}

import { describe, expect, it } from 'vitest';

import {
  agendaBullets,
  chartSet,
  comparisonBullets,
  metricSet,
  scenarioEvidenceBullets,
  themeLabel,
} from '../src/ai/ppt/content-library.js';

describe('ppt-agent content library', () => {
  it('localizes pitch agenda bullets with distinct funding opportunity semantics', () => {
    const zh = agendaBullets('pitch', true);
    const en = agendaBullets('pitch', false);

    expect(zh).toContain('机会为什么成立');
    expect(zh).toContain('下一步需要什么资源');
    expect(en).toContain('Why the opportunity exists');
    expect(en).toContain('What resources are needed');
    expect(en).not.toEqual(zh);
  });

  it('returns Chinese finance core metrics', () => {
    expect(metricSet('finance', true)).toContainEqual({ value: '4类', label: '财务核心指标' });
  });

  it('keeps Chinese event chart content stable', () => {
    expect(chartSet('event', true)).toEqual({
      title: '活动预算与转化权重',
      labels: ['场地执行', '嘉宾内容', '传播投放', '招商权益'],
      values: [32, 24, 28, 16],
    });
  });

  it('returns old and new positioning bullets for Chinese brand comparisons', () => {
    expect(comparisonBullets('brand', true)).toEqual([
      '旧表达：卖功能，用户难以形成品牌记忆',
      '新定位：围绕“智能增长伙伴”建立一致主张',
      '落地方式：视觉、话术、案例和内容矩阵同步更新',
    ]);
  });

  it('starts government matrix evidence with the government scenario line', () => {
    expect(scenarioEvidenceBullets('government', 'matrix', true)[0]).toBe('政府方案要讲清政策依据、平台机制、安全治理和绩效闭环');
  });

  it('localizes investor dark theme labels consistently', () => {
    expect(themeLabel('investor-dark', true)).toBe('投资人深色');
    expect(themeLabel('investor-dark', false)).toBe('Investor dark');
  });
});

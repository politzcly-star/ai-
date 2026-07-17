import { templatePackFor } from './catalog.js';
import { createR10Ledger, hasSafeR10Ledger, type R10Ledger } from './clean-geometric-r10.js';
import type { SlideSpec } from './types.js';

export const R11_BLUEPRINT_IDS = ['cover', 'opener', 'conclusion', 'data', 'process', 'comparison', 'roadmap', 'capability-matrix', 'synthesis', 'closing'] as const;
export type R11BlueprintId = typeof R11_BLUEPRINT_IDS[number];
export type R11NewBlueprintId = Exclude<R11BlueprintId, 'opener' | 'comparison' | 'capability-matrix'>;
export type R11Rect = Readonly<{ x: number; y: number; w: number; h: number }>;
export type R11Primitive = 'text' | 'annotation' | 'shape' | 'connector' | 'chart';
export type R11TextRole = 'title' | 'section' | 'body' | 'display';
export type R11Style = Readonly<{
  fill?: string; line?: string; lineWidth?: number; transparency?: number;
  shape?: 'rect' | 'parallelogram' | 'diamond'; color?: string; bold?: boolean;
  align?: 'left' | 'center' | 'right'; lineDirection?: 'up' | 'horizontal' | 'down';
}>;
export type R11Item = Readonly<{
  id: string; slot: string; primitive: R11Primitive; rect: R11Rect; accessibleName: string; z: number;
  text?: string; fontPt?: number; textRole?: R11TextRole; peerGroup?: string; chartRef?: string; style?: R11Style;
}>;
export type R11Chart = Readonly<{
  id: string; kind: 'bar'; categories: readonly string[]; series: readonly Readonly<{ name: string; values: readonly number[] }>[];
  min: number; max: number; unit: string; axisLabelFontPt: number; dataLabelFontPt: number;
  disclaimer: string; accessibleName: string;
}>;
export type R11NewLedger = Readonly<{
  blueprint: R11NewBlueprintId; grid: 'twelve-column'; background: string; tracks: readonly string[]; gap: number;
  items: readonly R11Item[]; charts?: Readonly<Record<string, R11Chart>>; readingPath: readonly string[];
  allowedIntersections?: readonly (readonly [string, string])[];
}>;
export type R11Ledger = (R10Ledger | R11NewLedger) & {
  charts?: Readonly<Record<string, R11Chart>>;
};

type Binding = Readonly<{
  id: string; slot: string; primitive: R11Primitive; text?: string; fontPt?: number; textRole?: R11TextRole;
  accessibleName: string; z?: number; peerGroup?: string; chartRef?: string; style?: R11Style;
}>;
type Blueprint = Readonly<{
  id: R11NewBlueprintId; communicationJob: string; requiredSlots: readonly string[]; optionalSlots: readonly string[];
  maxText: Readonly<Record<string, number>>; allowed: readonly R11Primitive[]; peerGroups: Readonly<Record<string, readonly string[]>>;
  tracks: readonly string[]; gap: number; background: string; bindings: readonly Binding[];
  charts?: Readonly<Record<string, R11Chart>>; readingPath: readonly string[];
  allowedIntersections?: readonly (readonly [string, string])[]; fallback: 'reject';
}>;

const BLUE = '0B5FFF';
const CYAN = '38BDF8';
const INK = '10213E';
const SOFT = 'EAF2FF';
const LINE = 'B9CCEF';
const WHITE = 'FFFFFF';
const CANVAS = { w: 13.333, h: 7.5 } as const;
const rect = (x: number, y: number, w: number, h: number): R11Rect => ({ x, y, w, h });
const text = (id: string, slot: string, value: string, fontPt: number, textRole: R11TextRole, accessibleName: string, style: R11Style = {}, peerGroup?: string, z = 2): Binding => ({ id, slot, primitive: 'text', text: value, fontPt, textRole, accessibleName, style, peerGroup, z });
const note = (id: string, slot: string, value: string, accessibleName: string, style: R11Style = {}, peerGroup?: string, z = 2): Binding => ({ id, slot, primitive: 'annotation', text: value, fontPt: 16, textRole: 'body', accessibleName, style, peerGroup, z });
const shape = (id: string, slot: string, accessibleName: string, style: R11Style, peerGroup?: string, z = 1): Binding => ({ id, slot, primitive: 'shape', accessibleName, style, peerGroup, z });
const connector = (id: string, slot: string, accessibleName: string, direction: R11Style['lineDirection'] = 'horizontal', peerGroup?: string, z = 0): Binding => ({ id, slot, primitive: 'connector', accessibleName, style: { line: CYAN, lineWidth: 1.6, lineDirection: direction }, peerGroup, z });
const chartItem = (id: string, slot: string, chartRef: string, accessibleName: string): Binding => ({ id, slot, primitive: 'chart', chartRef, accessibleName, z: 1 });

const trendChart: R11Chart = {
  id: 'trend-priority', kind: 'bar', categories: ['观察', '判断', '验证'],
  series: [{ name: '相对信号指数', values: [42, 68, 84] }], min: 0, max: 100, unit: '相对信号指数', axisLabelFontPt: 16, dataLabelFontPt: 16,
  disclaimer: '示意数据：仅用于说明趋势方向与优先级关系，不代表真实经营事实。', accessibleName: '观察、判断、验证三个阶段的示意信号指数',
};
const synthesisChart: R11Chart = {
  id: 'case-measure', kind: 'bar', categories: ['输入信号', '共同判断', '执行动作'],
  series: [{ name: '示意流程计数', values: [3, 1, 1] }], min: 0, max: 3, unit: '示意流程计数', axisLabelFontPt: 16, dataLabelFontPt: 16,
  disclaimer: '示意数据：用于说明三类信号收束为一个判断与一个动作。', accessibleName: '案例中三类信号收束为一个判断与一个动作的示意计数',
};

const BLUEPRINTS: Readonly<Record<R11NewBlueprintId, Blueprint>> = {
  cover: {
    id: 'cover', communicationJob: '建立从经营信号到共同判断的总命题',
    requiredSlots: ['cover-kicker', 'cover-title', 'cover-subtitle', 'cover-rule', 'cover-action', 'cover-field', 'cover-field-copy', 'cover-field-note'], optionalSlots: [],
    maxText: { 'cover-kicker': 18, 'cover-title': 20, 'cover-subtitle': 28, 'cover-action': 28, 'cover-field-copy': 8, 'cover-field-note': 18 },
    allowed: ['text', 'annotation', 'shape', 'connector'], peerGroups: {}, tracks: ['thesis:7', 'signature:5'], gap: .38, background: WHITE, fallback: 'reject',
    bindings: [
      note('cover-kicker', 'cover-kicker', '经营判断 / 业务表达系统', '封面主题标记', { color: BLUE, bold: true }),
      text('cover-title', 'cover-title', '让清晰判断\n成为增长起点', 52, 'title', '封面标题', { color: INK, bold: true }),
      text('cover-subtitle', 'cover-subtitle', '把分散信号转化为团队可以执行的共同选择', 24, 'section', '封面副标题', { color: INK }),
      connector('cover-rule', 'cover-rule', '从信号走向判断的方向线'),
      note('cover-action', 'cover-action', '从一个高频经营场景开始', '封面行动提示', { color: BLUE, bold: true }),
      shape('cover-field', 'cover-field', '封面蓝色几何签名场', { fill: BLUE, line: BLUE, shape: 'parallelogram' }),
      text('cover-field-copy', 'cover-field-copy', '信号\n→\n判断', 44, 'display', '信号走向判断的结构标记', { color: WHITE, bold: true }),
      note('cover-field-note', 'cover-field-note', '同一条阅读路径\n同一个行动方向', '封面签名说明', { color: WHITE, bold: true }),
    ],
    readingPath: ['cover-kicker', 'cover-title', 'cover-subtitle', 'cover-rule', 'cover-action', 'cover-field-copy', 'cover-field-note'],
    allowedIntersections: [['cover-field', 'cover-field-copy'], ['cover-field', 'cover-field-note']],
  },
  conclusion: {
    id: 'conclusion', communicationJob: '给出先统一判断再复制行动的经营结论',
    requiredSlots: ['title', 'subtitle', 'conclusion-rail', 'conclusion-claim', 'conclusion-note', 'reason-one-index', 'reason-one-title', 'reason-one-copy', 'reason-one-rule', 'reason-two-index', 'reason-two-title', 'reason-two-copy', 'reason-two-rule', 'reason-three-index', 'reason-three-title', 'reason-three-copy', 'reason-three-rule'], optionalSlots: [],
    maxText: { title: 18, subtitle: 30, 'conclusion-claim': 18, 'conclusion-note': 30, 'reason-one-index': 4, 'reason-one-title': 8, 'reason-one-copy': 22, 'reason-two-index': 4, 'reason-two-title': 8, 'reason-two-copy': 22, 'reason-three-index': 4, 'reason-three-title': 8, 'reason-three-copy': 22 },
    allowed: ['text', 'annotation', 'shape'], peerGroups: { 'reason-index': ['reason-one-index', 'reason-two-index', 'reason-three-index'], 'reason-title': ['reason-one-title', 'reason-two-title', 'reason-three-title'], 'reason-copy': ['reason-one-copy', 'reason-two-copy', 'reason-three-copy'], 'reason-rule': ['reason-one-rule', 'reason-two-rule', 'reason-three-rule'] }, tracks: ['conclusion:5', 'reasons:7'], gap: .36, background: WHITE, fallback: 'reject',
    bindings: [
      text('title', 'title', '先统一判断，再复制有效行动', 35, 'title', '页面标题', { color: INK, bold: true }),
      text('subtitle', 'subtitle', '结论 / 表达秩序先于内容扩张', 24, 'section', '页面小节', { color: INK }),
      shape('conclusion-rail', 'conclusion-rail', '结论主轴', { fill: BLUE, line: BLUE }),
      text('conclusion-claim', 'conclusion-claim', '判断一致，行动才会持续', 30, 'section', '主结论', { color: INK, bold: true }),
      note('conclusion-note', 'conclusion-note', '先让目标、证据和边界进入同一条阅读路径，再沉淀可复用的方法。', '结论解释', { color: INK }),
      note('reason-one-index', 'reason-one-index', '01', '第一条理由编号', { color: BLUE, bold: true }, 'reason-index'),
      text('reason-one-title', 'reason-one-title', '减少分歧', 24, 'section', '第一条理由', { color: INK, bold: true }, 'reason-title'),
      note('reason-one-copy', 'reason-one-copy', '先对齐真正需要回答的问题。', '第一条理由说明', { color: INK }, 'reason-copy'),
      shape('reason-one-rule', 'reason-one-rule', '第一条理由基线', { fill: LINE, line: LINE }, 'reason-rule'),
      note('reason-two-index', 'reason-two-index', '02', '第二条理由编号', { color: BLUE, bold: true }, 'reason-index'),
      text('reason-two-title', 'reason-two-title', '沉淀规则', 24, 'section', '第二条理由', { color: INK, bold: true }, 'reason-title'),
      note('reason-two-copy', 'reason-two-copy', '让通过验证的方法进入团队资产。', '第二条理由说明', { color: INK }, 'reason-copy'),
      shape('reason-two-rule', 'reason-two-rule', '第二条理由基线', { fill: LINE, line: LINE }, 'reason-rule'),
      note('reason-three-index', 'reason-three-index', '03', '第三条理由编号', { color: BLUE, bold: true }, 'reason-index'),
      text('reason-three-title', 'reason-three-title', '保留反馈', 24, 'section', '第三条理由', { color: INK, bold: true }, 'reason-title'),
      note('reason-three-copy', 'reason-three-copy', '把结果带回下一次判断与校正。', '第三条理由说明', { color: INK }, 'reason-copy'),
      shape('reason-three-rule', 'reason-three-rule', '第三条理由基线', { fill: LINE, line: LINE }, 'reason-rule'),
    ],
    readingPath: ['title', 'subtitle', 'conclusion-claim', 'conclusion-note', 'reason-one-title', 'reason-two-title', 'reason-three-title'],
  },
  data: {
    id: 'data', communicationJob: '用可编辑趋势证据决定优先级',
    requiredSlots: ['title', 'subtitle', 'trend-chart', 'trend-rail', 'trend-kicker', 'trend-title', 'trend-metric', 'trend-unit', 'data-disclaimer'], optionalSlots: [],
    maxText: { title: 18, subtitle: 30, 'trend-kicker': 12, 'trend-title': 18, 'trend-metric': 10, 'trend-unit': 18, 'data-disclaimer': 40 },
    allowed: ['text', 'annotation', 'shape', 'chart'], peerGroups: {}, tracks: ['evidence:8', 'meaning:4'], gap: .42, background: WHITE, charts: { 'trend-priority': trendChart }, fallback: 'reject',
    bindings: [
      text('title', 'title', '趋势方向，决定下一步优先级', 35, 'title', '页面标题', { color: INK, bold: true }),
      text('subtitle', 'subtitle', '数据 / 先看方向，再决定投入', 24, 'section', '页面小节', { color: INK }),
      chartItem('trend-chart', 'trend-chart', 'trend-priority', trendChart.accessibleName),
      shape('trend-rail', 'trend-rail', '趋势解释主轴', { fill: BLUE, line: BLUE }),
      note('trend-kicker', 'trend-kicker', '趋势判断', '趋势解释标记', { color: BLUE, bold: true }),
      text('trend-title', 'trend-title', '验证信号持续上升，优先补齐可复用路径', 24, 'section', '趋势结论', { color: INK, bold: true }),
      text('trend-metric', 'trend-metric', '42 → 84', 35, 'display', '示意信号指数从42上升到84', { color: BLUE, bold: true }),
      note('trend-unit', 'trend-unit', '相对信号指数 / 观察到验证', '示意指标单位与语境', { color: INK }),
      note('data-disclaimer', 'data-disclaimer', trendChart.disclaimer, '示意数据声明', { color: INK }),
    ],
    readingPath: ['title', 'subtitle', 'trend-chart', 'trend-kicker', 'trend-title', 'trend-metric', 'trend-unit', 'data-disclaimer'],
  },
  process: {
    id: 'process', communicationJob: '说明共同判断如何变成可复盘执行',
    requiredSlots: ['title', 'subtitle', 'process-axis', 'process-tick-one', 'process-tick-two', 'process-tick-three', 'step-one-index', 'step-one-title', 'step-one-copy', 'step-one-output', 'step-two-index', 'step-two-title', 'step-two-copy', 'step-two-output', 'step-three-index', 'step-three-title', 'step-three-copy', 'step-three-output', 'process-takeaway'], optionalSlots: [],
    maxText: { title: 18, subtitle: 30, 'step-one-index': 4, 'step-one-title': 8, 'step-one-copy': 22, 'step-one-output': 14, 'step-two-index': 4, 'step-two-title': 8, 'step-two-copy': 22, 'step-two-output': 14, 'step-three-index': 4, 'step-three-title': 8, 'step-three-copy': 22, 'step-three-output': 14, 'process-takeaway': 30 },
    allowed: ['text', 'annotation', 'shape', 'connector'], peerGroups: { 'process-ticks': ['process-tick-one', 'process-tick-two', 'process-tick-three'], 'step-index': ['step-one-index', 'step-two-index', 'step-three-index'], 'step-title': ['step-one-title', 'step-two-title', 'step-three-title'], 'step-copy': ['step-one-copy', 'step-two-copy', 'step-three-copy'], 'step-output': ['step-one-output', 'step-two-output', 'step-three-output'] }, tracks: ['handoff:12'], gap: .32, background: WHITE, fallback: 'reject',
    bindings: [
      text('title', 'title', '判断进入交接，行动才真正开始', 35, 'title', '页面标题', { color: INK, bold: true }),
      text('subtitle', 'subtitle', '流程 / 每一次交接都留下可复用依据', 24, 'section', '页面小节', { color: INK }),
      connector('process-axis', 'process-axis', '贯穿三次交接的执行路径'),
      shape('process-tick-one', 'process-tick-one', '第一交接刻度', { fill: BLUE, line: BLUE }, 'process-ticks'),
      shape('process-tick-two', 'process-tick-two', '第二交接刻度', { fill: BLUE, line: BLUE }, 'process-ticks'),
      shape('process-tick-three', 'process-tick-three', '第三交接刻度', { fill: BLUE, line: BLUE }, 'process-ticks'),
      text('step-one-index', 'step-one-index', '01', 24, 'section', '第一步编号', { color: BLUE, bold: true }, 'step-index'),
      text('step-one-title', 'step-one-title', '识别信号', 24, 'section', '第一步标题', { color: INK, bold: true }, 'step-title'),
      note('step-one-copy', 'step-one-copy', '明确变化、语境和边界。', '第一步说明', { color: INK }, 'step-copy'),
      note('step-one-output', 'step-one-output', '输出 / 可讨论的问题', '第一步输出', { color: BLUE, bold: true }, 'step-output'),
      text('step-two-index', 'step-two-index', '02', 24, 'section', '第二步编号', { color: BLUE, bold: true }, 'step-index'),
      text('step-two-title', 'step-two-title', '形成判断', 24, 'section', '第二步标题', { color: INK, bold: true }, 'step-title'),
      note('step-two-copy', 'step-two-copy', '让目标、证据和取舍一致。', '第二步说明', { color: INK }, 'step-copy'),
      note('step-two-output', 'step-two-output', '输出 / 明确的优先级', '第二步输出', { color: BLUE, bold: true }, 'step-output'),
      text('step-three-index', 'step-three-index', '03', 24, 'section', '第三步编号', { color: BLUE, bold: true }, 'step-index'),
      text('step-three-title', 'step-three-title', '推进行动', 24, 'section', '第三步标题', { color: INK, bold: true }, 'step-title'),
      note('step-three-copy', 'step-three-copy', '执行、记录并带回反馈。', '第三步说明', { color: INK }, 'step-copy'),
      note('step-three-output', 'step-three-output', '输出 / 可复盘的动作', '第三步输出', { color: BLUE, bold: true }, 'step-output'),
      text('process-takeaway', 'process-takeaway', '交接不是传递材料，而是传递判断依据。', 24, 'section', '流程结论', { color: INK, bold: true }),
    ],
    readingPath: ['title', 'subtitle', 'step-one-title', 'step-one-output', 'step-two-title', 'step-two-output', 'step-three-title', 'step-three-output', 'process-takeaway'],
    allowedIntersections: [['process-axis', 'process-tick-one'], ['process-axis', 'process-tick-two'], ['process-axis', 'process-tick-three']],
  },
  roadmap: {
    id: 'roadmap', communicationJob: '呈现从定义到规模化运行的递进路线',
    requiredSlots: ['title', 'subtitle', 'route-one', 'route-two', 'route-three', 'route-joint-one', 'route-joint-two', 'milestone-one-title', 'milestone-one-copy', 'milestone-two-title', 'milestone-two-copy', 'milestone-three-title', 'milestone-three-copy', 'terminal-field', 'terminal-copy'], optionalSlots: [],
    maxText: { title: 18, subtitle: 30, 'milestone-one-title': 8, 'milestone-one-copy': 18, 'milestone-two-title': 8, 'milestone-two-copy': 18, 'milestone-three-title': 8, 'milestone-three-copy': 18, 'terminal-copy': 10 },
    allowed: ['text', 'annotation', 'shape', 'connector'], peerGroups: { 'route-segments': ['route-one', 'route-two', 'route-three'], 'milestone-title': ['milestone-one-title', 'milestone-two-title', 'milestone-three-title'], 'milestone-copy': ['milestone-one-copy', 'milestone-two-copy', 'milestone-three-copy'] }, tracks: ['ascending-route:12'], gap: .34, background: WHITE, fallback: 'reject',
    bindings: [
      text('title', 'title', '先验证路径，再扩大影响', 35, 'title', '页面标题', { color: INK, bold: true }),
      text('subtitle', 'subtitle', '路线图 / 从清晰定义走向规模化运行', 24, 'section', '页面小节', { color: INK }),
      connector('route-one', 'route-one', '从定义走向试点的上升路径', 'up', 'route-segments'),
      connector('route-two', 'route-two', '从试点走向复用的上升路径', 'up', 'route-segments'),
      connector('route-three', 'route-three', '从复用走向规模化的上升路径', 'up', 'route-segments'),
      shape('route-joint-one', 'route-joint-one', '定义到试点的转折点', { fill: WHITE, line: BLUE, lineWidth: 1.6, shape: 'diamond' }),
      shape('route-joint-two', 'route-joint-two', '试点到复用的转折点', { fill: WHITE, line: BLUE, lineWidth: 1.6, shape: 'diamond' }),
      text('milestone-one-title', 'milestone-one-title', '01  定义', 24, 'section', '第一里程碑', { color: INK, bold: true }, 'milestone-title'),
      note('milestone-one-copy', 'milestone-one-copy', '统一问题、证据与边界', '第一里程碑说明', { color: INK }, 'milestone-copy'),
      text('milestone-two-title', 'milestone-two-title', '02  试点', 24, 'section', '第二里程碑', { color: INK, bold: true }, 'milestone-title'),
      note('milestone-two-copy', 'milestone-two-copy', '在高频场景验证路径', '第二里程碑说明', { color: INK }, 'milestone-copy'),
      text('milestone-three-title', 'milestone-three-title', '03  复用', 24, 'section', '第三里程碑', { color: INK, bold: true }, 'milestone-title'),
      note('milestone-three-copy', 'milestone-three-copy', '把有效方法变成资产', '第三里程碑说明', { color: INK }, 'milestone-copy'),
      shape('terminal-field', 'terminal-field', '规模化运行终点', { fill: BLUE, line: BLUE, shape: 'parallelogram' }),
      text('terminal-copy', 'terminal-copy', '规模化\n运行', 24, 'section', '路线终点：规模化运行', { color: WHITE, bold: true, align: 'center' }),
    ],
    readingPath: ['title', 'subtitle', 'milestone-one-title', 'milestone-two-title', 'milestone-three-title', 'terminal-copy'],
    allowedIntersections: [['route-one', 'route-joint-one'], ['route-two', 'route-joint-one'], ['route-two', 'route-joint-two'], ['route-three', 'route-joint-two'], ['route-three', 'terminal-field'], ['terminal-field', 'terminal-copy']],
  },
  synthesis: {
    id: 'synthesis', communicationJob: '把案例、证据和行动放进一条连续阅读带',
    requiredSlots: ['title', 'subtitle', 'synthesis-strip', 'synthesis-divider-one', 'synthesis-divider-two', 'case-kicker', 'case-title', 'case-copy', 'case-measure', 'measure-note', 'outcome-kicker', 'outcome-title', 'outcome-action', 'synthesis-disclaimer'], optionalSlots: [],
    maxText: { title: 18, subtitle: 30, 'case-kicker': 12, 'case-title': 16, 'case-copy': 28, 'measure-note': 24, 'outcome-kicker': 12, 'outcome-title': 16, 'outcome-action': 22, 'synthesis-disclaimer': 40 },
    allowed: ['text', 'annotation', 'shape', 'chart'], peerGroups: {}, tracks: ['case:3', 'measure:5', 'action:3'], gap: .34, background: WHITE, charts: { 'case-measure': synthesisChart }, fallback: 'reject',
    bindings: [
      text('title', 'title', '案例进入证据链，行动才可复盘', 35, 'title', '页面标题', { color: INK, bold: true }),
      text('subtitle', 'subtitle', '综合页 / 把场景、判断与行动连成一条工作带', 24, 'section', '页面小节', { color: INK }),
      shape('synthesis-strip', 'synthesis-strip', '连续案例证据带', { fill: SOFT, line: LINE }),
      shape('synthesis-divider-one', 'synthesis-divider-one', '案例与证据分隔线', { fill: LINE, line: LINE }),
      shape('synthesis-divider-two', 'synthesis-divider-two', '证据与行动分隔线', { fill: LINE, line: LINE }),
      note('case-kicker', 'case-kicker', '高频经营场景', '案例标记', { color: BLUE, bold: true }),
      text('case-title', 'case-title', '复购放缓，需要重新判断增长重点', 24, 'section', '案例问题', { color: INK, bold: true }),
      note('case-copy', 'case-copy', '行为、交易与复盘信号同时进入讨论，避免只看单一指标。', '案例说明', { color: INK }),
      chartItem('case-measure', 'case-measure', 'case-measure', synthesisChart.accessibleName),
      note('measure-note', 'measure-note', '三类信号 → 一个判断 → 一个动作', '示意计数解释', { color: BLUE, bold: true }),
      note('outcome-kicker', 'outcome-kicker', '行动结果', '行动结果标记', { color: BLUE, bold: true }),
      text('outcome-title', 'outcome-title', '优先验证高频客户的留存路径', 24, 'section', '行动结论', { color: INK, bold: true }),
      note('outcome-action', 'outcome-action', '下一步 / 记录结果并回到同一证据链复盘', '下一步行动', { color: BLUE, bold: true }),
      note('synthesis-disclaimer', 'synthesis-disclaimer', synthesisChart.disclaimer, '示意数据声明', { color: INK }),
    ],
    readingPath: ['title', 'subtitle', 'case-title', 'case-copy', 'case-measure', 'measure-note', 'outcome-title', 'outcome-action', 'synthesis-disclaimer'],
    allowedIntersections: [
      ['synthesis-strip', 'synthesis-divider-one'], ['synthesis-strip', 'synthesis-divider-two'], ['synthesis-strip', 'case-kicker'], ['synthesis-strip', 'case-title'], ['synthesis-strip', 'case-copy'],
      ['synthesis-strip', 'case-measure'], ['synthesis-strip', 'measure-note'], ['synthesis-strip', 'outcome-kicker'], ['synthesis-strip', 'outcome-title'], ['synthesis-strip', 'outcome-action'],
    ],
  },
  closing: {
    id: 'closing', communicationJob: '把全篇结论落到一个明确起步动作',
    requiredSlots: ['closing-marker', 'closing-rule', 'closing-title', 'closing-subtitle', 'closing-action'], optionalSlots: [],
    maxText: { 'closing-marker': 4, 'closing-title': 20, 'closing-subtitle': 26, 'closing-action': 30 },
    allowed: ['text', 'annotation', 'connector'], peerGroups: {}, tracks: ['resolution:12'], gap: .40, background: BLUE, fallback: 'reject',
    bindings: [
      text('closing-marker', 'closing-marker', '01', 60, 'display', '一个起步场景的结构标记', { color: WHITE, bold: true }),
      connector('closing-rule', 'closing-rule', '从结论走向行动的收束线'),
      text('closing-title', 'closing-title', '现在，从一个高频场景开始', 40, 'title', '结尾结论', { color: WHITE, bold: true }),
      text('closing-subtitle', 'closing-subtitle', '让信号、判断和行动进入同一条可复盘路径', 24, 'section', '结尾说明', { color: WHITE }),
      note('closing-action', 'closing-action', '选择场景 → 汇集信号 → 形成判断 → 推进行动', '结尾行动', { color: WHITE, bold: true }),
    ],
    readingPath: ['closing-marker', 'closing-title', 'closing-subtitle', 'closing-action'],
  },
};

function resolveSlot(id: R11NewBlueprintId, slot: string): R11Rect {
  const common: Record<string, R11Rect> = { title: rect(.78, .72, 11.78, .78), subtitle: rect(.78, 1.76, 11.78, .38) };
  const slots: Readonly<Record<R11NewBlueprintId, Readonly<Record<string, R11Rect>>>> = {
    cover: {
      'cover-kicker': rect(.78, .75, 3.2, .26), 'cover-title': rect(.78, 1.35, 6.45, 2.00), 'cover-subtitle': rect(.78, 3.72, 7.00, .68),
      'cover-rule': rect(.78, 5.58, 6.18, .02), 'cover-action': rect(.78, 5.92, 5.60, .28), 'cover-field': rect(8.02, 0, 5.313, 7.50),
      'cover-field-copy': rect(9.10, 1.78, 3.12, 2.65), 'cover-field-note': rect(9.10, 5.18, 3.15, .72),
    },
    conclusion: {
      'conclusion-rail': rect(.78, 2.72, .12, 3.62), 'conclusion-claim': rect(1.18, 2.72, 4.80, 1.02), 'conclusion-note': rect(1.18, 4.18, 4.18, .82),
      'reason-one-index': rect(6.00, 2.78, .40, .30), 'reason-one-title': rect(6.55, 2.72, 2.05, .38), 'reason-one-copy': rect(8.78, 2.76, 3.42, .48), 'reason-one-rule': rect(6.00, 3.55, 6.20, .02),
      'reason-two-index': rect(6.00, 4.03, .40, .30), 'reason-two-title': rect(6.55, 3.97, 2.05, .38), 'reason-two-copy': rect(8.78, 4.01, 3.42, .48), 'reason-two-rule': rect(6.00, 4.80, 6.20, .02),
      'reason-three-index': rect(6.00, 5.28, .40, .30), 'reason-three-title': rect(6.55, 5.22, 2.05, .38), 'reason-three-copy': rect(8.78, 5.26, 3.42, .48), 'reason-three-rule': rect(6.00, 6.05, 6.20, .02),
    },
    data: {
      'trend-chart': rect(.78, 2.62, 7.48, 3.80), 'trend-rail': rect(8.66, 2.72, .12, 3.54), 'trend-kicker': rect(9.14, 2.76, 2.60, .25),
      'trend-title': rect(9.14, 3.30, 3.10, 1.18), 'trend-metric': rect(9.14, 4.74, 3.55, .58), 'trend-unit': rect(9.14, 5.44, 3.02, .48), 'data-disclaimer': rect(.78, 6.78, 11.30, .24),
    },
    process: {
      'process-axis': rect(1.25, 4.40, 10.20, .02), 'process-tick-one': rect(2.10, 4.26, .07, .30), 'process-tick-two': rect(6.08, 4.26, .07, .30), 'process-tick-three': rect(10.06, 4.26, .07, .30),
      'step-one-index': rect(1.35, 2.78, .50, .40), 'step-one-title': rect(2.10, 2.76, 2.10, .40), 'step-one-copy': rect(2.10, 3.36, 2.85, .62), 'step-one-output': rect(2.10, 4.84, 2.30, .30),
      'step-two-index': rect(5.33, 2.78, .50, .40), 'step-two-title': rect(6.08, 2.76, 2.10, .40), 'step-two-copy': rect(6.08, 3.36, 2.85, .62), 'step-two-output': rect(6.08, 4.84, 2.30, .30),
      'step-three-index': rect(9.31, 2.78, .50, .40), 'step-three-title': rect(10.06, 2.76, 2.10, .40), 'step-three-copy': rect(10.06, 3.36, 2.85, .62), 'step-three-output': rect(10.06, 4.84, 2.30, .30),
      'process-takeaway': rect(1.25, 6.16, 10.40, .40),
    },
    roadmap: {
      'route-one': rect(1.05, 4.64, 3.20, .90), 'route-two': rect(4.25, 3.74, 3.20, .90), 'route-three': rect(7.45, 2.84, 3.20, .90),
      'route-joint-one': rect(4.10, 4.49, .30, .30), 'route-joint-two': rect(7.30, 3.59, .30, .30),
      'milestone-one-title': rect(1.15, 5.84, 2.25, .38), 'milestone-one-copy': rect(1.15, 6.34, 2.55, .48),
      'milestone-two-title': rect(4.25, 4.94, 2.25, .38), 'milestone-two-copy': rect(4.25, 5.44, 2.55, .48),
      'milestone-three-title': rect(7.45, 4.04, 2.25, .38), 'milestone-three-copy': rect(7.45, 4.54, 2.55, .48),
      'terminal-field': rect(10.35, 2.26, 2.28, 1.30), 'terminal-copy': rect(10.75, 2.43, 1.46, .92),
    },
    synthesis: {
      'synthesis-strip': rect(.78, 2.70, 11.78, 3.78), 'synthesis-divider-one': rect(4.14, 3.05, .02, 3.04), 'synthesis-divider-two': rect(9.04, 3.05, .02, 3.04),
      'case-kicker': rect(1.10, 3.12, 2.60, .25), 'case-title': rect(1.10, 3.58, 3.00, .88), 'case-copy': rect(1.10, 4.72, 3.00, .92),
      'case-measure': rect(4.54, 3.18, 4.08, 2.42), 'measure-note': rect(4.54, 5.82, 4.10, .30),
      'outcome-kicker': rect(9.44, 3.12, 2.60, .25), 'outcome-title': rect(9.44, 3.58, 2.90, .90), 'outcome-action': rect(9.44, 4.84, 2.90, .82),
      'synthesis-disclaimer': rect(.78, 6.78, 11.30, .24),
    },
    closing: {
      'closing-marker': rect(.78, .72, 3.00, .92), 'closing-rule': rect(.78, 2.02, 11.00, .02), 'closing-title': rect(.78, 2.68, 9.65, 1.12),
      'closing-subtitle': rect(.78, 4.18, 8.20, .50), 'closing-action': rect(.78, 5.45, 7.65, .32),
    },
  };
  const value = common[slot] ?? slots[id][slot];
  if (!value) throw new Error(`unknown R11 slot ${id}/${slot}`);
  return value;
}

function textFits(value: string, bounds: R11Rect, fontPt: number): boolean {
  const chars = Math.max(4, Math.floor(bounds.w * 72 / (fontPt * .92)));
  const lines = value.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil([...line].length / chars)), 0);
  const maxLines = Math.max(1, Math.floor(bounds.h * 72 / (fontPt * 1.28)));
  return lines <= maxLines;
}
const overlaps = (a: R11Rect, b: R11Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function resolveNewBlueprint(id: R11NewBlueprintId): R11NewLedger {
  const blueprint = BLUEPRINTS[id];
  const items = blueprint.bindings.map((binding): R11Item => ({
    id: binding.id, slot: binding.slot, primitive: binding.primitive, rect: resolveSlot(id, binding.slot), accessibleName: binding.accessibleName,
    z: binding.z ?? 2, text: binding.text, fontPt: binding.fontPt, textRole: binding.textRole, peerGroup: binding.peerGroup, chartRef: binding.chartRef, style: binding.style,
  }));
  return {
    blueprint: id, grid: 'twelve-column', background: blueprint.background, tracks: blueprint.tracks, gap: blueprint.gap, items,
    charts: blueprint.charts, readingPath: blueprint.readingPath,
    ...(blueprint.allowedIntersections ? { allowedIntersections: blueprint.allowedIntersections } : {}),
  };
}

export function createR11Ledger(id: R11BlueprintId): R11Ledger {
  if (id === 'opener' || id === 'comparison' || id === 'capability-matrix') return createR10Ledger(id);
  return resolveNewBlueprint(id);
}

export function hasSafeR11Ledger(ledger: R11Ledger): boolean {
  if (ledger.blueprint === 'opener' || ledger.blueprint === 'comparison' || ledger.blueprint === 'capability-matrix') return hasSafeR10Ledger(ledger);
  const newLedger = ledger as R11NewLedger;
  const blueprint = BLUEPRINTS[newLedger.blueprint];
  const declared = new Set([...blueprint.requiredSlots, ...blueprint.optionalSlots]);
  if (newLedger.items.length !== blueprint.bindings.length || !blueprint.requiredSlots.every(slot => newLedger.items.some(item => item.slot === slot))) return false;
  if (!newLedger.items.every(item => declared.has(item.slot) && blueprint.allowed.includes(item.primitive) && !!item.accessibleName && item.rect.x >= 0 && item.rect.y >= 0 && item.rect.w > 0 && item.rect.h > 0 && item.rect.x + item.rect.w <= CANVAS.w && item.rect.y + item.rect.h <= CANVAS.h)) return false;
  if (!newLedger.items.filter(item => item.primitive === 'text' || item.primitive === 'annotation').every(item => !!item.text && !!item.fontPt && item.fontPt >= 16 && !!item.textRole && textFits(item.text!, item.rect, item.fontPt!) && [...item.text!].length <= blueprint.maxText[item.slot]!)) return false;
  if (!newLedger.items.filter(item => item.textRole === 'title').every(item => item.fontPt! >= 35) || !newLedger.items.filter(item => item.textRole === 'section').every(item => item.fontPt! >= 24)) return false;
  for (const [group, ids] of Object.entries(blueprint.peerGroups)) { const peers = ids.map(id => newLedger.items.find(item => item.id === id)); if (peers.some(item => !item)) return false; const first = peers[0]!; if (!peers.every(item => item!.rect.w === first.rect.w && item!.rect.h === first.rect.h && JSON.stringify(item!.style) === JSON.stringify(first.style) && item!.primitive === first.primitive && item!.peerGroup === group)) return false; }
  const named = new Set((newLedger.allowedIntersections ?? []).flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
  if ((newLedger.allowedIntersections ?? []).some(([a, b]) => !newLedger.items.some(item => item.id === a) || !newLedger.items.some(item => item.id === b))) return false;
  for (let a = 0; a < newLedger.items.length; a += 1) for (let b = a + 1; b < newLedger.items.length; b += 1) if (overlaps(newLedger.items[a]!.rect, newLedger.items[b]!.rect) && !named.has(`${newLedger.items[a]!.id}|${newLedger.items[b]!.id}`)) return false;
  if (new Set(newLedger.readingPath).size !== newLedger.readingPath.length || !newLedger.readingPath.every(id => newLedger.items.some(item => item.id === id))) return false;
  const charts = newLedger.charts ?? {};
  if (!newLedger.items.filter(item => item.primitive === 'chart').every(item => !!item.chartRef && !!charts[item.chartRef])) return false;
  if (!Object.values(charts).every(chart => chart.categories.length >= 2 && chart.series.length >= 1 && chart.series.every(series => series.values.length === chart.categories.length && series.values.every(value => Number.isFinite(value) && value >= chart.min && value <= chart.max)) && chart.axisLabelFontPt >= 16 && chart.dataLabelFontPt >= 16 && /(?:示意数据|结构计数|来源：|Structure count|Source:)/.test(chart.disclaimer) && chart.max > chart.min)) return false;
  return true;
}

/** Focused copy diagnostics for content-bound R11 ledgers. */
export function getR11LedgerCopySafetyIssues(ledger: R11Ledger): string[] {
  if (ledger.blueprint === 'opener' || ledger.blueprint === 'comparison' || ledger.blueprint === 'capability-matrix') return [];
  const blueprint = BLUEPRINTS[ledger.blueprint];
  return ledger.items
    .filter(item => item.primitive === 'text' || item.primitive === 'annotation')
    .flatMap(item => {
      const issues: string[] = [];
      if (!item.text || !item.fontPt) issues.push(`${item.slot}: missing copy or font`);
      else {
        if (!textFits(item.text, item.rect, item.fontPt)) issues.push(`${item.slot}: copy does not fit`);
        const max = blueprint.maxText[item.slot];
        if (typeof max !== 'number' || [...item.text].length > max) issues.push(`${item.slot}: copy exceeds ${max ?? 'undefined'} characters`);
      }
      return issues;
    });
}

export function createCleanGeometricR11Spec(): SlideSpec {
  const ledgers = R11_BLUEPRINT_IDS.map(createR11Ledger);
  return {
    title: '淘龙 / Clean Geometric 十页业务叙事', language: 'zh-CN', scenario: 'pitch', templatePack: templatePackFor('pitch', 'zh-CN'),
    theme: { id: 'investor-dark', style: 'clean geometric', primaryColor: BLUE, accentColor: CYAN, backgroundColor: WHITE, textColor: INK, fontFamily: 'Aptos' },
    designCompiler: { brief: { version: 'm5', audience: 'business decision makers', scenario: 'clean geometric ten page r11', language: 'zh-CN', visualGoal: 'ten typed clean geometric blueprints', contentPolicy: 'illustrative-benchmark' }, narrative: { premise: 'signals become one decision and a repeatable action path', rhythm: [] }, pages: [] },
    slides: ledgers.map(ledger => {
      const titleItem = ledger.items.find(item => item.slot === 'title' || item.slot === 'cover-title' || item.slot === 'closing-title');
      const subtitleItem = ledger.items.find(item => item.slot === 'subtitle' || item.slot === 'cover-subtitle' || item.slot === 'closing-subtitle');
      return { type: ledger.blueprint === 'cover' ? 'cover' : ledger.blueprint === 'closing' ? 'closing' : ledger.blueprint === 'data' ? 'chart' : ledger.blueprint === 'process' ? 'process' : ledger.blueprint === 'roadmap' ? 'roadmap' : ledger.blueprint === 'capability-matrix' ? 'matrix' : ledger.blueprint === 'comparison' ? 'comparison' : 'content', title: titleItem?.text ?? ledger.blueprint, subtitle: subtitleItem?.text };
    }),
  };
}

export const isCleanGeometricR11 = (spec: SlideSpec): boolean => spec.designCompiler?.brief.scenario === 'clean geometric ten page r11'
  && spec.slides.length === 10 && R11_BLUEPRINT_IDS.every(id => hasSafeR11Ledger(createR11Ledger(id)));

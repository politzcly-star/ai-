import { templatePackFor } from './catalog.js';
import type { SlideSpec } from './types.js';

/**
 * R10 is intentionally a small, typed kernel. Blueprint bindings contain no
 * business rectangles: the resolver below is the sole owner of absolute
 * geometry. This makes peer equality and collision admission testable facts.
 */
export type R10BlueprintId = 'opener' | 'comparison' | 'capability-matrix';
export const R10_BLUEPRINT_IDS: readonly R10BlueprintId[] = ['opener', 'comparison', 'capability-matrix'];
export type R10Rect = Readonly<{ x: number; y: number; w: number; h: number }>;
export type R10Primitive = 'text' | 'shape' | 'icon' | 'table' | 'annotation' | 'connector';
export type R10Item = Readonly<{
  id: string; slot: string; primitive: R10Primitive; rect: R10Rect; text?: string;
  fontPt?: number; peerGroup?: string; accessibleName: string; z: number;
  iconRole?: 'signal-direction'; asset?: string;
  lineDirection?: 'up' | 'horizontal' | 'down'; strokePt?: number; strokeColor?: string;
  shapeRole?: 'decision-plane';
}>;
export type R10Matrix = Readonly<{
  headers: readonly string[]; rows: readonly (readonly string[])[]; disclaimer: string;
  source: string; ordering: readonly string[]; accessibleName: string;
}>;
export type R10Ledger = Readonly<{
  blueprint: R10BlueprintId; grid: 'twelve-column'; tracks: readonly string[];
  gap: number; items: readonly R10Item[]; matrix?: R10Matrix;
  readingPath?: readonly string[]; allowedIntersections?: readonly (readonly [string, string])[];
}>;

export type R10Content = Readonly<{ title: string; subtitle: string; claim?: string; body?: string; action?: string }>;
type Binding = Readonly<{ id: string; slot: string; primitive: R10Primitive; textKey?: keyof R10Content; text?: string; fontPt?: number; peerGroup?: string; accessibleName: string; z?: number; iconRole?: 'signal-direction'; asset?: string; lineDirection?: 'up' | 'horizontal' | 'down'; strokePt?: number; strokeColor?: string; shapeRole?: 'decision-plane' }>;
type Blueprint = Readonly<{
  id: R10BlueprintId; communicationJob: string; acceptedEvidence: string; requiredSlots: readonly string[];
  optionalSlots: readonly string[]; maxText: Readonly<Record<string, number>>; tracks: readonly string[];
  gap: number; peerGroups: Readonly<Record<string, readonly string[]>>; allowed: readonly R10Primitive[];
  peerModes?: Readonly<Record<string, 'geometry' | 'style'>>;
  fallback: 'reject'; bindings: readonly Binding[]; content: R10Content; matrix?: R10Matrix;
  readingPath?: readonly string[]; allowedIntersections?: readonly (readonly [string, string])[];
}>;

const CANVAS = { w: 13.333, h: 7.5 } as const;
const GRID = { left: .78, right: .78, top: .72, columns: 12, gutter: .20 } as const;
const columnW = (CANVAS.w - GRID.left - GRID.right - GRID.gutter * (GRID.columns - 1)) / GRID.columns;
const span = (start: number, count: number, y: number, h: number): R10Rect => ({
  x: GRID.left + start * (columnW + GRID.gutter), y,
  w: columnW * count + GRID.gutter * (count - 1), h,
});
const rect = (x: number, y: number, w: number, h: number): R10Rect => ({ x, y, w, h });

/** The small audited local icon payload exactly mirrors assets/tabler/chart-line.svg. */
export const R10_TABLER_CHART_LINE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0B5FFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>\n';
export const R10_TABLER_CHART_LINE_ASSET = 'src/ai/ppt/assets/tabler/chart-line.svg';
/** Minimal local SVG intake policy for the vendored icon subset. */
export function isSafeR10Svg(svg: string): boolean {
  const normalized = svg.trimEnd();
  const tags = [...normalized.matchAll(/<\/?([a-z0-9-]+)/gi)].map(match => match[1]!.toLowerCase());
  const withoutNamespace = normalized.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, '');
  return /^<svg\b[^>]*>[\s\S]*<\/svg>$/.test(normalized)
    && tags.length > 1 && tags.every(tag => tag === 'svg' || tag === 'path')
    && !/(?:https?:|href\s*=|xlink:href|<\s*(?:script|image|use|style|font)\b|\son[a-z0-9_-]*\s*=|@import)/i.test(withoutNamespace);
}

const matrix: R10Matrix = {
  headers: ['能力层', '高频场景覆盖', '交付质量', '复盘节奏'],
  rows: [
    ['共同语言', '85% 已对齐', '规则可读', '每周'],
    ['可复用组件', '72% 已调用', '模块可审阅', '每两周'],
    ['反馈信号', '64% 已闭环', '问题可追踪', '每月'],
  ],
  disclaimer: '示意数据：用于说明能力矩阵的阅读方式，不代表真实业务事实。',
  source: '示意数据', ordering: ['共同语言', '可复用组件', '反馈信号'], accessibleName: '能力矩阵示意数据：覆盖、质量与复盘节奏',
};

const BLUEPRINTS: Readonly<Record<R10BlueprintId, Blueprint>> = {
  opener: {
    id: 'opener', communicationJob: '让三类经营信号收束为一个可执行判断', acceptedEvidence: '三条同规则信号轨迹与一个结构性 03 到 01 决策收束',
    requiredSlots: ['title', 'subtitle', 'signal-marker', 'signal-kicker', 'signal-label-behavior', 'signal-label-transaction', 'signal-label-review', 'signal-track-behavior', 'signal-track-transaction', 'signal-track-review', 'decision-plane', 'decision-count', 'decision-claim', 'decision-copy', 'decision-action'], optionalSlots: [],
    maxText: { title: 18, subtitle: 30, 'signal-kicker': 18, 'signal-label-behavior': 8, 'signal-label-transaction': 8, 'signal-label-review': 8, 'decision-count': 8, 'decision-claim': 12, 'decision-copy': 24, 'decision-action': 24 },
    tracks: ['signals:7', 'decision:5'], gap: .34,
    peerGroups: { 'opener-signal-labels': ['signal-label-behavior', 'signal-label-transaction', 'signal-label-review'], 'opener-signal-tracks': ['signal-track-behavior', 'signal-track-transaction', 'signal-track-review'] },
    peerModes: { 'opener-signal-labels': 'geometry', 'opener-signal-tracks': 'style' },
    allowed: ['text', 'shape', 'icon', 'annotation', 'connector'], fallback: 'reject',
    content: {
      title: '让经营信号进入同一个判断', subtitle: '开场 / 把散落指标收束为一条可执行的增长判断',
      claim: '一个判断，驱动增长', body: '三类信号汇入一个判断', action: '下一步 / 高频场景验证',
    },
    bindings: [
      { id: 'title', slot: 'title', primitive: 'text', textKey: 'title', fontPt: 35, accessibleName: '页面标题' },
      { id: 'subtitle', slot: 'subtitle', primitive: 'text', textKey: 'subtitle', fontPt: 24, accessibleName: '页面小节' },
      { id: 'signal-marker', slot: 'signal-marker', primitive: 'icon', accessibleName: '经营信号方向标记', iconRole: 'signal-direction', asset: R10_TABLER_CHART_LINE_ASSET },
      { id: 'signal-kicker', slot: 'signal-kicker', primitive: 'annotation', text: '三类经营信号', fontPt: 16, accessibleName: '三条经营信号输入轨迹' },
      { id: 'signal-label-behavior', slot: 'signal-label-behavior', primitive: 'text', text: '01  行为信号', fontPt: 16, peerGroup: 'opener-signal-labels', accessibleName: '第一类输入：行为信号' },
      { id: 'signal-label-transaction', slot: 'signal-label-transaction', primitive: 'text', text: '02  交易信号', fontPt: 16, peerGroup: 'opener-signal-labels', accessibleName: '第二类输入：交易信号' },
      { id: 'signal-label-review', slot: 'signal-label-review', primitive: 'text', text: '03  复盘信号', fontPt: 16, peerGroup: 'opener-signal-labels', accessibleName: '第三类输入：复盘信号' },
      { id: 'signal-track-behavior', slot: 'signal-track-behavior', primitive: 'connector', peerGroup: 'opener-signal-tracks', lineDirection: 'down', strokePt: 1.6, strokeColor: '38BDF8', accessibleName: '行为信号收束轨迹', z: 0 },
      { id: 'signal-track-transaction', slot: 'signal-track-transaction', primitive: 'connector', peerGroup: 'opener-signal-tracks', lineDirection: 'horizontal', strokePt: 1.6, strokeColor: '38BDF8', accessibleName: '交易信号收束轨迹', z: 0 },
      { id: 'signal-track-review', slot: 'signal-track-review', primitive: 'connector', peerGroup: 'opener-signal-tracks', lineDirection: 'up', strokePt: 1.6, strokeColor: '38BDF8', accessibleName: '复盘信号收束轨迹', z: 0 },
      { id: 'decision-plane', slot: 'decision-plane', primitive: 'shape', shapeRole: 'decision-plane', accessibleName: '三类信号汇入的蓝色决策面', z: 1 },
      { id: 'decision-count', slot: 'decision-count', primitive: 'text', text: '03 → 01', fontPt: 40, accessibleName: '三类信号收束为一个判断', z: 2 },
      { id: 'decision-claim', slot: 'decision-claim', primitive: 'text', textKey: 'claim', fontPt: 24, accessibleName: '核心判断：一个判断驱动增长', z: 2 },
      { id: 'decision-copy', slot: 'decision-copy', primitive: 'text', textKey: 'body', fontPt: 16, accessibleName: '收束说明', z: 2 },
      { id: 'decision-action', slot: 'decision-action', primitive: 'annotation', textKey: 'action', fontPt: 16, accessibleName: '下一步行动', z: 2 },
    ],
    readingPath: ['signal-label-behavior', 'signal-track-behavior', 'signal-label-transaction', 'signal-track-transaction', 'signal-label-review', 'signal-track-review', 'decision-plane', 'decision-count', 'decision-claim', 'decision-action'],
    allowedIntersections: [
      ['signal-track-behavior', 'signal-track-transaction'], ['signal-track-transaction', 'signal-track-review'],
      ['signal-track-behavior', 'decision-plane'], ['signal-track-transaction', 'decision-plane'], ['signal-track-review', 'decision-plane'],
      ['decision-plane', 'decision-count'], ['decision-plane', 'decision-claim'], ['decision-plane', 'decision-copy'], ['decision-plane', 'decision-action'],
    ],
  },
  comparison: {
    id: 'comparison', communicationJob: '用同一比较轴让可复用性的取舍一眼可见', acceptedEvidence: '三个显式 A/B 比较行与结论到行动关系',
    requiredSlots: ['title', 'subtitle', 'comparison-axis', 'option-a-head', 'option-b-head', 'option-b-rail', 'row-one', 'option-a-row-one', 'option-b-row-one', 'row-one-rule', 'row-two', 'option-a-row-two', 'option-b-row-two', 'row-two-rule', 'row-three', 'option-a-row-three', 'option-b-row-three', 'row-three-rule', 'takeaway', 'takeaway-copy', 'comparison-disclaimer'], optionalSlots: [],
    maxText: { title: 18, subtitle: 30, 'comparison-axis': 8, 'option-a-head': 12, 'option-b-head': 12, 'row-one': 8, 'row-two': 8, 'row-three': 8, 'option-a-row-one': 16, 'option-a-row-two': 16, 'option-a-row-three': 16, 'option-b-row-one': 16, 'option-b-row-two': 16, 'option-b-row-three': 16, 'takeaway-copy': 36, 'comparison-disclaimer': 38 },
    tracks: ['axis:2', 'option-a:4', 'option-b:4', 'takeaway:2'], gap: .28,
    peerGroups: { 'comparison-row-labels': ['row-one', 'row-two', 'row-three'], 'comparison-a-values': ['a1', 'a2', 'a3'], 'comparison-b-values': ['b1', 'b2', 'b3'] },
    allowed: ['text', 'shape', 'annotation'], fallback: 'reject',
    content: { title: '把两种做法放在同一把尺子上', subtitle: '对比 / 先看到差异，再决定是否沉淀为团队能力' },
    bindings: [
      { id: 'title', slot: 'title', primitive: 'text', textKey: 'title', fontPt: 35, accessibleName: '页面标题' },
      { id: 'subtitle', slot: 'subtitle', primitive: 'text', textKey: 'subtitle', fontPt: 24, accessibleName: '页面小节' },
      { id: 'comparison-axis', slot: 'comparison-axis', primitive: 'annotation', text: '比较维度', fontPt: 16, accessibleName: '比较维度' },
      { id: 'a-head', slot: 'option-a-head', primitive: 'text', text: '一次性制作', fontPt: 24, accessibleName: '方案A：一次性制作' },
      { id: 'b-head', slot: 'option-b-head', primitive: 'text', text: '可复用系统', fontPt: 24, accessibleName: '方案B：可复用系统' },
      { id: 'b-rail', slot: 'option-b-rail', primitive: 'shape', accessibleName: '推荐方案的连续证据轴', z: 1 },
      { id: 'row-one', slot: 'row-one', primitive: 'annotation', text: '判断依据', fontPt: 16, peerGroup: 'comparison-row-labels', accessibleName: '比较行：判断依据' },
      { id: 'a1', slot: 'option-a-row-one', primitive: 'text', text: '经验留在个人', fontPt: 16, peerGroup: 'comparison-a-values', accessibleName: '一次性制作：经验留在个人' },
      { id: 'b1', slot: 'option-b-row-one', primitive: 'text', text: '规则进入团队', fontPt: 16, peerGroup: 'comparison-b-values', accessibleName: '可复用系统：规则进入团队' },
      { id: 'rule-one', slot: 'row-one-rule', primitive: 'shape', accessibleName: '第一比较行基线', z: 1 },
      { id: 'row-two', slot: 'row-two', primitive: 'annotation', text: '交付速度', fontPt: 16, peerGroup: 'comparison-row-labels', accessibleName: '比较行：交付速度' },
      { id: 'a2', slot: 'option-a-row-two', primitive: 'text', text: '每次重新判断', fontPt: 16, peerGroup: 'comparison-a-values', accessibleName: '一次性制作：每次重新判断' },
      { id: 'b2', slot: 'option-b-row-two', primitive: 'text', text: '高频模块直接调用', fontPt: 16, peerGroup: 'comparison-b-values', accessibleName: '可复用系统：高频模块直接调用' },
      { id: 'rule-two', slot: 'row-two-rule', primitive: 'shape', accessibleName: '第二比较行基线', z: 1 },
      { id: 'row-three', slot: 'row-three', primitive: 'annotation', text: '质量复盘', fontPt: 16, peerGroup: 'comparison-row-labels', accessibleName: '比较行：质量复盘' },
      { id: 'a3', slot: 'option-a-row-three', primitive: 'text', text: '难以追溯', fontPt: 16, peerGroup: 'comparison-a-values', accessibleName: '一次性制作：难以追溯' },
      { id: 'b3', slot: 'option-b-row-three', primitive: 'text', text: '可审阅、可校正', fontPt: 16, peerGroup: 'comparison-b-values', accessibleName: '可复用系统：可审阅、可校正' },
      { id: 'rule-three', slot: 'row-three-rule', primitive: 'shape', accessibleName: '第三比较行基线', z: 1 },
      { id: 'takeaway-band', slot: 'takeaway', primitive: 'shape', accessibleName: '结论带', z: 1 },
      { id: 'takeaway', slot: 'takeaway-copy', primitive: 'text', text: '结论：当场景重复出现时，优先投资可复用系统。', fontPt: 16, accessibleName: '结论到行动：优先投资可复用系统', z: 2 },
      { id: 'comparison-disclaimer', slot: 'comparison-disclaimer', primitive: 'annotation', text: '示意对比：用于说明取舍逻辑，不代表真实业务事实。', fontPt: 16, accessibleName: '比较页示意数据声明' },
    ],
  },
  'capability-matrix': {
    id: 'capability-matrix', communicationJob: '以可编辑证据矩阵决定优先投入', acceptedEvidence: '带行列语义、数值、频率和示意声明的原生矩阵',
    requiredSlots: ['title', 'subtitle', 'matrix-evidence', 'matrix-disclaimer', 'interpretation-head', 'interpretation-metric', 'interpretation-bar-track', 'interpretation-bar-value', 'interpretation-copy', 'interpretation-action'], optionalSlots: ['interpretation-rule'],
    maxText: { title: 22, subtitle: 34, 'matrix-disclaimer': 40, 'interpretation-head': 26, 'interpretation-metric': 6, 'interpretation-copy': 54, 'interpretation-action': 24 },
    tracks: ['evidence:8', 'interpretation:3'], gap: .42, peerGroups: {}, allowed: ['text', 'shape', 'table', 'annotation'], fallback: 'reject',
    content: { title: '能力矩阵，把投入与结果放进同一张证据表', subtitle: '文本展示 / 用可编辑矩阵判断优先投入，而不是用装饰图形替代证据' }, matrix,
    bindings: [
      { id: 'title', slot: 'title', primitive: 'text', textKey: 'title', fontPt: 35, accessibleName: '页面标题' },
      { id: 'subtitle', slot: 'subtitle', primitive: 'text', textKey: 'subtitle', fontPt: 24, accessibleName: '页面小节' },
      { id: 'matrix', slot: 'matrix-evidence', primitive: 'table', accessibleName: matrix.accessibleName, z: 1 },
      { id: 'matrix-note', slot: 'matrix-disclaimer', primitive: 'annotation', text: matrix.disclaimer, fontPt: 16, accessibleName: '示意数据声明' },
      { id: 'interpretation-rule', slot: 'interpretation-rule', primitive: 'shape', accessibleName: '解释区分隔线', z: 1 },
      { id: 'interpretation-head', slot: 'interpretation-head', primitive: 'text', text: '优先投资已验证、可复用、可复盘的能力', fontPt: 24, accessibleName: '解释结论' },
      { id: 'interpretation-metric', slot: 'interpretation-metric', primitive: 'text', text: '72%', fontPt: 35, accessibleName: '关键证据：72%调用覆盖' },
      { id: 'interpretation-bar-track', slot: 'interpretation-bar-track', primitive: 'shape', accessibleName: '调用覆盖基准条', z: 1 },
      { id: 'interpretation-bar-value', slot: 'interpretation-bar-value', primitive: 'shape', accessibleName: '72%调用覆盖证据条', z: 2 },
      { id: 'interpretation-copy', slot: 'interpretation-copy', primitive: 'text', text: '72% 覆盖：下一步先补齐反馈闭环。', fontPt: 16, accessibleName: '证据解释' },
      { id: 'interpretation-action', slot: 'interpretation-action', primitive: 'annotation', text: '行动：补齐复盘信号', fontPt: 16, accessibleName: '下一步行动' },
    ],
  },
};

/** Final absolute geometry exists only here, after a blueprint has selected named slots. */
function resolveSlot(blueprint: R10BlueprintId, slot: string): R10Rect {
  const common: Record<string, R10Rect> = { title: span(0, 12, .72, .78), subtitle: span(0, 12, 1.76, .38) };
  const slots: Record<R10BlueprintId, Record<string, R10Rect>> = {
    opener: {
      'signal-marker': rect(.78, 2.60, .30, .30), 'signal-kicker': rect(1.18, 2.62, 2.80, .25),
      'signal-label-behavior': rect(.78, 3.28, 1.78, .30), 'signal-label-transaction': rect(.78, 4.29, 1.78, .30), 'signal-label-review': rect(.78, 5.30, 1.78, .30),
      'signal-track-behavior': rect(2.72, 3.45, 5.68, 1.05), 'signal-track-transaction': rect(2.72, 4.49, 5.68, .02), 'signal-track-review': rect(2.72, 4.50, 5.68, 1.05),
      'decision-plane': rect(7.92, 2.68, 4.70, 3.92), 'decision-count': rect(8.92, 3.16, 3.60, .70),
      'decision-claim': rect(8.92, 4.12, 3.25, .45), 'decision-copy': rect(8.92, 5.02, 2.81, .52), 'decision-action': rect(8.92, 5.82, 2.81, .48),
    },
    comparison: {
      'comparison-axis': span(0, 2, 3.02, .30), 'option-a-head': span(2, 4, 3.02, .34), 'option-b-head': rect(7.00, 3.02, 3.20, .34), 'option-b-rail': rect(6.76, 3.00, .08, 2.62),
      'row-one': span(0, 2, 3.78, .28), 'option-a-row-one': span(2, 4, 3.78, .28), 'option-b-row-one': rect(7.00, 3.78, 3.20, .28), 'row-one-rule': rect(.78, 4.22, 9.78, .02),
      'row-two': span(0, 2, 4.54, .28), 'option-a-row-two': span(2, 4, 4.54, .28), 'option-b-row-two': rect(7.00, 4.54, 3.20, .28), 'row-two-rule': rect(.78, 4.98, 9.78, .02),
      'row-three': span(0, 2, 5.30, .28), 'option-a-row-three': span(2, 4, 5.30, .28), 'option-b-row-three': rect(7.00, 5.30, 3.20, .28), 'row-three-rule': rect(.78, 5.74, 9.78, .02),
      takeaway: span(0, 11, 6.14, .66), 'takeaway-copy': rect(1.10, 6.34, 10.60, .24),
      'comparison-disclaimer': span(0, 11, 6.98, .24),
    },
    'capability-matrix': {
      'matrix-evidence': span(0, 8, 2.68, 3.72), 'matrix-disclaimer': span(0, 8, 6.64, .24),
      'interpretation-rule': span(9, 3, 2.72, .10), 'interpretation': span(9, 3, 3.12, 3.12), 'interpretation-head': span(9, 3, 3.12, 1.10),
      'interpretation-metric': span(9, 3, 4.36, .50), 'interpretation-bar-track': span(9, 3, 5.06, .12), 'interpretation-bar-value': rect(span(9, 3, 5.06, .12).x, 5.06, span(9, 3, 5.06, .12).w * .72, .12),
      'interpretation-copy': span(9, 3, 5.40, .62), 'interpretation-action': span(9, 3, 6.20, .28),
    },
  };
  const value = common[slot] ?? slots[blueprint][slot];
  if (!value) throw new Error(`unknown r10 slot ${blueprint}/${slot}`);
  return value;
}

function textFits(value: string, bounds: R10Rect, fontPt: number): boolean {
  const chars = Math.max(5, Math.floor(bounds.w * 72 / (fontPt * .92)));
  const lines = Math.ceil([...value].length / chars);
  const maxLines = Math.max(1, Math.floor(bounds.h * 72 / (fontPt * 1.35)));
  return lines <= maxLines;
}
const overlaps = (a: R10Rect, b: R10Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const allowedOverlap = (a: R10Item, b: R10Item) =>
  a.slot === 'interpretation-bar-track' && b.slot === 'interpretation-bar-value'
  || b.slot === 'interpretation-bar-track' && a.slot === 'interpretation-bar-value'
  || a.slot === 'option-b-rail' && b.slot.endsWith('-rule')
  || b.slot === 'option-b-rail' && a.slot.endsWith('-rule')
  || a.slot === 'takeaway' && b.slot === 'takeaway-copy'
  || b.slot === 'takeaway' && a.slot === 'takeaway-copy';

export function resolveR10Blueprint(id: R10BlueprintId): R10Ledger {
  const blueprint = BLUEPRINTS[id];
  const items = blueprint.bindings.map((binding, index): R10Item => ({
    id: binding.id, slot: binding.slot, primitive: binding.primitive, rect: resolveSlot(id, binding.slot),
    text: binding.textKey ? blueprint.content[binding.textKey] : binding.text, fontPt: binding.fontPt,
    peerGroup: binding.peerGroup, accessibleName: binding.accessibleName, z: binding.z ?? 2,
    iconRole: binding.iconRole, asset: binding.asset, lineDirection: binding.lineDirection,
    strokePt: binding.strokePt, strokeColor: binding.strokeColor, shapeRole: binding.shapeRole,
  }));
  return {
    blueprint: id, grid: 'twelve-column', tracks: blueprint.tracks, gap: blueprint.gap, items, matrix: blueprint.matrix,
    ...(blueprint.readingPath ? { readingPath: blueprint.readingPath } : {}),
    ...(blueprint.allowedIntersections ? { allowedIntersections: blueprint.allowedIntersections } : {}),
  };
}
export const createR10Ledger = resolveR10Blueprint;

/** Focused diagnostics for production bindings. The fixture geometry is already
 * admitted, so callers can report the exact copy slot instead of guessing at
 * font sizes or truncating audience content. */
export function getR10LedgerCopySafetyIssues(ledger: R10Ledger): string[] {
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

/** Shared resolver admission: bounds, typing, slots, copy capacity, peers, collisions. */
export function hasSafeR10Ledger(ledger: R10Ledger): boolean {
  const blueprint = BLUEPRINTS[ledger.blueprint];
  const declaredSlots = new Set([...blueprint.requiredSlots, ...blueprint.optionalSlots, 'interpretation-rule']);
  if (!blueprint || ledger.items.length !== blueprint.bindings.length || !blueprint.requiredSlots.every(slot => ledger.items.some(item => item.slot === slot)) || !ledger.items.every(item => declaredSlots.has(item.slot) && blueprint.allowed.includes(item.primitive))) return false;
  if (!ledger.items.every(item => item.rect.x >= 0 && item.rect.y >= 0 && item.rect.w > 0 && item.rect.h > 0 && item.rect.x + item.rect.w <= CANVAS.w && item.rect.y + item.rect.h <= CANVAS.h && !!item.slot && !!item.accessibleName)) return false;
  if (!ledger.items.filter(item => item.primitive === 'text' || item.primitive === 'annotation').every(item => !!item.text && !!item.fontPt && item.fontPt >= 16 && textFits(item.text!, item.rect, item.fontPt!))) return false;
  if (!ledger.items.filter(item => item.text).every(item => typeof blueprint.maxText[item.slot] === 'number' && [...item.text!].length <= blueprint.maxText[item.slot]!)) return false;
  if (!ledger.items.filter(item => item.slot === 'title').every(item => item.fontPt === 35) || !ledger.items.filter(item => item.slot === 'subtitle' || item.fontPt === 24).every(item => (item.fontPt ?? 24) >= 24)) return false;
  for (const [group, slots] of Object.entries(blueprint.peerGroups)) { const peers = slots.map(slot => ledger.items.find(item => item.id === slot)); if (peers.some(item => !item)) return false; const [first] = peers; const mode = blueprint.peerModes?.[group] ?? 'geometry'; if (mode === 'geometry' && !peers.every(item => item!.rect.w === first!.rect.w && item!.rect.h === first!.rect.h)) return false; if (mode === 'style' && !peers.every(item => item!.primitive === first!.primitive && item!.strokePt === first!.strokePt && item!.strokeColor === first!.strokeColor)) return false; }
  const namedIntersections = new Set((ledger.allowedIntersections ?? []).flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
  if ((ledger.allowedIntersections ?? []).some(([a, b]) => !ledger.items.some(item => item.id === a) || !ledger.items.some(item => item.id === b))) return false;
  for (let a = 0; a < ledger.items.length; a += 1) for (let b = a + 1; b < ledger.items.length; b += 1) { const left = ledger.items[a]!; const right = ledger.items[b]!; if (overlaps(left.rect, right.rect) && !allowedOverlap(left, right) && !namedIntersections.has(`${left.id}|${right.id}`)) return false; }
  if (ledger.readingPath && (new Set(ledger.readingPath).size !== ledger.readingPath.length || !ledger.readingPath.every(id => ledger.items.some(item => item.id === id)))) return false;
  if (!isSafeR10Svg(R10_TABLER_CHART_LINE_SVG) || !ledger.items.filter(item => item.primitive === 'icon').every(item => item.asset === R10_TABLER_CHART_LINE_ASSET && item.iconRole === 'signal-direction')) return false;
  if (ledger.matrix) { if (ledger.matrix.headers.length < 2 || ledger.matrix.rows.length < 2 || !ledger.matrix.rows.every(row => row.length === ledger.matrix!.headers.length) || !/(?:示意数据|Structure count)/.test(ledger.matrix.disclaimer) || ledger.matrix.ordering.length !== ledger.matrix.rows.length) return false; }
  return true;
}

export function createCleanGeometricR10Spec(): SlideSpec {
  const ledgers = R10_BLUEPRINT_IDS.map(createR10Ledger);
  return {
    title: '淘龙 / Clean Geometric Visual Kernel', language: 'zh-CN', scenario: 'pitch', templatePack: templatePackFor('pitch', 'zh-CN'),
    theme: { id: 'investor-dark', style: 'clean geometric', primaryColor: '0B5FFF', accentColor: '38BDF8', backgroundColor: 'FFFFFF', textColor: '10213E', fontFamily: 'Aptos' },
    designCompiler: { brief: { version: 'm5', audience: 'business decision makers', scenario: 'clean geometric visual kernel r10', language: 'zh-CN', visualGoal: 'three typed layout blueprints', contentPolicy: 'illustrative-benchmark' }, narrative: { premise: 'r10 kernel', rhythm: [] }, pages: [] },
    slides: ledgers.map(ledger => ({ type: ledger.blueprint === 'comparison' ? 'comparison' : ledger.blueprint === 'capability-matrix' ? 'matrix' : 'cover', title: ledger.items.find(item => item.slot === 'title')!.text!, subtitle: ledger.items.find(item => item.slot === 'subtitle')!.text! })),
  };
}
export const isCleanGeometricR10 = (spec: SlideSpec): boolean => spec.designCompiler?.brief.scenario === 'clean geometric visual kernel r10' && spec.slides.length === 3 && R10_BLUEPRINT_IDS.every(id => hasSafeR10Ledger(createR10Ledger(id)));

import type { CustomerVisualSystemId, DeckScenario, PptLanguage } from './types.js';

const DARK_INK = '172033';
const MUTED = '667085';

export interface ScenarioVisualSystem {
  primary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  dark: string;
  line: string;
  muted: string;
  styleZh: string;
  styleEn: string;
}

/**
 * M5's style registry is deliberately separate from ScenarioVisualSystem.
 * The latter remains a compatibility palette selected by business scenario;
 * it is not a claim that all scenarios are full visual systems.
 */
export interface VisualSystemDefinition {
  id: 'executive-editorial' | 'clean-geometric' | 'playful-consumer';
  status: 'renderable' | 'unavailable';
  tokens: { type: string; colors: readonly string[]; shapes: string; charts: string; assets: string };
  supportedTracks: readonly ('showcase' | 'text' | 'text-display')[];
  supportedCompositions: readonly string[];
  fallbackId: 'executive-editorial' | 'clean-geometric';
}

export const VISUAL_SYSTEM_REGISTRY: Readonly<Record<VisualSystemDefinition['id'], VisualSystemDefinition>> = {
  'executive-editorial': { id: 'executive-editorial', status: 'renderable', tokens: { type: 'editorial local tokens', colors: ['102A28', 'FCFBF7', 'C6EB63'], shapes: 'editorial rules and restrained anchors', charts: 'native evidence chains', assets: 'recorded local fixtures only' }, supportedTracks: ['showcase', 'text', 'text-display'], supportedCompositions: ['photo-overlay-hero', 'editorial-opening', 'decision-editorial-split', 'data-narrative', 'comparison-asymmetric-bento', 'case-bento', 'process-evidence-rail', 'staged-roadmap', 'photo-insight-split', 'restrained-closing'], fallbackId: 'executive-editorial' },
  'clean-geometric': { id: 'clean-geometric', status: 'renderable', tokens: { type: 'sans-serif 35/24/16pt minimum', colors: ['0B5FFF', 'EAF2FF', '10213E', 'FFFFFF'], shapes: 'native modular rectangles and lines', charts: 'native bars and signal geometry', assets: 'native original geometry only' }, supportedTracks: ['showcase', 'text', 'text-display'], supportedCompositions: ['cover', 'opener', 'conclusion', 'data', 'process', 'comparison', 'roadmap', 'capability-matrix', 'synthesis', 'closing'], fallbackId: 'executive-editorial' },
  'playful-consumer': { id: 'playful-consumer', status: 'unavailable', tokens: { type: 'future capability', colors: [], shapes: 'future capability', charts: 'future capability', assets: 'future capability' }, supportedTracks: [], supportedCompositions: [], fallbackId: 'clean-geometric' },
};

export const DEFAULT_CUSTOMER_VISUAL_SYSTEM_ID: CustomerVisualSystemId = 'clean-geometric';

/** The single compatibility boundary for an omitted customer selection. */
export function resolveCustomerVisualSystemId(value: unknown): CustomerVisualSystemId {
  if (value === undefined || value === null || value === '') return DEFAULT_CUSTOMER_VISUAL_SYSTEM_ID;
  if (value === 'clean-geometric' || value === 'executive-editorial') return value;
  throw new Error('Unsupported visualSystemId. Choose clean-geometric or executive-editorial.');
}

/** Resolves unavailable/future styles before rendering; never invents a renderer. */
export function visualSystemDefinitionFor(id: VisualSystemDefinition['id']): VisualSystemDefinition {
  const system = VISUAL_SYSTEM_REGISTRY[id];
  return system.status === 'renderable' ? system : VISUAL_SYSTEM_REGISTRY[system.fallbackId];
}

export function visualSystemFor(scenario: DeckScenario, language: PptLanguage): ScenarioVisualSystem {
  const systems: Record<DeckScenario, ScenarioVisualSystem> = {
    pitch: {
      primary: 'F97316',
      accent: 'FDBA74',
      background: 'FFF7ED',
      surface: 'FFFFFF',
      text: DARK_INK,
      dark: '111827',
      line: 'FED7AA',
      muted: MUTED,
      styleZh: '\u8d44\u672c\u6a59\u9ed1',
      styleEn: 'capital orange dark',
    },
    annual: {
      primary: '2563EB',
      accent: '38BDF8',
      background: 'F8FAFC',
      surface: 'FFFFFF',
      text: '172554',
      dark: '0F172A',
      line: 'BFDBFE',
      muted: '64748B',
      styleZh: '\u7ecf\u8425\u84dd\u767d',
      styleEn: 'operating blue white',
    },
    launch: {
      primary: 'E11D48',
      accent: 'F59E0B',
      background: 'FFF1F2',
      surface: 'FFFFFF',
      text: '1F2937',
      dark: '1F1020',
      line: 'FDA4AF',
      muted: '6B7280',
      styleZh: '\u53d1\u5e03\u4f1a\u73ab\u7ea2',
      styleEn: 'launch rose stage',
    },
    training: {
      primary: '0F766E',
      accent: '99F6E4',
      background: 'F0FDFA',
      surface: 'FFFFFF',
      text: '134E4A',
      dark: '0F2F2B',
      line: '99F6E4',
      muted: '5B7773',
      styleZh: '\u5b66\u4e60\u6e05\u723d',
      styleEn: 'learning fresh',
    },
    franchise: {
      primary: 'D97706',
      accent: 'FCD34D',
      background: 'FFFBEB',
      surface: 'FFFFFF',
      text: '2F2416',
      dark: '24180B',
      line: 'FDE68A',
      muted: '7C6A4A',
      styleZh: '\u5546\u4e1a\u91d1\u8272',
      styleEn: 'commercial gold',
    },
    product: {
      primary: '4F46E5',
      accent: 'A5B4FC',
      background: 'EEF2FF',
      surface: 'FFFFFF',
      text: '1E1B4B',
      dark: '17153A',
      line: 'C7D2FE',
      muted: '6366A0',
      styleZh: '\u4ea7\u54c1\u7cfb\u7edf\u84dd\u7d2b',
      styleEn: 'product system indigo',
    },
    finance: {
      primary: '0F766E',
      accent: 'F59E0B',
      background: 'F8FAFC',
      surface: 'FFFFFF',
      text: '102A43',
      dark: '0B1220',
      line: 'A7F3D0',
      muted: '52616B',
      styleZh: '\u8d22\u52a1\u4eea\u8868\u76d8',
      styleEn: 'finance dashboard',
    },
    healthcare: {
      primary: '2563EB',
      accent: '06B6D4',
      background: 'F8FBFF',
      surface: 'FFFFFF',
      text: '12314A',
      dark: '0F2742',
      line: 'BAE6FD',
      muted: '5B7083',
      styleZh: '\u533b\u7597\u53ef\u4fe1\u84dd',
      styleEn: 'healthcare trust blue',
    },
    government: {
      primary: '1D4ED8',
      accent: 'B45309',
      background: 'F8FAFC',
      surface: 'FFFFFF',
      text: '172554',
      dark: '111C35',
      line: 'CBD5E1',
      muted: '64748B',
      styleZh: '\u653f\u52a1\u6587\u4ef6\u84dd',
      styleEn: 'civic document blue',
    },
    event: {
      primary: 'E11D48',
      accent: 'F59E0B',
      background: 'FFF7ED',
      surface: 'FFFFFF',
      text: '25151C',
      dark: '23111C',
      line: 'FDBA74',
      muted: '7C5C53',
      styleZh: '\u6d3b\u52a8\u73b0\u573a\u611f',
      styleEn: 'event stage energy',
    },
    brand: {
      primary: 'F97316',
      accent: 'FED7AA',
      background: 'FFF7ED',
      surface: 'FFFFFF',
      text: DARK_INK,
      dark: '172033',
      line: 'FED7AA',
      muted: MUTED,
      styleZh: '\u54c1\u724c\u5de5\u4f5c\u5ba4',
      styleEn: 'brand studio',
    },
  };
  const system = systems[scenario];
  return { ...system, styleZh: language === 'zh-CN' ? system.styleZh : system.styleEn };
}

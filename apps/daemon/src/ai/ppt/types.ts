export type PptLanguage = 'zh-CN' | 'en-US';

export type DeckScenario =
  | 'pitch'
  | 'annual'
  | 'launch'
  | 'training'
  | 'franchise'
  | 'product'
  | 'finance'
  | 'healthcare'
  | 'government'
  | 'event'
  | 'brand';

export type DeckThemeId =
  | 'tech-orange-dark'
  | 'minimal-orange'
  | 'investor-dark'
  | 'education-fresh'
  | 'enterprise-stable'
  | 'launch-show';

export type TemplatePackId =
  | 'capital-story'
  | 'operations-review'
  | 'launch-stage'
  | 'learning-workshop'
  | 'partner-growth'
  | 'product-system'
  | 'finance-control'
  | 'healthcare-trust'
  | 'civic-program'
  | 'event-command'
  | 'brand-studio';

export type DeckCompositionProfile =
  | 'investor-cinema'
  | 'operating-report'
  | 'launch-keynote'
  | 'learning-playbook'
  | 'partner-board'
  | 'product-system';

export type SlideType =
  | 'cover'
  | 'agenda'
  | 'section'
  | 'content'
  | 'big-number'
  | 'chart'
  | 'comparison'
  | 'timeline'
  | 'matrix'
  | 'process'
  | 'case-study'
  | 'roadmap'
  | 'quote'
  | 'closing';

export interface ChartSpec {
  title: string;
  labels: string[];
  values: number[];
}

export interface MetricSpec {
  label: string;
  value: string;
  note?: string;
}

export interface SlideContentStrategy {
  role: string;
  decisionQuestion: string;
  message: string;
  evidence: string;
  takeaway: string;
}

export interface SlideSpecSlide {
  type: SlideType;
  title: string;
  subtitle?: string;
  bullets?: string[];
  chart?: ChartSpec;
  metrics?: MetricSpec[];
  speakerNotes?: string;
  visualIntent?: string;
  contentStrategy?: SlideContentStrategy;
}

export interface TemplatePackSpec {
  id: TemplatePackId;
  name: string;
  rhythm: string;
  proofPattern: string;
  preferredTypes: SlideType[];
}

export interface SlideSpec {
  title: string;
  language: PptLanguage;
  scenario: DeckScenario;
  templatePack: TemplatePackSpec;
  theme: {
    id: DeckThemeId;
    style: string;
    primaryColor: string;
    accentColor: string;
    backgroundColor: string;
    textColor: string;
    fontFamily: string;
  };
  slides: SlideSpecSlide[];
}

export interface PptAgentDelivery {
  spec: SlideSpec;
  pptxBuffer: Buffer;
  previewHtml: string;
  baseFileName: string;
  responseLanguage: PptLanguage;
  message: string;
  modelEnhanced: boolean;
  checks: {
    slideCount: number;
    layoutVariety: number;
    designComplexity: number;
    visualPolishScore: number;
    visualRichnessScore: number;
    visualUsabilityScore: number;
    templateFitScore: number;
    narrativeQualityScore: number;
    contentDensityScore: number;
    scenarioFitScore: number;
    visualSignatureScore: number;
    previewVisualBlocks: number;
    duplicateTitleCount: number;
    genericPlaceholderCount: number;
    slidesWithSpeakerNotes: number;
    structuredVisualSlides: number;
    pptxBytes: number;
    previewBytes: number;
  };
}

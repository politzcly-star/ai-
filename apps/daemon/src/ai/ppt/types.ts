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

/** Text-led editorial copy; deliberately distinct from a bullet list. */
export interface EditorialTextSpec {
  body: string;
  pullQuote: string;
  marginalia: string;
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
  editorialText?: EditorialTextSpec;
  contentStrategy?: SlideContentStrategy;
  /** Planner-owned semantic copy only; visual geometry remains owned by the selected visual system. */
  evidenceUnits?: Array<Omit<EvidenceUnit, 'visual'>>;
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
  /**
   * Optional V2 design plan. Its absence deliberately keeps the legacy
   * SlideSpec planner and renderer on their existing path.
   */
  designCompiler?: DesignCompilerPlan;
  /** M6 customer selection. Absent only on accepted deterministic fixtures. */
  visualSystemId?: CustomerVisualSystemId;
}

export type DesignStyleId = 'executive-editorial' | 'clean-geometric' | 'playful-consumer';
export type CustomerVisualSystemId = 'clean-geometric' | 'executive-editorial';
export type DesignPageRole =
  | 'hero-cover'
  | 'narrative-opening'
  | 'narrative-core-claim'
  | 'data-evidence'
  | 'comparison'
  | 'capability-matrix'
  | 'process-architecture'
  | 'roadmap'
  | 'visual-synthesis'
  | 'closing';

export interface DesignBrief {
  version: 'v2' | 'v3' | 'v4' | 'm5';
  audience: string;
  scenario: string;
  language: PptLanguage;
  visualGoal: string;
  contentPolicy: 'illustrative-benchmark';
}

export interface DeckNarrative {
  premise: string;
  rhythm: Array<{ role: DesignPageRole; tone: 'dark' | 'light' | 'ink' }>;
}

export interface Wireframe {
  id: string;
  readingOrder: string[];
  focalPoint: string;
  density: 'airy' | 'balanced' | 'restrained';
  nativeZones: string[];
  svgZones: string[];
  /**
   * V2-B declares these explicitly so the compiler can reject a run of
   * materially identical compositions before either render target is chosen.
   * Older plans intentionally omit them and stay on their existing path.
   */
  visualFamily?: string;
  structureSignature?: string;
}

export interface ArtDirection {
  styleId: DesignStyleId;
  styleVersion: 'v2-a' | 'v2-b' | 'v2-b2' | 'v2-c' | 'v3' | 'v4';
  tokenSet: 'executive-editorial-v1';
  motif: string;
  typeSystem: string;
}

/**
 * A future prompt analyser can populate this seam without owning rendering.
 * V2-B2 ships only a deterministic, explicitly illustrative fixture.
 */
export interface ContentBrief {
  source: 'deterministic-illustrative-fixture' | 'future-prompt-analyser';
  topic: string;
  audience: string;
  decision: string;
}

export interface ArgumentMap {
  claim: string;
  evidence: string[];
  action: string;
}

/** One page-level relationship, not a generic UI card. */
export interface EvidenceUnit {
  id: string;
  claim: string;
  evidence: string;
  action: string;
  visual: 'prose' | 'metric' | 'comparison' | 'matrix' | 'process' | 'roadmap' | 'synthesis';
}

export interface AssetRequest {
  kind: 'native-shape-geometry' | 'local-photo' | 'local-svg';
  subject: string;
  /** `local-original` is reserved for geometry authored in this repository.
   * A downloaded fixture must carry its actual licensing provenance instead. */
  provenance: 'local-original' | 'local-licensed-photo' | 'pexels-license';
  externalFetch: false;
  /** Required when the request is backed by a local third-party fixture. */
  assetRef?: {
    manifestPath: string;
    sha256: string;
    sourcePage: string;
    license: string;
  };
}

export interface PageIntent {
  role: DesignPageRole;
  takeaway: string;
  visualStory: string;
  wireframe: Wireframe;
  artDirection: ArtDirection;
  /** Every rendered asset is recorded separately. `assetRequest` remains the
   * primary request for compatibility with the initial V2-A contract. */
  assetRequest: AssetRequest;
  assetRequests: AssetRequest[];
  /** V2-B2 content-density contract. Cover and closing deliberately omit it. */
  evidenceUnits?: EvidenceUnit[];
  /** V3 keeps the content-planning decision separate from the renderer.
   * It is deliberately fixture-only until a later, separately authorised
   * prompt-analysis boundary exists. */
  pageDesignBrief?: PageDesignBrief;
}

export type PresentationTrack = 'showcase' | 'text' | 'text-display';
export type V3Composition = 'decision-editorial-split' | 'comparison-asymmetric-bento' | 'process-evidence-rail' | 'photo-insight-split' | 'data-narrative' | 'case-bento' | 'photo-overlay-hero' | 'editorial-opening' | 'staged-roadmap' | 'restrained-closing';
export interface PageDesignBrief {
  audienceDecision: string;
  centralClaim: string;
  informationUnits: string[];
  relationship: 'parallel' | 'cause' | 'comparison' | 'progression' | 'layer';
  track: PresentationTrack;
  composition: V3Composition;
  visualAnchor: string;
  assetBrief: string;
}

export interface DesignCompilerPlan {
  brief: DesignBrief;
  narrative: DeckNarrative;
  pages: PageIntent[];
  contentBrief?: ContentBrief;
  argumentMap?: ArgumentMap;
}

export interface PptAgentDelivery {
  spec: SlideSpec;
  pptxBuffer: Buffer;
  previewHtml: string;
  baseFileName: string;
  responseLanguage: PptLanguage;
  message: string;
  modelEnhanced: boolean;
  plannerFallback: null | {
    phase: 'model_output';
    reason: 'planner_output_rejected';
  };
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

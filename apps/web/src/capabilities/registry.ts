import type { Dict } from '../i18n/types';
import type { ProjectKind } from '../types';

/**
 * Product-facing capability definitions only. This registry intentionally
 * contains no workflow, provider invocation, or route handling: modules own
 * those concerns while the shared creation UI only reads these declarations.
 */
export type CapabilityEntry =
  | 'prototype'
  | 'live-artifact'
  | 'deck'
  | 'template'
  | 'image'
  | 'video'
  | 'audio'
  | 'dashboard'
  | 'word'
  | 'other'
  | null;

export type CapabilityState = 'available' | 'beta' | 'planned' | 'disabled';

export interface CapabilityDefinition {
  id: string;
  /** UI entry, or null when the capability deliberately has no route yet. */
  entry: CapabilityEntry;
  projectKind: ProjectKind | null;
  intent?: string;
  executionCarrier: 'agent-workflow' | 'template-snapshot' | 'media-renderer' | 'unimplemented';
  artifactType: 'web-app' | 'presentation' | 'image' | 'video' | 'audio' | 'document' | 'dashboard' | 'none';
  state: CapabilityState;
  public: boolean;
  beta: boolean;
  labelKey: keyof Dict;
  titleKey: keyof Dict;
  /** Exact models with a backend renderer for this public capability. */
  modelIds?: readonly string[];
}

export const CAPABILITY_REGISTRY: readonly CapabilityDefinition[] = [
  {
    id: 'web-app-prototype',
    entry: 'prototype',
    projectKind: 'prototype',
    executionCarrier: 'agent-workflow',
    artifactType: 'web-app',
    state: 'available',
    public: true,
    beta: false,
    labelKey: 'newproj.tabPrototype',
    titleKey: 'newproj.titlePrototype',
  },
  {
    id: 'ppt',
    entry: 'deck',
    projectKind: 'deck',
    executionCarrier: 'agent-workflow',
    artifactType: 'presentation',
    state: 'available',
    public: true,
    beta: false,
    labelKey: 'newproj.tabDeck',
    titleKey: 'newproj.titleDeck',
  },
  {
    id: 'gpt-image-2',
    entry: 'image',
    projectKind: 'image',
    executionCarrier: 'media-renderer',
    artifactType: 'image',
    state: 'available',
    public: true,
    beta: false,
    labelKey: 'newproj.surfaceImage',
    titleKey: 'newproj.titleImage',
    modelIds: ['gpt-image-2'],
  },
  {
    id: 'template-snapshot',
    entry: 'template',
    projectKind: 'template',
    executionCarrier: 'template-snapshot',
    artifactType: 'web-app',
    state: 'available',
    public: true,
    beta: false,
    labelKey: 'newproj.tabTemplate',
    titleKey: 'newproj.titleTemplate',
  },
  {
    id: 'video-beta',
    entry: 'video',
    projectKind: 'video',
    executionCarrier: 'media-renderer',
    artifactType: 'video',
    state: 'beta',
    public: true,
    beta: true,
    labelKey: 'newproj.surfaceVideo',
    titleKey: 'newproj.titleVideo',
    modelIds: [
      'doubao-seedance-2-0-260128',
      'doubao-seedance-2-0-fast-260128',
      'doubao-seedance-1-0-pro-250528',
      'doubao-seedance-1-0-lite-i2v-250428',
      'doubao-seedance-1-0-lite-t2v-250428',
      'grok-imagine-video',
      'hyperframes-html',
    ],
  },
  {
    id: 'ai-narration-beta',
    entry: 'audio',
    projectKind: 'audio',
    executionCarrier: 'media-renderer',
    artifactType: 'audio',
    state: 'beta',
    public: true,
    beta: true,
    labelKey: 'newproj.surfaceAudio',
    titleKey: 'newproj.titleAudio',
    modelIds: ['gpt-4o-mini-tts', 'minimax-tts', 'fish-speech-2'],
  },
  {
    id: 'word',
    entry: 'word',
    projectKind: 'word',
    executionCarrier: 'agent-workflow',
    artifactType: 'document',
    state: 'available',
    public: true,
    beta: false,
    labelKey: 'newproj.tabOther',
    titleKey: 'newproj.titleOther',
  },
  {
    id: 'dashboard',
    entry: 'dashboard',
    projectKind: 'dashboard',
    intent: 'simulated-data',
    executionCarrier: 'agent-workflow',
    artifactType: 'dashboard',
    state: 'beta',
    public: true,
    beta: true,
    labelKey: 'newproj.tabOther',
    titleKey: 'newproj.titleOther',
  },
  // Legacy paths remain compatible for existing projects but are not public
  // creation choices. There is deliberately no new route or fallback here.
  {
    id: 'live-artifact-legacy',
    entry: 'live-artifact',
    projectKind: 'prototype',
    intent: 'live-artifact',
    executionCarrier: 'agent-workflow',
    artifactType: 'web-app',
    state: 'disabled',
    public: false,
    beta: false,
    labelKey: 'newproj.tabLiveArtifact',
    titleKey: 'newproj.titleLiveArtifact',
  },
  {
    id: 'freeform-legacy',
    entry: 'other',
    projectKind: 'other',
    executionCarrier: 'agent-workflow',
    artifactType: 'none',
    state: 'disabled',
    public: false,
    beta: false,
    labelKey: 'newproj.tabOther',
    titleKey: 'newproj.titleOther',
  },
];

export const PUBLIC_CREATION_CAPABILITIES = CAPABILITY_REGISTRY.filter(
  (capability) => capability.public && capability.entry != null && capability.state !== 'disabled',
);

export function capabilityForEntry(entry: Exclude<CapabilityEntry, null>): CapabilityDefinition | undefined {
  return CAPABILITY_REGISTRY.find((capability) => capability.entry === entry);
}

export function modelsForCapability<T extends { id: string }>(
  capabilityId: string,
  models: readonly T[],
): T[] {
  const allowed = CAPABILITY_REGISTRY.find((capability) => capability.id === capabilityId)?.modelIds;
  if (!allowed) return [];
  return models.filter((model) => allowed.includes(model.id));
}

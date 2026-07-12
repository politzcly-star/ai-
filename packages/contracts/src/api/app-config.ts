export interface AgentModelPrefs {
  model?: string;
  reasoning?: string;
}

export type AgentCliEnvPrefs = Record<string, Record<string, string>>;

export interface TelemetryPrefs {
  metrics?: boolean;
  content?: boolean;
  artifactManifest?: boolean;
}

export interface OrbitConfigPrefs {
  enabled: boolean;
  /** Local 24-hour clock time in HH:mm format. Defaults to 08:00. */
  time: string;
  /** Optional skill id from the examples gallery where scenario === "orbit". */
  templateSkillId?: string | null;
}

export interface PetAtlasRowPrefs {
  index: number;
  id: string;
  frames: number;
  fps: number;
}

export interface PetAtlasPrefs {
  cols: number;
  rows: number;
  rowsDef: PetAtlasRowPrefs[];
}

export interface PetCustomPrefs {
  name: string;
  glyph: string;
  accent: string;
  greeting: string;
  imageUrl?: string;
  frames?: number;
  fps?: number;
  atlas?: PetAtlasPrefs;
}

export interface PetConfigPrefs {
  adopted: boolean;
  enabled: boolean;
  petId: string;
  custom: PetCustomPrefs;
}

export interface MediaProviderPrefs {
  apiKey: string;
  apiKeyConfigured?: boolean;
  apiKeyTail?: string;
  baseUrl: string;
  model?: string;
}

export interface AppConfigPrefs {
  onboardingCompleted?: boolean;
  agentId?: string | null;
  agentModels?: Record<string, AgentModelPrefs>;
  agentCliEnv?: AgentCliEnvPrefs;
  skillId?: string | null;
  designSystemId?: string | null;
  disabledSkills?: string[];
  disabledDesignSystems?: string[];
  installationId?: string | null;
  telemetry?: TelemetryPrefs;
  /**
   * Unix-millis timestamp of when the user resolved the first-run privacy
   * consent surface (Share or Decline). Set on first decision and on
   * subsequent toggles in Settings → Privacy. Independent of
   * installationId so that "Delete my data" can rotate the id without
   * re-popping the consent banner.
   */
  privacyDecisionAt?: number | null;
  orbit?: OrbitConfigPrefs;
  mediaProviders?: Record<string, MediaProviderPrefs>;
}

export interface AppConfigResponse {
  config: AppConfigPrefs;
}

export type UpdateAppConfigRequest = Partial<AppConfigPrefs>;

export interface UserPetConfigResponse {
  pet: PetConfigPrefs | null;
}

export interface UpdateUserPetConfigRequest {
  pet: PetConfigPrefs;
}

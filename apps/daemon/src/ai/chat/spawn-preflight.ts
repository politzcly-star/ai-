import type { AgentCliEnvPrefs, AppConfigPrefs } from '../../app-config.js';

export interface AgentBuildOptions {
  model?: string | null;
  reasoning?: string | null;
}

export interface AgentDefinitionForSpawnPreflight {
  id: string;
  name?: string;
  maxPromptArgBytes?: number;
  buildArgs(
    prompt: string,
    imagePaths: string[],
    extraAllowedDirs: string[],
    options: AgentBuildOptions,
    runtimeContext: { cwd: string },
  ): string[];
}

export interface AgentSpawnPreflightError {
  code: string;
  message: string;
  [key: string]: unknown;
}

export interface AgentSpawnPreflightDeps {
  checkPromptArgvBudget(
    def: AgentDefinitionForSpawnPreflight,
    composed: string,
  ): AgentSpawnPreflightError | null;
  readAppConfig(dataDir: string): Promise<AppConfigPrefs>;
  agentCliEnvForAgent(
    prefs: AgentCliEnvPrefs | undefined,
    agentId: string,
  ): Record<string, string>;
  resolveAgentBin(
    agentId: string,
    configuredAgentEnv: Record<string, string>,
  ): string | null;
  checkWindowsCmdShimCommandLineBudget(
    def: AgentDefinitionForSpawnPreflight,
    resolvedBin: string | null,
    args: string[],
  ): AgentSpawnPreflightError | null;
  checkWindowsDirectExeCommandLineBudget(
    def: AgentDefinitionForSpawnPreflight,
    resolvedBin: string | null,
    args: string[],
  ): AgentSpawnPreflightError | null;
}

export interface PrepareAgentSpawnPreflightInput {
  def: AgentDefinitionForSpawnPreflight;
  agentId: string;
  composed: string;
  safeImages: string[];
  extraAllowedDirs: string[];
  agentOptions: AgentBuildOptions;
  effectiveCwd: string;
  runtimeDataDir: string;
  deps: AgentSpawnPreflightDeps;
}

export type AgentSpawnPreflightResult =
  | {
      ok: true;
      configuredAgentEnv: Record<string, string>;
      resolvedBin: string | null;
      args: string[];
    }
  | {
      ok: false;
      error: AgentSpawnPreflightError;
    };

export async function prepareAgentSpawnPreflight({
  def,
  agentId,
  composed,
  safeImages,
  extraAllowedDirs,
  agentOptions,
  effectiveCwd,
  runtimeDataDir,
  deps,
}: PrepareAgentSpawnPreflightInput): Promise<AgentSpawnPreflightResult> {
  const promptBudgetError = deps.checkPromptArgvBudget(def, composed);
  if (promptBudgetError) return { ok: false, error: promptBudgetError };

  let configuredAgentEnv: Record<string, string> = {};
  try {
    const appConfig = await deps.readAppConfig(runtimeDataDir);
    configuredAgentEnv = deps.agentCliEnvForAgent(
      appConfig.agentCliEnv,
      def.id,
    );
  } catch {
    configuredAgentEnv = {};
  }

  const resolvedBin = deps.resolveAgentBin(agentId, configuredAgentEnv);
  const args = def.buildArgs(
    composed,
    safeImages,
    extraAllowedDirs,
    agentOptions,
    { cwd: effectiveCwd },
  );

  const cmdShimBudgetError = deps.checkWindowsCmdShimCommandLineBudget(
    def,
    resolvedBin,
    args,
  );
  if (cmdShimBudgetError) return { ok: false, error: cmdShimBudgetError };

  const directExeBudgetError = deps.checkWindowsDirectExeCommandLineBudget(
    def,
    resolvedBin,
    args,
  );
  if (directExeBudgetError) return { ok: false, error: directExeBudgetError };

  return { ok: true, configuredAgentEnv, resolvedBin, args };
}

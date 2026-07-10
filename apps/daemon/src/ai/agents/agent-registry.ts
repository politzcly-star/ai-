import type { AgentCliEnvPrefs, AppConfigPrefs } from '../../app-config.js';
import { detectAgents as defaultDetectAgents } from '../../agents.js';
import { readAppConfig as defaultReadAppConfig } from '../../app-config.js';

export type AgentRegistryAgent = Awaited<
  ReturnType<typeof defaultDetectAgents>
>[number];

export interface AgentRegistryDeps {
  readAppConfig?: (dataDir: string) => Promise<AppConfigPrefs>;
  detectAgents?: (
    configuredEnvByAgent: AgentCliEnvPrefs,
  ) => Promise<AgentRegistryAgent[]>;
}

export async function listAgentRegistryAgents(
  dataDir: string,
  deps: AgentRegistryDeps = {},
): Promise<AgentRegistryAgent[]> {
  const readAppConfig = deps.readAppConfig ?? defaultReadAppConfig;
  const detectAgents = deps.detectAgents ?? defaultDetectAgents;
  const config = await readAppConfig(dataDir);
  return detectAgents(config.agentCliEnv ?? {});
}

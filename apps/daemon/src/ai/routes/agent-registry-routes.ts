import type { Express } from 'express';
import { listAgentRegistryAgents } from '../agents/agent-registry.js';

export interface RegisterAgentRegistryRoutesDeps {
  dataDir: string;
}

export function registerAgentRegistryRoutes(
  app: Express,
  deps: RegisterAgentRegistryRoutesDeps,
): void {
  const { dataDir } = deps;

  app.get('/api/agents', async (_req, res) => {
    try {
      const list = await listAgentRegistryAgents(dataDir);
      res.json({ agents: list });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });
}

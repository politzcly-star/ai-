import type { Express, RequestHandler } from 'express';

import { createFilesystemArtifactWriter } from '../artifacts/artifact-writer.js';
import { lintArtifact, renderFindingsForAgent } from '../../lint-artifact.js';

export interface RegisterChatArtifactRoutesDeps {
  artifactsDir: string;
  upload: {
    array(fieldName: string, maxCount?: number): RequestHandler;
  };
}

export function registerChatArtifactRoutes(
  app: Express,
  deps: RegisterChatArtifactRoutesDeps,
): void {
  const { artifactsDir: ARTIFACTS_DIR, upload } = deps;
  const artifactWriter = createFilesystemArtifactWriter({ artifactsDir: ARTIFACTS_DIR });

  app.post('/api/upload', upload.array('images', 8), (req, res) => {
    const files = ((req.files || []) as Array<{
      originalname: string;
      path: string;
      size: number;
    }>).map((f) => ({
      name: f.originalname,
      path: f.path,
      size: f.size,
    }));
    res.json({ files });
  });

  // Persist a generated artifact (HTML) to disk so the user can re-open it
  // in their browser or hand it off. Returns the on-disk path + a served URL.
  // The body is also passed through the anti-slop linter; findings are
  // returned alongside the path so the UI can render a P0/P1 badge and the
  // chat layer can splice them into a system reminder for the agent.
  app.post('/api/artifacts/save', (req, res) => {
    try {
      const { identifier, title, html } = req.body || {};
      if (typeof html !== 'string' || html.length === 0) {
        return res.status(400).json({ error: 'html required' });
      }
      const artifact = artifactWriter.write({ identifier, title, html });
      res.json(artifact);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Standalone lint endpoint - POST raw HTML, get findings back.
  // The chat layer uses this to lint streamed-in artifacts without writing
  // them to disk first, so a P0 issue can be surfaced before save.
  app.post('/api/artifacts/lint', (req, res) => {
    try {
      const { html } = req.body || {};
      if (typeof html !== 'string' || html.length === 0) {
        return res.status(400).json({ error: 'html required' });
      }
      const findings = lintArtifact(html);
      res.json({
        findings,
        agentMessage: renderFindingsForAgent(findings),
      });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });
}

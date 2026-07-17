import { writeProjectFile } from '../../projects.js';
import { DASHBOARD_ARTIFACT_NAME, type DashboardArtifact, type DashboardRequest } from './definition.js';
import { dashboardPromptContract } from './prompt.js';
import { renderDashboardFixture } from './renderer.js';
import { validateDashboardHtml } from './validator.js';

export async function generateDashboardArtifact(input: DashboardRequest & { projectsRoot: string; metadata?: unknown }): Promise<DashboardArtifact> {
  // Keep the prompt/output contract local even though this MVP deliberately uses
  // a deterministic fixture instead of invoking a paid provider.
  dashboardPromptContract(input.brief);
  const html = renderDashboardFixture(input);
  const validation = validateDashboardHtml(html);
  if (validation.ok === false) throw new Error(`Dashboard artifact validation failed: ${validation.reason}`);
  await writeProjectFile(input.projectsRoot, input.projectId, DASHBOARD_ARTIFACT_NAME, Buffer.from(html, 'utf8'), {
    overwrite: true,
  }, input.metadata);
  return { name: DASHBOARD_ARTIFACT_NAME, html };
}

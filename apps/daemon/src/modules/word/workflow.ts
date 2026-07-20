import { deleteProjectFile, readProjectFile, writeProjectFile } from '../../projects.js';
import { WORD_DOCUMENT_ARTIFACT_NAME, WORD_PREVIEW_ARTIFACT_NAME, type ReportPlanComposer, type WordArtifacts, type WordRequest } from './definition.js';
import { renderWordArtifacts } from './renderer.js';
import { validateWordArtifacts } from './validator.js';
import { createWordReportPlanComposer } from './report-plan.js';

export async function generateWordArtifacts(input: WordRequest & { projectsRoot: string; metadata?: unknown; composer?: ReportPlanComposer }): Promise<WordArtifacts> {
  // There is intentionally no deterministic content fallback: a successful
  // artifact means the approved text-provider boundary produced a ReportPlan.
  const plan = await (input.composer ?? createWordReportPlanComposer(null)).compose(input);
  const artifacts = await renderWordArtifacts(plan);
  const validation = await validateWordArtifacts(artifacts);
  if (validation.ok === false) throw new Error(`Word artifact validation failed: ${validation.reason}`);
  const previewContent = artifacts.preview.content;
  const documentContent = artifacts.document.content;
  if (typeof previewContent !== 'string' || !Buffer.isBuffer(documentContent)) {
    throw new Error('Word artifact renderer returned invalid content types');
  }
  const previous = await Promise.all([
    readExistingArtifact(input, WORD_PREVIEW_ARTIFACT_NAME),
    readExistingArtifact(input, WORD_DOCUMENT_ARTIFACT_NAME),
  ]);
  try {
    await writeProjectFile(input.projectsRoot, input.projectId, artifacts.preview.name, Buffer.from(previewContent, 'utf8'), { overwrite: true }, input.metadata);
    await writeProjectFile(input.projectsRoot, input.projectId, artifacts.document.name, documentContent, { overwrite: true }, input.metadata);
  } catch (cause) {
    // Restore existing artifacts on a failed retry; otherwise remove any
    // partial first-generation file. This keeps failure explicit without
    // turning a retry write error into data loss.
    await Promise.all([
      restoreArtifact(input, WORD_PREVIEW_ARTIFACT_NAME, previous[0]?.buffer),
      restoreArtifact(input, WORD_DOCUMENT_ARTIFACT_NAME, previous[1]?.buffer),
    ]);
    throw cause;
  }
  return artifacts;
}

async function readExistingArtifact(
  input: WordRequest & { projectsRoot: string; metadata?: unknown },
  name: string,
) {
  try {
    return await readProjectFile(input.projectsRoot, input.projectId, name, input.metadata);
  } catch (cause) {
    const code = (cause as { code?: unknown })?.code;
    if (code === 'ENOENT') return null;
    throw cause;
  }
}

async function restoreArtifact(
  input: WordRequest & { projectsRoot: string; metadata?: unknown },
  name: string,
  previous: Buffer | undefined,
): Promise<void> {
  if (previous) {
    await writeProjectFile(input.projectsRoot, input.projectId, name, previous, { overwrite: true }, input.metadata).catch(() => undefined);
  } else {
    await deleteProjectFile(input.projectsRoot, input.projectId, name, input.metadata).catch(() => undefined);
  }
}

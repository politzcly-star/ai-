import type { CritiqueConfig } from '@taolong/contracts/critique';
import { loadCraftSections } from '../../craft.js';
import type { DesignSystemSummary } from '../../design-systems.js';
import { composeSystemPrompt, type ComposeInput } from '../../prompts/system.js';
import { findSkillById } from '../../skills.js';

type ProjectRecord = {
  skillId?: string | null | undefined;
  designSystemId?: string | null | undefined;
  metadata?: ComposeInput['metadata'] | undefined;
};

type ProjectTemplate = ComposeInput['template'];

type DesignSystemLookup = Pick<DesignSystemSummary, 'id' | 'title'>;

export type ComposeDaemonSystemPromptInput = {
  agentId?: string | null | undefined;
  projectId?: string | null | undefined;
  skillId?: string | null | undefined;
  designSystemId?: string | null | undefined;
  streamFormat?: string | null | undefined;
  connectedExternalMcp?: unknown;
};

export type ComposeDaemonSystemPromptDeps = {
  critiqueCfg: CritiqueConfig;
  craftDir: string;
  designSystemsDir: string;
  userDesignSystemsDir: string;
  getProject: (id: string) => ProjectRecord | null | undefined;
  getTemplate: (id: string) => ProjectTemplate | null | undefined;
  listAllSkills: () => Promise<unknown>;
  listAllDesignSystems: () => Promise<DesignSystemLookup[]>;
  readDesignSystem: (
    root: string,
    id: string,
  ) => Promise<string | null | undefined>;
};

export type ComposeDaemonSystemPromptResult = {
  prompt: string;
  activeSkillDir: string | null;
  critiqueShouldRun: boolean;
};

export async function composeDaemonSystemPrompt(
  {
    agentId,
    projectId,
    skillId,
    designSystemId,
    streamFormat,
    connectedExternalMcp,
  }: ComposeDaemonSystemPromptInput,
  {
    critiqueCfg,
    craftDir,
    designSystemsDir,
    userDesignSystemsDir,
    getProject,
    getTemplate,
    listAllSkills,
    listAllDesignSystems,
    readDesignSystem,
  }: ComposeDaemonSystemPromptDeps,
): Promise<ComposeDaemonSystemPromptResult> {
  const project =
    typeof projectId === 'string' && projectId
      ? getProject(projectId)
      : null;
  const effectiveSkillId =
    typeof skillId === 'string' && skillId ? skillId : project?.skillId;
  const effectiveDesignSystemId =
    typeof designSystemId === 'string' && designSystemId
      ? designSystemId
      : project?.designSystemId;
  const metadata = project?.metadata;

  let skillBody: string | undefined;
  let skillName: string | undefined;
  let skillMode: ComposeInput['skillMode'] | undefined;
  let skillCraftRequires: string[] = [];
  let activeSkillDir: string | null = null;
  if (effectiveSkillId) {
    const skill = findSkillById(
      await listAllSkills(),
      effectiveSkillId,
    );
    if (skill) {
      skillBody = skill.body;
      skillName = skill.name;
      skillMode = skill.mode;
      activeSkillDir = skill.dir;
      if (Array.isArray(skill.craftRequires))
        skillCraftRequires = skill.craftRequires;
    }
  }

  let craftBody: string | undefined;
  let craftSections: string[] | undefined;
  if (skillCraftRequires.length > 0) {
    const loaded = await loadCraftSections(craftDir, skillCraftRequires);
    if (loaded.body) {
      craftBody = loaded.body;
      craftSections = loaded.sections;
    }
  }

  let designSystemBody: string | undefined;
  let designSystemTitle: string | undefined;
  if (effectiveDesignSystemId) {
    const systems = await listAllDesignSystems();
    const summary = systems.find((s) => s.id === effectiveDesignSystemId);
    designSystemTitle = summary?.title;
    designSystemBody =
      (await readDesignSystem(designSystemsDir, effectiveDesignSystemId)) ??
      (await readDesignSystem(userDesignSystemsDir, effectiveDesignSystemId)) ??
      undefined;
  }

  const template =
    metadata?.kind === 'template' && typeof metadata.templateId === 'string'
      ? (getTemplate(metadata.templateId) ?? undefined)
      : undefined;

  // Thread the critique config plus the active design-system / skill data
  // into the composer when critique is enabled. Without this the spawned
  // child receives the legacy single-pass prompt and the parser waits for
  // <CRITIQUE_RUN> tags the model was never told to emit. The composer
  // itself ignores these fields when cfg.enabled is false, so the legacy
  // path stays untouched.
  const critiqueBrand = critiqueCfg.enabled
    && typeof designSystemTitle === 'string'
    && typeof designSystemBody === 'string'
    ? { name: designSystemTitle, design_md: designSystemBody }
    : undefined;
  const critiqueSkill = critiqueCfg.enabled && typeof effectiveSkillId === 'string'
    ? { id: effectiveSkillId }
    : undefined;
  // Single-source-of-truth eligibility check. The composer downstream
  // appends <CRITIQUE_RUN> instructions only when this check passes, and
  // the spawn path routes runs through runOrchestrator(...) only when the
  // SAME flag is true, so prompt and orchestrator stay in lockstep.
  //
  // Non-plain adapters (claude-stream-json, copilot-stream-json,
  // json-event-stream, acp-json-rpc, pi-rpc) emit their own wrapper
  // protocol; the v1 critique parser only understands plain stdout. The
  // spawn path falls through to legacy generation for those, so the
  // panel addendum has to be suppressed here too: otherwise the model
  // is instructed to emit Critique Theater tags that no orchestrator
  // consumes.
  const isMediaSurface =
    skillMode === 'image' ||
    skillMode === 'video' ||
    skillMode === 'audio' ||
    metadata?.kind === 'image' ||
    metadata?.kind === 'video' ||
    metadata?.kind === 'audio';
  const isPlainAdapter = (streamFormat ?? 'plain') === 'plain';
  const critiqueShouldRun = critiqueCfg.enabled
    && critiqueBrand !== undefined
    && critiqueSkill !== undefined
    && !isMediaSurface
    && isPlainAdapter;
  // Only thread the critique fields when the run is actually eligible;
  // otherwise the composer's own internal eligibility check (cfg.enabled
  // && brand && skill && !isMediaSurface) might still fire on
  // non-plain adapters and we'd emit the panel for a run the orchestrator
  // skips. Gating the threading itself keeps composer + orchestrator in
  // exact lockstep regardless of which side enforces eligibility.
  const prompt = composeSystemPrompt({
    agentId,
    includeCodexImagegenOverride: false,
    streamFormat: streamFormat ?? undefined,
    skillBody,
    skillName,
    skillMode,
    designSystemBody,
    designSystemTitle,
    craftBody,
    craftSections,
    metadata,
    template,
    critique: critiqueShouldRun ? critiqueCfg : undefined,
    critiqueBrand: critiqueShouldRun ? critiqueBrand : undefined,
    critiqueSkill: critiqueShouldRun ? critiqueSkill : undefined,
    connectedExternalMcp: Array.isArray(connectedExternalMcp)
      ? connectedExternalMcp as ComposeInput['connectedExternalMcp']
      : undefined,
  });
  // The chat handler also needs to know where the active skill lives
  // on disk so it can stage a per-project copy of its side files
  // before spawning the agent. Returning that here avoids a second
  // `listSkills()` scan in `startChatRun`. critiqueShouldRun threads
  // the same panel-eligibility decision down to the spawn-path
  // orchestrator gate so prompt and orchestrator stay in lockstep.
  return { prompt, activeSkillDir, critiqueShouldRun };
}

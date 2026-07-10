// @ts-nocheck
import type { DesktopExportPdfInput, DesktopExportPdfResult } from '@taolong/sidecar-proto';
import express from 'express';
import multer from 'multer';
import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import { expandHomePrefix, resolveProjectRelativePath } from './home-expansion.js';
import { createCommandInvocation } from '@taolong/platform';
import {
  buildLiveArtifactsMcpServersForAgent,
  checkPromptArgvBudget,
  checkWindowsCmdShimCommandLineBudget,
  checkWindowsDirectExeCommandLineBudget,
  detectAgents,
  getAgentDef,
  isKnownModel,
  resolveAgentBin,
  sanitizeCustomModel,
  spawnEnvForAgent,
} from './agents.js';
import { migrateLegacyDataDirSync } from './legacy-data-migrator.js';
import { findSkillById, listSkills, splitDerivedSkillId } from './skills.js';
import { validateLinkedDirs } from './linked-dirs.js';
import { installFromTarget, uninstallById, sanitizeRepoName } from './library-install.js';
import { buildWindowsFolderDialogCommand, parseFolderDialogStdout } from './native-folder-dialog.js';
import { listCodexPets, readCodexPetSpritesheet } from './codex-pets.js';
import { syncCommunityPets } from './community-pets-sync.js';
import { listDesignSystems, readDesignSystem } from './design-systems.js';
import { attachAcpSession } from './acp.js';
import { attachPiRpcSession } from './pi-rpc.js';
import { createClaudeStreamHandler } from './claude-stream.js';
import { loadCritiqueConfigFromEnv } from './critique/config.js';
import { reconcileStaleRuns } from './critique/persistence.js';
import { runOrchestrator } from './critique/orchestrator.js';
import { createRunRegistry } from './critique/run-registry.js';
import { createCopilotStreamHandler } from './copilot-stream.js';
import { createJsonEventStreamHandler } from './json-event-stream.js';
import { createQoderStreamHandler } from './qoder-stream.js';
import { subscribe as subscribeFileEvents } from './project-watchers.js';
import { renderDesignSystemPreview } from './design-system-preview.js';
import { renderDesignSystemShowcase } from './design-system-showcase.js';
import { createChatRunService } from './runs.js';
import { importClaudeDesignZip } from './claude-design-import.js';
import { listPromptTemplates, readPromptTemplate } from './prompt-templates.js';
import { registerAgentRegistryRoutes } from './ai/routes/agent-registry-routes.js';
import { registerChatArtifactRoutes } from './ai/routes/chat-artifact-routes.js';
import { registerChatRunRoutes } from './ai/routes/chat-run-routes.js';
import { registerCritiqueRoutes } from './ai/routes/critique-routes.js';
import { registerDocumentPreviewRoute } from './ai/routes/document-preview-route.js';
import { registerFinalizeDesignRoute } from './ai/routes/finalize-design-route.js';
import { registerLiveArtifactRoutes } from './ai/routes/live-artifact-routes.js';
import { registerMediaConfigRoutes } from './ai/routes/media-config-routes.js';
import { registerMediaGenerationRoutes } from './ai/routes/media-generation-routes.js';
import { registerOrbitRoutes } from './ai/routes/orbit-routes.js';
import { registerPptAgentRoute } from './ai/routes/ppt-agent-route.js';
import { registerProjectConversationRoutes } from './ai/routes/project-conversation-routes.js';
import { registerProviderDiagnosticsRoutes } from './ai/routes/provider-diagnostics-routes.js';
import { registerProxyRoutes } from './ai/routes/proxy-routes.js';
import { registerResearchRoute } from './ai/routes/research-route.js';
import { registerRoutineRoutes, routineDbRowToContract } from './ai/routes/routine-routes.js';
import { reconcileMediaTaskRuntimeOnBoot } from './ai/tasks/media-task-runtime.js';
import { stageActiveSkill } from './cwd-aliases.js';
import { buildDesktopPdfExportInput } from './pdf-export.js';
import { captureScreenshot, closeBrowser, getOrCreateBrowser, type ImageScale } from './image-export.js';
import { composeDaemonSystemPrompt } from './ai/chat/daemon-system-prompt.js';
import { createAgentRuntimeEnv, createAgentRuntimeToolPrompt } from './ai/chat/runtime-env.js';
import { createChatRunStarter } from './ai/chat/chat-run-starter.js';
import {
  activeChatAgentEventSinks,
  activeProjectEventSinks,
  emitLiveArtifactEvent,
  emitLiveArtifactRefreshEvent,
} from './ai/chat/live-artifact-events.js';
import {
  resolveChatRunInactivityTimeoutMs,
  resolveChatRunShutdownGraceMs,
} from './ai/chat/chat-run-timeouts.js';
import { findActiveDaemonRunByClientRequest } from './ai/chat/daemon-run-dedupe.js';
import {
  createProjectConversationRunCompletionReporter,
  type ProjectConversationRunCompletionReporter,
} from './ai/telemetry/chat-run-completion-reporting.js';
import {
  DAEMON_AGENT_AUTH_REQUIRED_MESSAGE,
  DAEMON_AGENT_EXECUTION_FAILED_MESSAGE,
  createDaemonAgentBillingHelpers,
} from './ai/chat/daemon-agent-billing.js';
import { createOrbitRunHandler, createOrbitTemplateResolver } from './ai/workflows/orbit-workflow.js';
import { createRoutineRunHandler } from './ai/workflows/routine-workflow.js';

export { shouldReportRunCompletedFromMessage } from './ai/telemetry/chat-run-completion-reporting.js';
import {
  composeLiveInstructionPrompt,
  normalizeCommentAttachments,
  renderCommentAttachmentHint,
  resolveChatExtraAllowedDirs,
  resolveCodexGeneratedImagesDir,
  resolveGrantedCodexImagegenOverride,
  resolveResearchCommandContract,
  validateCodexGeneratedImagesDir,
} from './ai/chat/prompt-helpers.js';
export { createAgentRuntimeEnv, createAgentRuntimeToolPrompt } from './ai/chat/runtime-env.js';
export {
  resolveChatRunInactivityTimeoutMs,
  resolveChatRunShutdownGraceMs,
} from './ai/chat/chat-run-timeouts.js';
export {
  composeLiveInstructionPrompt,
  normalizeCommentAttachments,
  renderCommentAttachmentHint,
  resolveChatExtraAllowedDirs,
  resolveCodexGeneratedImagesDir,
  resolveGrantedCodexImagegenOverride,
  resolveResearchCommandContract,
  validateCodexGeneratedImagesDir,
} from './ai/chat/prompt-helpers.js';
import {
  buildAcpMcpServers,
  buildClaudeMcpJson,
  isManagedProjectCwd,
  readMcpConfig,
} from './mcp-config.js';
import { registerMcpConfigRoutes } from './mcp-config-routes.js';
import { registerMcpInstallInfoRoute } from './mcp-install-info-routes.js';
import { registerMcpOAuthRoutes } from './mcp-oauth-routes.js';
import { refreshAndPersistToken } from './mcp-token-refresh.js';
import {
  isTokenExpired,
  readAllTokens,
} from './mcp-tokens.js';
import { agentCliEnvForAgent, readAppConfig } from './app-config.js';
import { registerAppConfigRoutes } from './app-config-routes.js';
import { OrbitService, formatLocalProjectTimestamp, renderOrbitTemplateSystemPrompt } from './orbit.js';
import { RoutineService } from './routines.js';
import {
  buildProjectArchive,
  buildBatchArchive,
  decodeMultipartFilename,
  deleteProjectFile,
  detectEntryFile,
  ensureProject,
  listFiles,
  mimeFor,
  parseByteRange,
  projectDir,
  readProjectFile,
  renameProjectFile,
  removeProjectDir,
  resolveProjectDir,
  resolveProjectFilePath,
  sanitizeName,
  searchProjectFiles,
  writeProjectFile,
} from './projects.js';
import { validateArtifactManifestInput } from './artifact-manifest.js';
import { readCurrentAppVersionInfo } from './app-version.js';
import {
  deleteConversation,
  deletePreviewComment,
  deleteProject as dbDeleteProject,
  deleteTemplate,
  consumePointsTracked,
  deductPoints,
  refundPoints,
  getAiConfig,
  getConversation,
  getDeployment,
  getDeploymentById,
  getProject,
  getTemplate,
  getUserById,
  insertConversation,
  insertProject,
  insertRoutineRun,
  insertTemplate,
  listProjectsAwaitingInput,
  listConversations,
  listDeployments,
  listLatestProjectRunStatuses,
  listMessages,
  listPreviewComments,
  listProjects,
  listRoutines,
  listTabs,
  listTemplates,
  getLatestRoutineRun,
  getRoutine,
  openDatabase,
  setTabs,
  updateConversation,
  updatePreviewCommentStatus,
  updateProject,
  updateRoutineRun,
  upsertDeployment,
  upsertMessage,
  upsertPreviewComment,
  recordSkillUsage,
  recordDesignSystemUsage,
  archiveProject,
  restoreProject,
  permanentlyDeleteProject,
  listArchivedProjects,
  emptyRecycleBin,
} from './db.js';
import {
  listLiveArtifacts,
  recoverStaleLiveArtifactRefreshes,
} from './live-artifacts/store.js';
import { registerConnectorRoutes } from './connectors/routes.js';
import { buildAuthRouter, buildPointsRouter, getAuthContext, getTokenFromRequest } from './auth-routes.js';
import { shareRouter } from './share-routes.js';
import { buildUsageRouter } from './usage-routes.js';
import { buildAdminRouter } from './admin-routes.js';
import { buildAuditRouter } from './audit-routes.js';
import { buildUserRouter } from './user-routes.js';
import { buildUserSkillRouter } from './user-skill-routes.js';
import { buildSkillFavoritesRouter } from './skill-favorites-routes.js';
import { buildArtifactRouter } from './artifact-routes.js';
import { buildBranchRouter } from './branch-routes.js';
import { buildBackupRouter } from './backup-routes.js';
import { buildReviewRouter } from './review-routes.js';
import { startBackupScheduler } from './backup.js';
import { buildProjectMetaRouter } from './project-meta-routes.js';
import { buildSearchRouter, configureSearchRouter } from './search-routes.js';
import { buildRecommendationRouter, configureRecommendationRouter } from './recommendation-routes.js';
import { buildNotificationRouter } from './notification-routes.js';
import { buildTutorialRouter } from './tutorial-routes.js';
import { buildDSFavoritesRouter } from './ds-favorites-routes.js';
import { buildShowcaseRouter } from './showcase-routes.js';
import { buildTestimonialRouter } from './testimonial-routes.js';
import { validateSession } from './auth.js';
import { configureConnectorCredentialStore, deleteConnectorCredentialsByProvider, FileConnectorCredentialStore } from './connectors/service.js';
import { composioConnectorProvider } from './connectors/composio.js';
import { configureComposioConfigStore, readComposioConfig, readPublicComposioConfig, writeComposioConfig } from './connectors/composio-config.js';
import { CHAT_TOOL_ENDPOINTS, CHAT_TOOL_OPERATIONS, toolTokenRegistry } from './tool-tokens.js';
import {
  aggregateCloudflarePagesStatus,
  buildDeployFileSet,
  checkDeploymentUrl,
  CLOUDFLARE_PAGES_PROVIDER_ID,
  cloudflarePagesProjectNameForProject,
  DeployError,
  deployToCloudflarePages,
  deployToVercel,
  isDeployProviderId,
  listCloudflarePagesZones,
  prepareDeployPreflight,
  publicDeployConfigForProvider,
  readDeployConfig,
  readCloudflarePagesDomain,
  VERCEL_PROVIDER_ID,
  writeDeployConfig,
} from './deploy.js';
import {
  allowedBrowserPorts,
  configuredAllowedOrigins,
  isAllowedBrowserOrigin,
  isLocalSameOrigin,
} from './origin-validation.js';
import {
  DESKTOP_IMPORT_TOKEN_HEADER,
  validateDesktopImportTokenGate,
} from './desktop-import-auth.js';
import { createCompatApiError, createCompatApiErrorResponse, sendApiError } from './http/api-errors.js';
import { createSseErrorPayload, createSseResponse, SSE_KEEPALIVE_INTERVAL_MS } from './http/sse-response.js';

export {
  isDesktopAuthGateActive,
  isDesktopAuthRegistered,
  resetDesktopAuthForTests,
  setDesktopAuthSecret,
  signDesktopImportToken,
  verifyDesktopImportToken,
} from './desktop-import-auth.js';
export { createCompatApiError, createCompatApiErrorResponse } from './http/api-errors.js';
export { createSseErrorPayload, createSseResponse, SSE_KEEPALIVE_INTERVAL_MS } from './http/sse-response.js';

/** @typedef {import('@taolong/contracts').ApiErrorCode} ApiErrorCode */
/** @typedef {import('@taolong/contracts').ApiError} ApiError */
/** @typedef {import('@taolong/contracts').ApiErrorResponse} ApiErrorResponse */
/** @typedef {import('@taolong/contracts').ChatRequest} ChatRequest */
/** @typedef {import('@taolong/contracts').ChatSseEvent} ChatSseEvent */
/** @typedef {import('@taolong/contracts').ProxyStreamRequest} ProxyStreamRequest */
/** @typedef {import('@taolong/contracts').ProxySseEvent} ProxySseEvent */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const DAEMON_CLI_PATH_ENV = 'OD_DAEMON_CLI_PATH';
export function resolveProjectRoot(moduleDir: string): string {
  const base = path.basename(moduleDir);
  const daemonDir =
    base === 'dist' || base === 'src' ? path.dirname(moduleDir) : moduleDir;
  return path.resolve(daemonDir, '../..');
}

function cleanOptionalPath(value: string | undefined): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? path.resolve(value)
    : null;
}

export function resolveDaemonCliPath(env: NodeJS.ProcessEnv = process.env): string {
  const configured = cleanOptionalPath(env[DAEMON_CLI_PATH_ENV]) ?? cleanOptionalPath(env.OD_BIN);
  if (configured) return configured;

  const packageJsonPath = require.resolve('@taolong/daemon/package.json');
  return path.join(path.dirname(packageJsonPath), 'dist', 'cli.js');
}

const PROJECT_ROOT = resolveProjectRoot(__dirname);
const RESOURCE_ROOT_ENV = 'OD_RESOURCE_ROOT';

// Desktop import auth state and token verification live in
// desktop-import-auth.ts. server.ts re-exports the public helpers for
// compatibility with existing tests and sidecar imports.

function resolveProcessResourcesPath() {
  if (
    typeof process.resourcesPath === 'string' &&
    process.resourcesPath.length > 0
  ) {
    return process.resourcesPath;
  }

  // Packaged daemon sidecars run under the bundled Node binary rather than the
  // Electron root process, so `process.resourcesPath` is unavailable there.
  // Infer the macOS app Resources directory from that bundled Node path.
  const resourcesMarker = `${path.sep}Contents${path.sep}Resources${path.sep}`;
  const markerIndex = process.execPath.indexOf(resourcesMarker);
  if (markerIndex !== -1) {
    return process.execPath.slice(0, markerIndex + resourcesMarker.length - 1);
  }

  const normalizedExecPath = process.execPath.toLowerCase();
  const windowsResourceBinMarker =
    `${path.sep}resources${path.sep}open-design${path.sep}bin${path.sep}`.toLowerCase();
  const windowsMarkerIndex = normalizedExecPath.indexOf(
    windowsResourceBinMarker,
  );
  if (windowsMarkerIndex !== -1) {
    return process.execPath.slice(
      0,
      windowsMarkerIndex + `${path.sep}resources`.length,
    );
  }

  return null;
}

export function resolveDaemonResourceRoot({
  configured = process.env[RESOURCE_ROOT_ENV],
  safeBases = [PROJECT_ROOT, resolveProcessResourcesPath()],
} = {}) {
  if (!configured || configured.length === 0) return null;

  const resolved = path.resolve(configured);
  const normalizedSafeBases = safeBases
    .filter((base) => typeof base === 'string' && base.length > 0)
    .map((base) => path.resolve(base));

  if (!normalizedSafeBases.some((base) => isPathWithin(base, resolved))) {
    throw new Error(
      `${RESOURCE_ROOT_ENV} must be under the workspace root or app resources path`,
    );
  }

  return resolved;
}

function resolveDaemonResourceDir(resourceRoot, segment, fallback) {
  return resourceRoot ? path.join(resourceRoot, segment) : fallback;
}

const DAEMON_RESOURCE_ROOT = resolveDaemonResourceRoot();
// Built web app lives in `out/` 鈥?that's where Next.js writes the static
// export configured in next.config.ts. The folder name used to be `dist/`
// when this project shipped with Vite; the daemon serves whatever the
// frontend toolchain emits, no further config needed.
const STATIC_DIR = path.join(PROJECT_ROOT, 'apps', 'web', 'out');
const OD_BIN = resolveDaemonCliPath();
const OD_NODE_BIN = process.execPath;
const SKILLS_DIR = resolveDaemonResourceDir(
  DAEMON_RESOURCE_ROOT,
  'skills',
  path.join(PROJECT_ROOT, 'skills'),
);
const DESIGN_SYSTEMS_DIR = resolveDaemonResourceDir(
  DAEMON_RESOURCE_ROOT,
  'design-systems',
  path.join(PROJECT_ROOT, 'design-systems'),
);
const CRAFT_DIR = resolveDaemonResourceDir(
  DAEMON_RESOURCE_ROOT,
  'craft',
  path.join(PROJECT_ROOT, 'craft'),
);
// User-installed skills and design systems live under the runtime data dir
// so they respect OD_DATA_DIR overrides (test isolation, packaged runs).
// Defined after RUNTIME_DATA_DIR is resolved below.
const FRAMES_DIR = resolveDaemonResourceDir(
  DAEMON_RESOURCE_ROOT,
  'frames',
  path.join(PROJECT_ROOT, 'assets', 'frames'),
);
// Curated pets baked into the repo via `scripts/bake-community-pets.ts`.
// `listCodexPets` scans this in addition to `~/.codex/pets/` so the
// "Recently hatched" grid is non-empty out-of-the-box and users do not
// need to hit the "Download community pets" button to try a few pets.
const BUNDLED_PETS_DIR = resolveDaemonResourceDir(
  DAEMON_RESOURCE_ROOT,
  'community-pets',
  path.join(PROJECT_ROOT, 'assets', 'community-pets'),
);
const PROMPT_TEMPLATES_DIR = resolveDaemonResourceDir(
  DAEMON_RESOURCE_ROOT,
  'prompt-templates',
  path.join(PROJECT_ROOT, 'prompt-templates'),
);
export function resolveDataDir(raw, projectRoot) {
  if (!raw) return path.join(projectRoot, '.od');
  // expandHomePrefix is shared with media-config.ts so OD_DATA_DIR and
  // OD_MEDIA_CONFIG_DIR can never split state under a $HOME-style value.
  // Some launchers (systemd unit files, NixOS modules, certain Docker
  // entrypoints, Windows scheduled tasks) pass OD_DATA_DIR with literal
  // $HOME or ${HOME} because the variable is never expanded by a shell;
  // expandHomePrefix turns those (and the ~ shorthand, with both / and \
  // separators) into os.homedir() before path.resolve runs so launch
  // surfaces stay consistent.
  const resolved = resolveProjectRelativePath(raw, projectRoot);
  try {
    fs.mkdirSync(resolved, { recursive: true });
    fs.accessSync(resolved, fs.constants.W_OK);
  } catch (err) {
    const e = err;
    const currentUser = (() => {
      try {
        return os.userInfo().username;
      } catch {
        return process.env.USER ?? process.env.LOGNAME ?? 'unknown';
      }
    })();
    const parentDir = path.dirname(resolved);
    throw new Error(
      [
        `OD_DATA_DIR "${resolved}" is not writable: ${e.message}`,
        `Current user: ${currentUser}`,
        `Check whether the folder or one of its parents is owned by another user, is a symlink to a protected location, or was previously created with sudo.`,
        `Try: ls -ld "${parentDir}" "${resolved}"`,
        `If the folder should belong to you, fix ownership/permissions, for example: sudo chown -R "${currentUser}":staff "${parentDir}" && chmod -R u+rwX "${parentDir}"`,
      ].join(' '),
    );
  }
  return resolved;
}
const RUNTIME_DATA_DIR = resolveDataDir(process.env.OD_DATA_DIR, PROJECT_ROOT);
// Canonical (realpath-resolved) form of RUNTIME_DATA_DIR for the few callers
// that compare it against a user-supplied realpath() result. On macOS, /var
// is a symlink to /private/var, so an import realpath lands in /private/var
// and would never start-with the raw RUNTIME_DATA_DIR. Keep RUNTIME_DATA_DIR
// itself as the stable, user-shaped path so OD_DATA_DIR resolution stays
// predictable; only this canonical alias is used for symlink-aware checks.
const RUNTIME_DATA_DIR_CANONICAL = (() => {
  try {
    return fs.realpathSync(RUNTIME_DATA_DIR);
  } catch {
    return RUNTIME_DATA_DIR;
  }
})();
// One-shot legacy data migration. When OD_LEGACY_DATA_DIR is set and the
// new data root is fresh (no app.sqlite), copy the 0.3.x .od/ payload
// across before SQLite opens. Synchronous on purpose: openDatabase below
// would race an async copy. See apps/daemon/src/legacy-data-migrator.ts
// and https://github.com/nexu-io/open-design/issues/710.
migrateLegacyDataDirSync({
  legacyDir: process.env.OD_LEGACY_DATA_DIR,
  dataDir: RUNTIME_DATA_DIR,
});
const ARTIFACTS_DIR = path.join(RUNTIME_DATA_DIR, 'artifacts');
// Critique Theater artifacts intentionally live OUTSIDE the static
// `/artifacts` tree (which is mounted via express.static below). The
// per-run artifact endpoint is the only sanctioned read path so the
// project-membership / cross-project leak / size / CSP guards in
// handleCritiqueArtifact cannot be bypassed by a caller that guesses
// `/artifacts/<projectId>/<runId>/artifact.html`. Codex P1 on PR #1085.
const CRITIQUE_ARTIFACTS_DIR = path.join(RUNTIME_DATA_DIR, 'critique-artifacts');
const PROJECTS_DIR = path.join(RUNTIME_DATA_DIR, 'projects');
const USER_SKILLS_DIR = path.join(RUNTIME_DATA_DIR, 'skills');
const USER_DESIGN_SYSTEMS_DIR = path.join(RUNTIME_DATA_DIR, 'design-systems');
fs.mkdirSync(PROJECTS_DIR, { recursive: true });
for (const dir of [USER_SKILLS_DIR, USER_DESIGN_SYSTEMS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}
fs.mkdirSync(CRITIQUE_ARTIFACTS_DIR, { recursive: true });
const orbitService = new OrbitService(RUNTIME_DATA_DIR);
let routineService = null;

// Windows ENAMETOOLONG mitigation constants
const CMD_BAT_RE = /\.(cmd|bat)$/i;
const PROMPT_TEMP_FILE = () =>
  '.od-prompt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.md';
const promptFileBootstrap = (fp) =>
  `Your full instructions are stored in the file: ${fp.replace(/\\/g, '/')}. ` +
  'Open that file first and follow every instruction in it exactly 鈥?' +
  'it contains the system prompt, design system, skill workflow, and user request. ' +
  'Do not begin your response until you have read the entire file.';

// Load Critique Theater config once at startup so a bad OD_CRITIQUE_* value
// surfaces immediately as a boot-time RangeError instead of silently at
// run time. Default: enabled=false (M0 dark launch).
const critiqueCfg = loadCritiqueConfigFromEnv();
// Tracks adapter streamFormat values that have already received a one-time
// warning explaining why the Critique Theater orchestrator was bypassed.
// Adapter denylist for orchestrator routing is implicit: anything that is
// not the 'plain' streamFormat falls through to legacy single-pass.
const critiqueWarnedAdapters = new Set<string>();

// In-process registry of in-flight critique runs so the interrupt endpoint
// can cascade an AbortController to the matching orchestrator invocation.
// Created once per process; not persisted across daemon restarts.
const critiqueRunRegistry = createRunRegistry();

export function normalizeProjectDisplayStatus(status) {
  return status === 'starting' || status === 'queued' ? 'running' : status;
}

export function composeProjectDisplayStatus(
  baseStatus,
  awaitingInputProjects,
  projectId,
) {
  if (
    baseStatus.value === 'succeeded' &&
    awaitingInputProjects.has(projectId)
  ) {
    return { ...baseStatus, value: 'awaiting_input' };
  }
  return {
    ...baseStatus,
    value: normalizeProjectDisplayStatus(baseStatus.value),
  };
}

export function telemetryPromptFromRunRequest(message, currentPrompt) {
  return typeof currentPrompt === 'string' ? currentPrompt : message;
}

const CLOUDFLARE_PAGES_PROJECT_METADATA_KEY = 'cloudflarePagesProjectName';

function cloudflarePagesDeploymentMetadata(projectName) {
  const normalized = typeof projectName === 'string' ? projectName.trim() : '';
  return normalized
    ? { [CLOUDFLARE_PAGES_PROJECT_METADATA_KEY]: normalized }
    : undefined;
}

function cloudflarePagesProjectNameFromDeployment(deployment) {
  const value = deployment?.providerMetadata?.[CLOUDFLARE_PAGES_PROJECT_METADATA_KEY];
  if (typeof value === 'string' && value.trim()) return value.trim();
  return cloudflarePagesProjectNameFromUrl(deployment?.url);
}

function cloudflarePagesProjectNameFromUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return '';
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    if (!host.endsWith('.pages.dev')) return '';
    const labels = host.slice(0, -'.pages.dev'.length).split('.').filter(Boolean);
    return labels.at(-1) || '';
  } catch {
    return '';
  }
}

function cloudflarePagesProjectNameForDeploy(db, projectId, projectName, prior) {
  const priorName = cloudflarePagesProjectNameFromDeployment(prior);
  if (priorName) return priorName;

  for (const deployment of listDeployments(db, projectId)) {
    if (deployment.providerId !== CLOUDFLARE_PAGES_PROVIDER_ID) continue;
    const stableName = cloudflarePagesProjectNameFromDeployment(deployment);
    if (stableName) return stableName;
  }

  return cloudflarePagesProjectNameForProject(projectId, projectName);
}

function publicDeployment(deployment) {
  if (!deployment || typeof deployment !== 'object') return deployment;
  const { providerMetadata: _providerMetadata, ...publicShape } = deployment;
  return publicShape;
}

function publicDeployments(deployments) {
  return (deployments || []).map(publicDeployment);
}

async function checkCloudflarePagesDeploymentLinks(existing) {
  const current = existing.cloudflarePages || {};
  const projectName = current.projectName || cloudflarePagesProjectNameFromDeployment(existing);
  const config = await readDeployConfig(CLOUDFLARE_PAGES_PROVIDER_ID);
  const pagesDevUrl = current.pagesDev?.url || existing.url;
  const pagesDevResult = await checkDeploymentUrl(pagesDevUrl);
  const pagesDev = {
    ...(current.pagesDev || {}),
    url: pagesDevUrl,
    status: pagesDevResult.reachable ? 'ready' : pagesDevResult.status || 'link-delayed',
    statusMessage: pagesDevResult.reachable
      ? 'Public link is ready.'
      : pagesDevResult.statusMessage || current.pagesDev?.statusMessage || 'Cloudflare Pages is still preparing the pages.dev link.',
    reachableAt: pagesDevResult.reachable ? Date.now() : current.pagesDev?.reachableAt,
  };
  let customDomain = current.customDomain;
  if (customDomain?.url && customDomain.status !== 'conflict') {
    let pagesDomain = null;
    if (config?.token && config?.accountId && projectName) {
      try {
        pagesDomain = await readCloudflarePagesDomain({ ...config, projectName }, customDomain.hostname);
      } catch {
        pagesDomain = null;
      }
    }
    const customResult = await checkDeploymentUrl(customDomain.url);
    const pagesDomainStatus = pagesDomain?.status || customDomain.pagesDomainStatus;
    const failedByApi = ['error', 'blocked', 'deactivated'].includes(String(pagesDomainStatus || '').toLowerCase());
    const activeByApi = String(pagesDomainStatus || '').toLowerCase() === 'active';
    const readyByReachability = customResult.reachable && activeByApi;
    customDomain = {
      ...customDomain,
      domainStatus: pagesDomain
        ? pagesDomain.status === 'active'
          ? 'active'
          : failedByApi
            ? 'failed'
            : 'pending'
        : customDomain.domainStatus,
      pagesDomainStatus,
      validationData: pagesDomain?.validation_data ?? customDomain.validationData,
      verificationData: pagesDomain?.verification_data ?? customDomain.verificationData,
      status: readyByReachability
        ? 'ready'
        : customDomain.status === 'failed' || failedByApi
          ? 'failed'
          : 'pending',
      statusMessage: readyByReachability
        ? 'Custom domain is ready.'
        : failedByApi
          ? 'Cloudflare Pages reported a custom-domain error.'
        : customResult.statusMessage || customDomain.statusMessage || 'Custom domain is still being prepared.',
    };
  }
  const cloudflarePages = {
    ...current,
    projectName,
    pagesDev,
    ...(customDomain ? { customDomain } : {}),
  };
  const aggregate = aggregateCloudflarePagesStatus(pagesDev, customDomain);
  return {
    url: pagesDev.url,
    status: aggregate.status,
    statusMessage: aggregate.statusMessage,
    cloudflarePages,
    providerMetadata: {
      ...(existing.providerMetadata || {}),
      cloudflarePages,
    },
  };
}

// Filename slug for the Content-Disposition header on archive downloads.
// Browsers reject quotes and control bytes; we keep Unicode letters/digits
// so a project name with non-ASCII characters (e.g. "caf茅-design")
// survives instead of becoming a row of underscores.
function sanitizeArchiveFilename(raw) {
  const cleaned = String(raw ?? '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return cleaned;
}

function normalizeLocalAuthority(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || /[\s/@]/.test(trimmed) || trimmed.includes(',')) return null;

  try {
    const parsed = new URL(`http://${trimmed}`);
    const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
    if (!hostname || parsed.username || parsed.password || parsed.pathname !== '/') return null;
    return { hostname, port: parsed.port };
  } catch {
    return null;
  }
}

function isLoopbackHostname(hostname) {
  const normalized = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (normalized === 'localhost') return true;
  if (normalized === '::1' || normalized === '0:0:0:0:0:0:0:1') return true;
  if (net.isIP(normalized) === 4) return normalized === '127.0.0.1' || normalized.startsWith('127.');
  return false;
}

function isLoopbackPeerAddress(address) {
  if (typeof address !== 'string') return false;
  const normalized = address.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!normalized) return false;
  if (normalized.startsWith('::ffff:')) return isLoopbackPeerAddress(normalized.slice('::ffff:'.length));
  if (normalized === '::1' || normalized === '0:0:0:0:0:0:0:1') return true;
  if (net.isIP(normalized) === 4) return normalized === '127.0.0.1' || normalized.startsWith('127.');
  return false;
}

function localOriginFromHeader(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'null' || trimmed.includes(',')) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.pathname !== '/' || parsed.search || parsed.hash || parsed.username || parsed.password) return null;
    if (!isLoopbackHostname(parsed.hostname)) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function validateLocalDaemonRequest(req) {
  if (!isLoopbackPeerAddress(req.socket?.remoteAddress)) {
    return {
      ok: false,
      message: 'request peer must be a loopback address',
      details: { peer: 'remoteAddress' },
    };
  }

  const host = normalizeLocalAuthority(req.get('host'));
  if (!host || !isLoopbackHostname(host.hostname)) {
    return {
      ok: false,
      message: 'request host must be a loopback daemon address',
      details: { header: 'host' },
    };
  }

  const originHeader = req.get('origin');
  if (originHeader !== undefined && !localOriginFromHeader(originHeader)) {
    return {
      ok: false,
      message: 'request origin must be a loopback daemon origin',
      details: { header: 'origin' },
    };
  }

  return { ok: true, origin: localOriginFromHeader(originHeader) };
}

function requireLocalDaemonRequest(req, res, next) {
  const validation = validateLocalDaemonRequest(req);
  if (!validation.ok) {
    return sendApiError(res, 403, 'FORBIDDEN', validation.message, validation.details ? { details: validation.details } : {});
  }

  res.setHeader('Vary', 'Origin');
  if (validation.origin) {
    res.setHeader('Access-Control-Allow-Origin', validation.origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '600');
  next();
}

function bearerTokenFromRequest(req) {
  const header = req.get('authorization');
  if (typeof header !== 'string') return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1];
}

function authorizeToolRequest(req, res, operation) {
  const endpoint = req.path;
  const validation = toolTokenRegistry.validate(bearerTokenFromRequest(req), { endpoint, operation });
  if (!validation.ok) {
    const status = validation.code === 'TOOL_ENDPOINT_DENIED' || validation.code === 'TOOL_OPERATION_DENIED' ? 403 : 401;
    sendApiError(res, status, validation.code, validation.message, {
      details: { endpoint, operation },
    });
    return null;
  }
  return validation.grant;
}

function openNativeFolderDialog() {
  return new Promise((resolve) => {
    const platform = process.platform;
    if (platform === 'darwin') {
      execFile(
        'osascript',
        ['-e', 'POSIX path of (choose folder with prompt "Select a code folder to link")'],
        { timeout: 120_000 },
        (err, stdout) => {
          if (err) return resolve(null);
          const p = stdout.trim().replace(/\/$/, '');
          resolve(p || null);
        },
      );
    } else if (platform === 'linux') {
      execFile(
        'zenity',
        ['--file-selection', '--directory', '--title=Select a code folder to link'],
        { timeout: 120_000 },
        (err, stdout) => {
          if (err) return resolve(null);
          const p = stdout.trim();
          resolve(p || null);
        },
      );
    } else if (platform === 'win32') {
      const command = buildWindowsFolderDialogCommand();
      execFile(command.command, command.args, { timeout: 120_000 }, (err, stdout) => {
        resolve(parseFolderDialogStdout(err, stdout));
      });
    } else {
      resolve(null);
    }
  });
}

const UPLOAD_DIR = path.join(os.tmpdir(), 'od-uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => {
      file.originalname = decodeMultipartFilename(file.originalname);
      const safe = sanitizeName(file.originalname);
      cb(
        null,
        `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`,
      );
    },
  }),
  limits: { fileSize: 20 * 1024 * 1024 },
});

const importUpload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => {
      file.originalname = decodeMultipartFilename(file.originalname);
      const safe = sanitizeName(file.originalname);
      cb(
        null,
        `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`,
      );
    },
  }),
  limits: { fileSize: 100 * 1024 * 1024 },
});

// Project-scoped multi-file upload. Lands files directly in the project
// folder (flat 鈥?same shape FileWorkspace expects), so the composer's
// pasted/dropped/picked images become referenceable filenames the agent
// can Read or @-mention without any cross-folder gymnastics.
// Bridge between the multer upload-storage destination (built at module
// init) and the per-process project DB (instantiated inside startServer).
// startServer() sets this so the upload destination can route attachments
// into the right project root, including folder-imported projects whose
// files live under metadata.baseDir.
let projectMetadataLookup: ((id: string) => Record<string, unknown> | null) | null = null;

const projectUpload = multer({
  storage: multer.diskStorage({
    destination: async (req, _file, cb) => {
      try {
        // Route uploads into the project's actual root: for folder-imported
        // projects (metadata.baseDir set) attachments need to land alongside
        // the user's files so the agent can read them via the same path
        // it sees. projectMetadataLookup is populated at startServer() boot
        // and keyed by project id; null fallback gives the standard
        // .od/projects/<id>/ behavior for non-imported projects.
        const meta = projectMetadataLookup?.(req.params.id) ?? null;
        const dir = await ensureProject(PROJECTS_DIR, req.params.id, meta);
        cb(null, dir);
      } catch (err) {
        cb(err, '');
      }
    },
    filename: (_req, file, cb) => {
      // multer@1 hands us latin1-decoded multipart filenames; restore the
      // original UTF-8 so the response (and the on-disk name) preserves
      // non-ASCII characters instead of mangling them. Then run the
      // shared sanitiser and prepend a base36 timestamp so multiple
      // uploads with the same original name don't clobber each other.
      file.originalname = decodeMultipartFilename(file.originalname);
      const safe = sanitizeName(file.originalname);
      cb(null, `${Date.now().toString(36)}-${safe}`);
    },
  }),
  limits: { fileSize: 200 * 1024 * 1024 },  // 200MB 鈥?covers the largest design assets we expect (PPTX/PDF/raw images)
});

function handleProjectUpload(req, res, next) {
  projectUpload.array('files', 12)(req, res, (err) => {
    if (err) {
      return sendMulterError(res, err);
    }
    next();
  });
}

function sendMulterError(res, err) {
  if (err instanceof multer.MulterError) {
    const code = err.code || 'UPLOAD_ERROR';
    const statusByCode = {
      LIMIT_FILE_SIZE: 413,
      LIMIT_FILE_COUNT: 400,
      LIMIT_UNEXPECTED_FILE: 400,
      LIMIT_PART_COUNT: 400,
      LIMIT_FIELD_KEY: 400,
      LIMIT_FIELD_VALUE: 400,
      LIMIT_FIELD_COUNT: 400,
      MISSING_FIELD_NAME: 400,
    };
    const errorByCode = {
      LIMIT_FILE_SIZE: 'file too large',
      LIMIT_FILE_COUNT: 'too many files',
      LIMIT_UNEXPECTED_FILE: 'unexpected file field',
      LIMIT_PART_COUNT: 'too many form parts',
      LIMIT_FIELD_KEY: 'field name too long',
      LIMIT_FIELD_VALUE: 'field value too long',
      LIMIT_FIELD_COUNT: 'too many form fields',
      MISSING_FIELD_NAME: 'missing field name',
    };
    const status = statusByCode[code] ?? 400;
    const message = errorByCode[code] ?? 'upload failed';
    return sendApiError(
      res,
      status,
      code === 'LIMIT_FILE_SIZE' ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST',
      message,
      { details: { legacyCode: code } },
    );
  }

  if (err) {
    return sendApiError(res, 500, 'INTERNAL_ERROR', 'upload failed');
  }

  return sendApiError(res, 500, 'INTERNAL_ERROR', 'upload failed');
}

export type DesktopPdfExporter = (input: DesktopExportPdfInput) => Promise<DesktopExportPdfResult>;

export interface StartServerOptions {
  desktopPdfExporter?: DesktopPdfExporter | null;
  host?: string;
  port?: number;
  returnServer?: boolean;
}

export async function startServer({
  port = 7456,
  host = process.env.OD_BIND_HOST || '127.0.0.1',
  returnServer = false,
  desktopPdfExporter = null,
}: StartServerOptions = {}) {
  let resolvedPort = port;
  let daemonShuttingDown = false;
  const extraAllowedOrigins = configuredAllowedOrigins();
  const app = express();
  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));
  app.use(express.text({ type: ['text/plain', 'application/xml', 'text/xml'], limit: '64kb' }));

  // Multi-directory scanning: merge built-in and user-installed skills/DS.
  // Built-in items win on ID collisions (higher priority per skills-protocol.md).
  async function listAllSkills() {
    const builtIn = (await listSkills(SKILLS_DIR)).map((s) => ({
      ...s,
      source: 'built-in',
    }));
    let installed = [];
    try {
      installed = (await listSkills(USER_SKILLS_DIR)).map((s) => ({
        ...s,
        source: 'installed',
      }));
    } catch {
      // User directory may not exist yet or be unreadable.
    }
    const seen = new Set(builtIn.map((s) => s.id));
    return [...builtIn, ...installed.filter((s) => !seen.has(s.id))];
  }

  async function listAllDesignSystems() {
    const builtIn = (await listDesignSystems(DESIGN_SYSTEMS_DIR)).map((s) => ({
      ...s,
      source: 'built-in',
    }));
    let installed = [];
    try {
      installed = (await listDesignSystems(USER_DESIGN_SYSTEMS_DIR)).map(
        (s) => ({ ...s, source: 'installed' }),
      );
    } catch {
      // User directory may not exist yet or be unreadable.
    }
    const seen = new Set(builtIn.map((s) => s.id));
    return [...builtIn, ...installed.filter((s) => !seen.has(s.id))];
  }

  // Chrome may strip the port from the Origin header on same-origin GET
  // requests. Only use this as a fallback for safe, idempotent GET requests;
  // mutating routes always require an exact origin/host match.
  function isPortlessLoopbackOrigin(origin) {
    return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])$/.test(origin);
  }

  // Routes that serve content to sandboxed iframes (Origin: null) for
  // read-only purposes.  All other /api routes reject Origin: null.
  const _NULL_ORIGIN_SAFE_GET_RE =
    /^\/projects\/[^/]+\/raw\/|^\/codex-pets\/[^/]+\/spritesheet$/;

  // Reject cross-origin requests to API endpoints.
  // Health/version remain open for monitoring probes.
  // Non-browser clients (no Origin header) are always allowed.
  app.use('/api', (req, res, next) => {
    // Live artifact previews have stricter local-daemon validation and
    // loopback CORS handling on the route itself. Let that middleware produce
    // the structured error shape and preflight headers for preview embeds.
    if (/^\/live-artifacts\/[^/]+\/preview$/.test(req.path)) return next();

    const origin = req.headers.origin;
    // Non-browser client 鈫?allow.
    if (origin == null || origin === '') return next();

    // Origin: null (sandboxed iframes).  Only allowed for safe, read-only
    // routes that set their own CORS headers for canvas drawing.
    if (origin === 'null') {
      const isSafeReadOnly =
        req.method === 'GET' && _NULL_ORIGIN_SAFE_GET_RE.test(req.path);
      if (!isSafeReadOnly) {
        return res.status(403).json({ error: 'Origin: null not allowed for this route' });
      }
      return next();
    }

    // Fail-closed: block all browser origins until port is resolved.
    if (!resolvedPort) {
      return res.status(403).json({ error: 'Server initializing' });
    }

    const ports = allowedBrowserPorts(resolvedPort);
    if (!isAllowedBrowserOrigin(origin, req.headers.host, ports, host, extraAllowedOrigins)) {
      if (req.method !== 'GET' || !isPortlessLoopbackOrigin(String(origin))) {
        return res.status(403).json({ error: 'Cross-origin requests are not allowed' });
      }
    }
    next();
  });
  const db = openDatabase(PROJECT_ROOT, { dataDir: RUNTIME_DATA_DIR });
  app.locals.db = db;
  // Seed tutorial data on startup
  const { seedTutorialData } = await import('./db.js');
  seedTutorialData(db);
  // Start backup scheduler
  const { setDataDir: setBackupDataDir, startBackupScheduler: startBackup } = await import('./backup.js');
  setBackupDataDir(RUNTIME_DATA_DIR);
  startBackup(db, PROJECTS_DIR);
  // Wire the upload-destination bridge to this db so multer can route
  // file uploads into baseDir-rooted projects' actual folders.
  projectMetadataLookup = (id) => {
    try { return getProject(db, id)?.metadata ?? null; } catch { return null; }
  };
  configureConnectorCredentialStore(new FileConnectorCredentialStore(RUNTIME_DATA_DIR));
  configureComposioConfigStore(RUNTIME_DATA_DIR);
  composioConnectorProvider.configureCatalogCache(RUNTIME_DATA_DIR);
  composioConnectorProvider.startCatalogRefreshLoop();

  // RoutineService persistence is a thin adapter over the SQLite helpers.
  // Routines are stored as DB rows; the service holds in-memory timers and
  // delegates "list me everything" / "record a run" back to SQLite.
  // Note: RoutineService operates at the system level and lists all routines.
  routineService = new RoutineService({
    list: () => listRoutines(db).map((row) => routineDbRowToContract(row, null)),
    insertRun: (run) => {
      insertRoutineRun(db, {
        id: run.id,
        routineId: run.routineId,
        trigger: run.trigger,
        status: run.status,
        projectId: run.projectId,
        conversationId: run.conversationId,
        agentRunId: run.agentRunId,
        startedAt: run.startedAt,
        completedAt: run.completedAt,
        summary: run.summary,
        error: run.error,
      });
    },
    updateRun: (id, patch) => {
      updateRoutineRun(db, id, patch);
    },
    getLatestRun: (routineId) => getLatestRoutineRun(db, routineId),
  });
  let daemonUrl = `http://127.0.0.1:${port}`;

  // Boot reconcile: any critique_runs row left in 'running' state by a prior
  // daemon crash gets flipped to 'interrupted' with rounds_json.recoveryReason
  // = 'daemon_restart' so the spec's daemon-restart-mid-run failure mode is
  // honored on every boot. staleAfterMs comes from CritiqueConfig, not a
  // hardcoded constant.
  const reconciledStaleRuns = reconcileStaleRuns(db, { staleAfterMs: critiqueCfg.totalTimeoutMs });
  if (reconciledStaleRuns > 0) {
    console.warn(`[critique] reconcileStaleRuns flipped ${reconciledStaleRuns} stale running row(s) to interrupted`);
  }
  const mediaReconcile = reconcileMediaTaskRuntimeOnBoot(db);
  if (mediaReconcile.interrupted > 0 || mediaReconcile.deleted > 0) {
    console.warn(
      `[media] reconcileMediaTasksOnBoot interrupted ${mediaReconcile.interrupted} task(s), ` +
        `deleted ${mediaReconcile.deleted} expired terminal task(s)`,
    );
  }

  if (process.env.OD_CODEX_DISABLE_PLUGINS === '1') {
    console.log('[od] Codex plugins disabled via OD_CODEX_DISABLE_PLUGINS=1');
  }

  // Warm agent-capability probes (e.g. whether the installed Claude Code
  // build advertises --include-partial-messages) so the first /api/chat
  // hits a populated cache even if /api/agents hasn't been called yet.
  void readAppConfig(RUNTIME_DATA_DIR)
    .then((config) => {
      orbitService.configure(config.orbit);
      return detectAgents(config.agentCliEnv ?? {});
    })
    .catch(() => detectAgents().catch(() => {}));

  routineService.start();

  await recoverStaleLiveArtifactRefreshes({ projectsRoot: PROJECTS_DIR }).catch((error) => {
    console.warn('[od] Failed to recover stale live artifact refreshes:', error);
  });

  const OD_WEB_OUTPUT_MODE = process.env.OD_WEB_OUTPUT_MODE;
  const isSSRMode = OD_WEB_OUTPUT_MODE === 'standalone' || OD_WEB_OUTPUT_MODE === 'server';
  const NEXTJS_PORT = parseInt(process.env.PORT || '3000', 10);
  const SSR_STANDALONE_DIR = path.join(PROJECT_ROOT, 'apps', 'web', '.next', 'standalone');

  // Public share/embed pages must be handled by the daemon before the SSR
  // catch-all proxy, otherwise Next.js receives /embed/:token and redirects.
  app.use('/', shareRouter);

  // SSR mode: proxy web requests to Next.js SSR server
  if (isSSRMode && fs.existsSync(SSR_STANDALONE_DIR)) {
    const http = await import('node:http');

    // Proxy all non-API, non-static requests to Next.js SSR server
    app.use((req, res, next) => {
      // Let daemon handle API routes
      if (req.path.startsWith('/api/')) {
        return next();
      }

      // Proxy to Next.js SSR server
      const options = {
        hostname: '127.0.0.1',
        port: NEXTJS_PORT,
        path: req.path,
        method: req.method,
        headers: {
          ...req.headers,
          host: `localhost:${NEXTJS_PORT}`,
          'x-forwarded-for': req.ip,
          'x-forwarded-proto': 'https',
        },
      };

      const proxyReq = http.request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
        proxyRes.pipe(res);
      });

      proxyReq.on('error', (err) => {
        console.error('[od] Proxy to Next.js failed:', err.message);
        if (!res.headersSent) {
          res.status(503).send('Web server temporarily unavailable');
        }
      });

      req.pipe(proxyReq);
    });

    console.log(`[od] SSR mode enabled, proxying web requests to port ${NEXTJS_PORT}`);
  } else if (fs.existsSync(STATIC_DIR)) {
    // Static export mode (original behavior)
    app.use(express.static(STATIC_DIR));
    // SPA fallback: only serve index.html for paths that Next.js SPA can handle
    // (dynamic routes via client-side routing). Static export pages that exist
    // as directories (e.g. /faq, /showcase, /search) are already served by
    // express.static above. Unknown paths return 404 instead of silently
    // serving the homepage.
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      if (req.path.startsWith('/api/') || req.path.startsWith('/_next/')) return next();
      const staticPath = path.join(STATIC_DIR, req.path === '/' ? 'index.html' : req.path);
      // Only fallback if the path maps to a known SPA client-side route prefix
      const spaRoutePrefixes = ['/projects/', '/admin', '/notifications'];
      const isSpaRoute =
        req.path === '/' ||
        req.path.startsWith('/projects') ||
        spaRoutePrefixes.some((p) => req.path.startsWith(p));
      const indexPath = path.join(STATIC_DIR, 'index.html');
      if (isSpaRoute && fs.existsSync(indexPath)) {
        return res.sendFile(indexPath);
      }
      next();
    });
  }

  app.get('/api/health', async (_req, res) => {
    const versionInfo = await readCurrentAppVersionInfo();
    res.json({ ok: true, version: versionInfo.version });
  });

  app.get('/api/version', async (_req, res) => {
    const version = await readCurrentAppVersionInfo();
    res.json({ version });
  });

  registerConnectorRoutes(app, { sendApiError, authorizeToolRequest, projectsRoot: PROJECTS_DIR, requireLocalDaemonRequest });

  registerLiveArtifactRoutes(app, {
    projectsRoot: PROJECTS_DIR,
    requireLocalDaemonRequest,
    toolTokenRegistry,
    emitLiveArtifactEvent,
    emitLiveArtifactRefreshEvent,
    touchProject: () => {},
  });

  // Authentication and user account routes
  const emailConfig = {
    smtpHost: process.env.SMTP_HOST,
    smtpPort: parseInt(process.env.SMTP_PORT ?? '587', 10),
    smtpUser: process.env.SMTP_USER,
    smtpPass: process.env.SMTP_PASS,
    smtpFrom: process.env.SMTP_FROM ?? 'ceo@.taolong.com',
    baseUrl: process.env.APP_BASE_URL ?? 'http://localhost:17573',
  };
  // Auth middleware 鈥?attach odUser to request if Bearer token is present.
  // Does NOT block requests; routes that require auth call requireAuth() themselves.
  // NOTE: This middleware MUST be registered before any /api/* routes so that
  // authenticated routes (e.g. /api/auth/me) can read req.odUser.
  app.use((req, _res, next) => {
    const token = getTokenFromRequest(req);
    if (token) {
      const sessionUser = validateSession(token, db);
      if (sessionUser) {
        (req as any).odUser = { userId: sessionUser.id, email: sessionUser.email };
      }
    }
    next();
  });

  // External MCP server configuration. Open Design connects to these as a
  // CLIENT and surfaces their tools to the underlying agent at spawn time.
  // GET returns user-saved entries plus the built-in template list so the UI
  // can render the "Add MCP server" picker without a second round-trip.
  registerMcpConfigRoutes(app, {
    dataDir: RUNTIME_DATA_DIR,
    resolvedPort: () => resolvedPort,
  });

  app.use('/api/auth', buildAuthRouter(db, emailConfig));
  app.use('/api/points', buildPointsRouter(db));
  app.use('/api/usage', buildUsageRouter(db));
  app.use('/api/admin', buildAdminRouter(db));
  app.use('/api/admin', buildAuditRouter(db));
  app.use('/api/user', buildUserRouter(db));
  app.use('/api/user-skills', buildUserSkillRouter(db));
  app.use('/api', buildSkillFavoritesRouter(db));
  app.use('/api/backups', buildBackupRouter(db));
  app.use('/api/notifications', buildNotificationRouter(db));
  app.use('/api', buildTutorialRouter(db));
  app.use('/api', buildArtifactRouter(db));
  app.use('/api', buildBranchRouter(db));
  configureSearchRouter({
    skillsDir: SKILLS_DIR,
    userSkillsDir: USER_SKILLS_DIR,
    designSystemsDir: DESIGN_SYSTEMS_DIR,
    userDesignSystemsDir: USER_DESIGN_SYSTEMS_DIR,
  });
  app.use('/api/search', buildSearchRouter(db));
  app.use('/api/projects', buildProjectMetaRouter(db));
  configureRecommendationRouter({
    skillsDir: SKILLS_DIR,
    userSkillsDir: USER_SKILLS_DIR,
    designSystemsDir: DESIGN_SYSTEMS_DIR,
    userDesignSystemsDir: USER_DESIGN_SYSTEMS_DIR,
  });
  app.use('/api/recommendations', buildRecommendationRouter(db));
  app.use('/api', buildReviewRouter(db));
  app.use('/api', buildDSFavoritesRouter(db));
  app.use('/api', buildShowcaseRouter(db));
  app.use('/api', buildTestimonialRouter(db));
  app.use('/api', shareRouter);

  app.get('/api/connectors/composio/config', (_req, res) => {
    try {
      res.json(readPublicComposioConfig());
    } catch (err) {
      res.status(500).json({ error: String(err && err.message ? err.message : err) });
    }
  });

  app.put('/api/connectors/composio/config', requireLocalDaemonRequest, (req, res) => {
    try {
      const before = readComposioConfig();
      const cfg = writeComposioConfig(req.body);
      const after = readComposioConfig();
      composioConnectorProvider.clearDiscoveryCache();
      if (!cfg.configured || (before.apiKey && before.apiKey !== after.apiKey)) {
        deleteConnectorCredentialsByProvider('composio');
      }
      res.json(cfg);
    } catch (err) {
      res.status(400).json({ error: String(err && err.message ? err.message : err) });
    }
  });

  // ---- Projects (DB-backed) -------------------------------------------------

  // Soft "what is the user looking at right now in Open Design?" channel. The
  // web UI POSTs the current project + file on every route change;
  // the MCP surface reads it so a coding agent in another repo can
  // resolve "the design I have open" without the user typing the
  // project id. In-memory only - daemon restart clears it.
  /** @type {{ projectId: string; fileName: string | null; ts: number } | null} */
  let activeContext = null;
  const ACTIVE_CONTEXT_TTL_MS = 5 * 60 * 1000;

  // Active context is private to the local machine. The daemon binds
  // 0.0.0.0 by default, so without an origin check a peer on the LAN
  // could read what the user is currently looking at (GET) or spoof
  // it to redirect MCP fallbacks (POST). The web proxies same-origin
  // and the MCP runs in-process via 127.0.0.1, so both legitimate
  // callers pass the check.
  app.post('/api/active', (req, res) => {
    if (!isLocalSameOrigin(req, resolvedPort)) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    try {
      const body = req.body || {};
      if (body.active === false) {
        activeContext = null;
        res.json({ active: false });
        return;
      }
      const projectId = typeof body.projectId === 'string' ? body.projectId : '';
      if (!projectId) {
        sendApiError(res, 400, 'BAD_REQUEST', 'projectId is required');
        return;
      }
      const fileName =
        typeof body.fileName === 'string' && body.fileName.length > 0
          ? body.fileName
          : null;
      activeContext = { projectId, fileName, ts: Date.now() };
      res.json({ active: true, ...activeContext });
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err));
    }
  });

  app.get('/api/active', (req, res) => {
    if (!isLocalSameOrigin(req, resolvedPort)) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    if (!activeContext || Date.now() - activeContext.ts > ACTIVE_CONTEXT_TTL_MS) {
      activeContext = null;
      res.json({ active: false });
      return;
    }
    const project = getProject(db, activeContext.projectId);
    res.json({
      active: true,
      projectId: activeContext.projectId,
      projectName: project?.name ?? null,
      fileName: activeContext.fileName,
      ts: activeContext.ts,
      ageMs: Date.now() - activeContext.ts,
    });
  });

  // Surfaces the absolute paths to the daemon's Node-compatible runtime and
  // CLI entry so the Settings 鈫?MCP server panel can render snippets that work
  // even when `od` isn't on the user's PATH (the common case for source clones
  // - and macOS/Linux ship a /usr/bin/od octal-dump tool that shadows ours
  // anyway). Cached for 5s because the panel pings on every open and these
  // paths cannot change without a daemon restart.
  registerMcpInstallInfoRoute(app, {
    cliPath: OD_BIN,
    dataDir: RUNTIME_DATA_DIR,
    resolvedPort: () => resolvedPort,
  });

  // 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€
  // External MCP server OAuth 鈥?daemon-owned authorization flow.
  //
  // Replaces per-spawn `mcp-remote` subprocesses. The token is stored
  // server-side in <dataDir>/mcp-tokens.json and injected as a Bearer
  // header into the `.mcp.json` we write for Claude Code at spawn time.
  // The redirect URI points at THIS daemon's public origin so the flow
  // works the same in local dev (loopback) and in cloud deployments
  // where OD_PUBLIC_BASE_URL pins the externally-routable URL.
  // 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€

  registerMcpOAuthRoutes(app, {
    dataDir: RUNTIME_DATA_DIR,
    resolvedPort: () => resolvedPort,
  });

  app.get('/api/projects', (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const latestRunStatuses = listLatestProjectRunStatuses(db, user.userId);
      const awaitingInputProjects = listProjectsAwaitingInput(db, user.userId);
      const activeRunStatuses = new Map();
      for (const run of design.runs.list()) {
        if (!run.projectId) continue;
        // Only include run statuses for projects belonging to this user
        const project = getProject(db, run.projectId, user.userId);
        if (!project) continue;
        const runStatus = projectStatusFromRun(run);
        if (design.runs.isTerminal(run.status)) {
          const existing = latestRunStatuses.get(run.projectId);
          if (!existing || run.updatedAt > (existing.updatedAt ?? 0)) {
            latestRunStatuses.set(run.projectId, runStatus);
          }
        } else {
          const existing = activeRunStatuses.get(run.projectId);
          if (!existing || run.updatedAt > (existing.updatedAt ?? 0)) {
            activeRunStatuses.set(run.projectId, runStatus);
          }
        }
      }
      /** @type {import('@taolong/contracts').ProjectsResponse} */
      const body = {
        projects: listProjects(db, user.userId).map((project) => ({
          ...project,
          status: composeProjectDisplayStatus(
            activeRunStatuses.get(project.id) ??
              latestRunStatuses.get(project.id) ?? { value: 'not_started' },
            awaitingInputProjects,
            project.id,
          ),
        })),
      };
      res.json(body);
    } catch (err) {
      sendApiError(res, 500, 'INTERNAL_ERROR', String(err));
    }
  });

  function projectStatusFromRun(run) {
    return {
      value: normalizeProjectDisplayStatus(run.status),
      updatedAt: run.updatedAt,
      runId: run.id,
    };
  }

  app.post('/api/projects', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const { id, name, skillId, designSystemId, pendingPrompt, metadata, draftCount } =
        req.body || {};
      if (typeof id !== 'string' || !/^[A-Za-z0-9._-]{1,128}$/.test(id)) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'invalid project id');
      }
      if (typeof name !== 'string' || !name.trim()) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'name required');
      }

      // Validate and cap draftCount (1-4)
      const validatedDraftCount = (typeof draftCount === 'number' && draftCount >= 1 && draftCount <= 4)
        ? Math.floor(draftCount)
        : 1;

      // baseDir is privileged: it lets a project root directly inside the
      // user's filesystem. The /api/import/folder endpoint is the only
      // path that's allowed to set it, because that's where realpath() +
      // RUNTIME_DATA_DIR reentry checks live. Block client-supplied
      // metadata.baseDir on this generic create endpoint so an attacker
      // can't smuggle e.g. /etc through here. Same rule for
      // originalBaseDir / importedFrom='folder' 鈥?only the import path
      // owns those state fields.
      //
      // PR #974: also block client-supplied `fromTrustedPicker` here.
      // Only the desktop HMAC-gated import flow is allowed to stamp that
      // marker; any other route attempting to set it would let a
      // compromised renderer launder an attacker-controlled baseDir
      // through a future codepath that trusted the flag.
      if (metadata && typeof metadata === 'object') {
        if ('baseDir' in metadata) {
          return sendApiError(
            res, 400, 'BAD_REQUEST',
            'baseDir can only be set via POST /api/import/folder',
          );
        }
        if ('fromTrustedPicker' in metadata) {
          return sendApiError(
            res, 400, 'BAD_REQUEST',
            'fromTrustedPicker can only be set via POST /api/import/folder',
          );
        }
      }
      const now = Date.now();

      // Build metadata with draft info
      const enrichedMetadata = metadata && typeof metadata === 'object'
        ? {
            ...metadata,
            draftCount: validatedDraftCount > 1 ? validatedDraftCount : undefined,
            ...(Array.isArray(metadata.linkedDirs)
              ? (() => {
                  const v = validateLinkedDirs(metadata.linkedDirs);
                  return v.error ? {} : { linkedDirs: v.dirs };
                })()
              : {}),
          }
        : (validatedDraftCount > 1 ? { draftCount: validatedDraftCount } : null);

      const project = insertProject(db, {
        id,
        userId: user.userId,
        name: name.trim(),
        skillId: skillId ?? null,
        designSystemId: designSystemId ?? null,
        pendingPrompt: pendingPrompt || null,
        metadata: enrichedMetadata,
        createdAt: now,
        updatedAt: now,
      });

      // Create conversations for each draft
      const drafts: { draftIndex: number; conversationId: string }[] = [];

      if (validatedDraftCount > 1) {
        // Create multiple conversations, one per draft
        for (let i = 0; i < validatedDraftCount; i++) {
          const cid = randomId();
          const conversationMetadata = {
            draftIndex: i,
            totalDrafts: validatedDraftCount,
            brief: pendingPrompt || '',
          };
          insertConversation(db, {
            id: cid,
            projectId: id,
            title: `Draft ${i + 1} of ${validatedDraftCount}`,
            createdAt: now,
            updatedAt: now,
          });
          drafts.push({ draftIndex: i, conversationId: cid });
        }
      } else {
        // Single draft: create one conversation
        const cid = randomId();
        insertConversation(db, {
          id: cid,
          projectId: id,
          title: null,
          createdAt: now,
          updatedAt: now,
        });
        drafts.push({ draftIndex: 0, conversationId: cid });
      }

      // Record skill usage if a skill was used to create this project
      if (skillId) {
        recordSkillUsage(db, user.userId, skillId, id);
      }
      // Record design system usage if a design system was used to create this project
      if (designSystemId) {
        recordDesignSystemUsage(db, user.userId, designSystemId, id);
      }
      // For "from template" projects, seed the chosen template's snapshot
      // HTML into the new project folder so the agent can Read/edit files
      // on disk (the system prompt also embeds them, but a real on-disk
      // copy lets the agent treat them as the project's working state).
      if (
        metadata &&
        typeof metadata === 'object' &&
        metadata.kind === 'template' &&
        typeof metadata.templateId === 'string'
      ) {
        const tpl = getTemplate(db, metadata.templateId, user.userId);
        if (tpl && Array.isArray(tpl.files) && tpl.files.length > 0) {
          await ensureProject(PROJECTS_DIR, id);
          for (const f of tpl.files) {
            if (
              !f ||
              typeof f.name !== 'string' ||
              typeof f.content !== 'string'
            ) {
              continue;
            }
            try {
              await writeProjectFile(
                PROJECTS_DIR,
                id,
                f.name,
                Buffer.from(f.content, 'utf8'),
              );
            } catch {
              // Skip individual file failures 鈥?the template snapshot is
              // best-effort; the agent still has the embedded copy.
            }
          }
        }
      }

      // Return response with drafts info
      /** @type {import('@taolong/contracts').CreateProjectResponse} */
      const body = validatedDraftCount > 1
        ? {
            project,
            drafts: drafts.map((d) => ({
              draftIndex: d.draftIndex,
              conversationId: d.conversationId,
            })),
          }
        : { project, conversationId: drafts[0]!.conversationId };
      res.json(body);
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err));
    }
  });

  app.post(
    '/api/import/claude-design',
    importUpload.single('file'),
    async (req, res) => {
      try {
        const user = getAuthContext(req);
        if (!user) {
          return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
        }
        if (!req.file)
          return res.status(400).json({ error: 'zip file required' });
        const originalName =
          req.file.originalname || 'Claude Design export.zip';
        if (!/\.zip$/i.test(originalName)) {
          fs.promises.unlink(req.file.path).catch(() => {});
          return res.status(400).json({ error: 'expected a .zip file' });
        }
        const id = randomId();
        const now = Date.now();
        const baseName =
          originalName.replace(/\.zip$/i, '').trim() || 'Claude Design import';
        const imported = await importClaudeDesignZip(
          req.file.path,
          projectDir(PROJECTS_DIR, id),
        );
        fs.promises.unlink(req.file.path).catch(() => {});

        const project = insertProject(db, {
          id,
          userId: user.userId,
          name: baseName,
          skillId: null,
          designSystemId: null,
          pendingPrompt: `Imported from Claude Design ZIP: ${originalName}. Continue editing ${imported.entryFile}.`,
          metadata: {
            kind: 'prototype',
            importedFrom: 'claude-design',
            entryFile: imported.entryFile,
            sourceFileName: originalName,
          },
          createdAt: now,
          updatedAt: now,
        });
        const cid = randomId();
        insertConversation(db, {
          id: cid,
          projectId: id,
          title: 'Imported Claude Design project',
          createdAt: now,
          updatedAt: now,
        });
        setTabs(db, id, [imported.entryFile], imported.entryFile);
        res.json({
          project,
          conversationId: cid,
          entryFile: imported.entryFile,
          files: imported.files,
        });
      } catch (err) {
        if (req.file?.path) fs.promises.unlink(req.file.path).catch(() => {});
        res.status(400).json({ error: String(err) });
      }
    },
  );

  // Import an existing local folder as a project. The user picks a folder
  // and OD works inside it directly: every write goes to metadata.baseDir.
  // No copy, no shadow tree 鈥?the user owns the workspace and is
  // responsible for their own version control (git, time machine, etc.),
  // mirroring how Cursor / Claude Code / Aider behave.
  //
  // PR #974 trust boundary: when the desktop main process has registered
  // an auth secret with the daemon (REGISTER_DESKTOP_AUTH sidecar IPC),
  // every request here must carry an HMAC token in
  // `X-OD-Desktop-Import-Token` that binds nonce + expiry + baseDir to
  // the picker-originated path. Without that gate a compromised renderer
  // could call this route directly with an arbitrary absolute path and
  // then call `openPath(projectId)` on the resulting project to reveal
  // attacker-chosen filesystem locations in Finder/Explorer.
  app.post('/api/import/folder', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const { baseDir, name, skillId, designSystemId } = req.body || {};
      if (typeof baseDir !== 'string' || !baseDir.trim()) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'baseDir required');
      }
      // PR #974 round-4 P1: the gate is fail-CLOSED, not fail-open.
      //
      // Three branches:
      //   1. Gate inactive (web-only daemon, no secret ever registered,
      //      no env-var pinning): accept request as before.
      //   2. Gate active but secret unavailable (env-var-pinned daemon
      //      that has not yet received REGISTER_DESKTOP_AUTH, OR a
      //      daemon-restart edge where the desktop main process holds
      //      a secret the new daemon process doesn't know about): 503
      //      "desktop auth required; secret not yet registered". The
      //      renderer cannot bypass by hitting the route directly during
      //      the desktop's startup window or after a daemon crash, and
      //      the desktop's own pickAndImport flow can retry.
      //   3. Gate active with secret registered: require + verify HMAC
      //      bound to the EXACT request-body baseDir (no `.trim()` here).
      //      Round-5 (lefarcen P3) closes the binding gap by trimming on
      //      the DESKTOP side before signing and POSTing, so the desktop-
      //      signed string, the request body, the HMAC-verified string,
      //      and the realpath() input are all the same. The daemon side
      //      retains a defensive `baseDir.trim()` below for *web-mode*
      //      callers (no HMAC, no desktop trim) where a user-typed path
      //      with edge whitespace would otherwise fail isAbsolute(); for
      //      desktop traffic the trim is provably a no-op.
      const desktopImportGate = validateDesktopImportTokenGate(
        baseDir,
        req.get(DESKTOP_IMPORT_TOKEN_HEADER),
      );
      if (!desktopImportGate.ok) {
        return sendApiError(
          res,
          desktopImportGate.status,
          desktopImportGate.code,
          desktopImportGate.message,
          desktopImportGate.options,
        );
      }
      const trustedPickerImport = desktopImportGate.trustedPickerImport;
      // Round-5 (lefarcen P3): defensive trim for *web-mode* callers
      // where the request body baseDir may carry edge whitespace
      // (path.isAbsolute("  /foo  ") returns false). Desktop callers
      // already trim picker output before signing so this is a no-op
      // for them and HMAC-binding is preserved end-to-end.
      const trimmedInput = baseDir.trim();
      if (!path.isAbsolute(path.normalize(trimmedInput))) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'baseDir must be absolute');
      }
      // Resolve symlinks once at import and persist the canonical path.
      // Without this, a user-controlled symlink (e.g. ~/sneaky 鈫?/etc) at
      // baseDir would let writeProjectFile escape the project sandbox at
      // every later call: resolveSafe checks the *literal* baseDir, but
      // the OS follows the symlink at write time. realpath() collapses
      // the chain so the stored baseDir == what the kernel will write to.
      let normalizedPath: string;
      try {
        normalizedPath = await fs.promises.realpath(trimmedInput);
      } catch {
        return sendApiError(res, 400, 'BAD_REQUEST', 'folder not found');
      }
      // realpath resolved 鈫?lstat the canonical path to ensure it's a
      // real directory, not another symlink (defense-in-depth).
      let dirStat;
      try {
        dirStat = await fs.promises.lstat(normalizedPath);
      } catch {
        return sendApiError(res, 400, 'BAD_REQUEST', 'folder not found');
      }
      if (!dirStat.isDirectory()) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'path must be a directory');
      }
      // Prevent importing the data directory into itself (post-realpath so
      // a symlink pointing into RUNTIME_DATA_DIR is also caught). Compare
      // against the canonical alias because `normalizedPath` is the import
      // folder's realpath; on macOS the data dir at /var/... resolves to
      // /private/var/... and would never start-with the user-shaped path.
      if (
        normalizedPath === RUNTIME_DATA_DIR_CANONICAL ||
        normalizedPath.startsWith(RUNTIME_DATA_DIR_CANONICAL + path.sep)
      ) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'cannot import the data directory');
      }

      const id = randomId();
      const now = Date.now();
      const projectName =
        typeof name === 'string' && name.trim()
          ? name.trim()
          : path.basename(normalizedPath);
      const entryFile = await detectEntryFile(normalizedPath);

      const project = insertProject(db, {
        id,
        userId: user.userId,
        name: projectName,
        skillId: skillId ?? null,
        designSystemId: designSystemId ?? null,
        pendingPrompt: null,
        metadata: {
          kind: 'prototype',
          baseDir: normalizedPath,
          importedFrom: 'folder',
          entryFile,
          // PR #974: stamp the project as trusted-picker-originated when
          // the import passed the desktop HMAC gate. The desktop main
          // process refuses to forward `shell.openPath` for folder-imported
          // projects whose metadata lacks this flag, so renderer JS cannot
          // turn an existing folder-imported project (or one created
          // through some future bypass) into an arbitrary file-manager
          // reveal. Web-only deployments (no secret registered) intentionally
          // do not stamp this field 鈥?there is no `shell.openPath` surface
          // on browser builds, so the marker only matters where the bridge
          // exists.
          ...(trustedPickerImport ? { fromTrustedPicker: true as const } : {}),
        },
        createdAt: now,
        updatedAt: now,
      });

      const cid = randomId();
      insertConversation(db, {
        id: cid,
        projectId: id,
        title: `Imported from ${projectName}`,
        createdAt: now,
        updatedAt: now,
      });
      if (entryFile) setTabs(db, id, [entryFile], entryFile);
      /** @type {import('@taolong/contracts').ImportFolderResponse} */
      const body = { project, conversationId: cid, entryFile };
      res.json(body);
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err));
    }
  });

  app.get('/api/projects/:id', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    const project = getProject(db, req.params.id, user.userId);
    if (!project)
      return sendApiError(res, 404, 'PROJECT_NOT_FOUND', 'not found');
    const resolvedDir = resolveProjectDir(PROJECTS_DIR, project.id, project.metadata);
    /** @type {import('@taolong/contracts').ProjectDetailResponse} */
    const body = { project, resolvedDir };
    res.json(body);
  });

  // GET /api/projects/:id/drafts - Get all drafts for a project
  app.get('/api/projects/:id/drafts', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    const project = getProject(db, req.params.id, user.userId);
    if (!project)
      return sendApiError(res, 404, 'PROJECT_NOT_FOUND', 'not found');

    // Get all conversations for this project (each represents a draft)
    const conversations = listConversations(db, req.params.id);

    /** @type {import('@taolong/contracts').ProjectDraftsResponse} */
    const body = {
      drafts: conversations.map((conv, index) => ({
        draftIndex: index,
        conversationId: conv.id,
        title: conv.title,
      })),
    };
    res.json(body);
  });

  app.patch('/api/projects/:id', (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const patch = req.body || {};
      // baseDir / folder-import state is privileged: it's set only by the
      // import endpoint and otherwise immutable. Two failure modes to
      // guard against here:
      //   1. Explicit attempt to change baseDir 鈫?reject with 400.
      //   2. A regular metadata patch that *omits* baseDir (e.g. a UI
      //      that only edits linkedDirs sends `{ metadata: { kind, linkedDirs } }`).
      //      updateProject() replaces metadata wholesale, so without
      //      preservation the existing baseDir gets wiped and the project
      //      detaches from the user's folder 鈥?subsequent reads/writes
      //      silently fall back to .od/projects/<id>.
      // For case 2 we re-stamp the immutable fields from the existing
      // project record onto the incoming patch so the user can keep
      // patching other metadata without ever losing their import root.
      if (patch.metadata && typeof patch.metadata === 'object') {
        const existing = getProject(db, req.params.id, user.userId);
        const existingMeta = existing?.metadata;
        // PR #974: `fromTrustedPicker` is privileged the same way `baseDir`
        // is. Reject any attempt to acquire or flip it through PATCH; the
        // import-folder route is the single source of truth. Allow PATCH
        // bodies that re-spread the existing `true` marker (the linked-
        // folder UI does that whenever it edits linkedDirs) 鈥?only reject
        // when the incoming value differs from the persisted one. Per
        // round-7 lefarcen P2.
        if ('fromTrustedPicker' in patch.metadata
            && patch.metadata.fromTrustedPicker !== existingMeta?.fromTrustedPicker) {
          return sendApiError(
            res, 400, 'BAD_REQUEST',
            'fromTrustedPicker can only be set via POST /api/import/folder',
          );
        }
        if (existingMeta?.baseDir) {
          if ('baseDir' in patch.metadata && patch.metadata.baseDir !== existingMeta.baseDir) {
            return sendApiError(
              res, 400, 'BAD_REQUEST',
              'baseDir is immutable after import; use a new import to change it',
            );
          }
          patch.metadata = {
            ...patch.metadata,
            baseDir: existingMeta.baseDir,
            ...(existingMeta.importedFrom === 'folder'
              ? { importedFrom: 'folder' }
              : {}),
            // Preserve the trusted-picker marker when the existing project
            // had it, so downstream PATCH calls that omit metadata fields
            // do not silently strip the flag and re-open the bypass.
            ...(existingMeta.fromTrustedPicker === true
              ? { fromTrustedPicker: true as const }
              : {}),
          };
        } else if ('baseDir' in patch.metadata) {
          // Non-imported project trying to acquire a baseDir 鈫?reject (only
          // /api/import/folder can set it).
          return sendApiError(
            res, 400, 'BAD_REQUEST',
            'baseDir can only be set via POST /api/import/folder',
          );
        }
      }
      if (patch.metadata?.linkedDirs) {
        const validated = validateLinkedDirs(patch.metadata.linkedDirs);
        if (validated.error) {
          return sendApiError(res, 400, 'INVALID_LINKED_DIR', validated.error);
        }
        patch.metadata.linkedDirs = validated.dirs;
      }
      const project = updateProject(db, req.params.id, user.userId, patch);
      if (!project)
        return sendApiError(res, 404, 'PROJECT_NOT_FOUND', 'not found');
      /** @type {import('@taolong/contracts').ProjectResponse} */
      const body = { project };
      res.json(body);
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err));
    }
  });

  // Archive (soft delete) a project
  app.post('/api/projects/:id/archive-project', (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const changes = archiveProject(db, req.params.id, user.userId);
      if (changes === 0) {
        return sendApiError(res, 404, 'PROJECT_NOT_FOUND', 'not found or already archived');
      }
      const deletedAt = Date.now();
      res.json({ archived: true, deletedAt });
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err));
    }
  });

  // Restore a project from archive
  app.patch('/api/projects/:id/restore', (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const changes = restoreProject(db, req.params.id, user.userId);
      if (changes === 0) {
        return sendApiError(res, 404, 'PROJECT_NOT_FOUND', 'not found');
      }
      res.json({ restored: true });
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err));
    }
  });

  // List archived projects
  app.get('/api/projects/archived', (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const limit = Math.min(parseInt(String(req.query.limit || '50'), 10), 100);
      const offset = parseInt(String(req.query.offset || '0'), 10);
      const result = listArchivedProjects(db, user.userId, { limit, offset });
      res.json(result);
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err));
    }
  });

  // Permanently delete a project
  app.delete('/api/projects/:id/permanent', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const changes = permanentlyDeleteProject(db, req.params.id, user.userId);
      if (changes === 0) {
        return sendApiError(res, 404, 'PROJECT_NOT_FOUND', 'not found or not archived');
      }
      await removeProjectDir(PROJECTS_DIR, req.params.id).catch(() => {});
      res.json({ permanentlyDeleted: true });
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err));
    }
  });

  // Empty recycle bin
  app.post('/api/projects/recycle-bin/empty', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const count = emptyRecycleBin(db, user.userId);
      res.json({ deletedCount: count });
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err));
    }
  });

  // Soft delete - archive the project (for backwards compatibility)
  app.delete('/api/projects/:id', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const changes = archiveProject(db, req.params.id, user.userId);
      if (changes === 0) {
        // Project not found or already archived - use permanent delete instead
        const project = getProject(db, req.params.id, user.userId);
        if (project) {
          // Project exists but not archived (edge case) - still archive it
          const archiveChanges = archiveProject(db, req.params.id, user.userId);
          if (archiveChanges > 0) {
            return res.json({ archived: true });
          }
        }
        return sendApiError(res, 404, 'PROJECT_NOT_FOUND', 'not found');
      }
      res.json({ archived: true });
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err));
    }
  });

  // SSE stream of file-changed events for a project. Drives preview live-reload.
  // Receipt of a `file-changed` event triggers a file-list refresh, which
  // propagates new mtimes through to FileViewer iframes (the URL-load
  // `?v=${mtime}` cache-bust from PR #384 then reloads the iframe automatically).
  // Subscribers come and go as users open/close project tabs; the underlying
  // chokidar watcher is refcounted in project-watchers.ts so we never hold
  // descriptors for projects no UI is looking at.
  app.get('/api/projects/:id/events', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return sendApiError(res, 404, 'PROJECT_NOT_FOUND', 'not found');
    }
    let sub;
    try {
      const sse = createSseResponse(res);
      const projectEventSink = (payload) => {
        sse.send(payload.type, payload);
      };
      let sinks = activeProjectEventSinks.get(req.params.id);
      if (!sinks) {
        sinks = new Set();
        activeProjectEventSinks.set(req.params.id, sinks);
      }
      sinks.add(projectEventSink);
      const watchProject = getProject(db, req.params.id, user.userId);
      sub = subscribeFileEvents(PROJECTS_DIR, req.params.id, (evt) => {
        sse.send('file-changed', evt);
      }, { metadata: watchProject?.metadata });
      sub.ready.then(() => sse.send('ready', { projectId: req.params.id })).catch(() => {});
      const cleanup = () => {
        if (sub) {
          const { unsubscribe } = sub;
          sub = null;
          Promise.resolve(unsubscribe()).catch(() => {});
        }
        const currentSinks = activeProjectEventSinks.get(req.params.id);
        currentSinks?.delete(projectEventSink);
        if (currentSinks?.size === 0) activeProjectEventSinks.delete(req.params.id);
      };
      res.on('close', cleanup);
      res.on('finish', cleanup);
    } catch (err) {
      if (sub) Promise.resolve(sub.unsubscribe()).catch(() => {});
      if (!res.headersSent) sendApiError(res, 400, 'BAD_REQUEST', String(err?.message || err));
    }
  });

  let reportProjectMessageRunCompletion: ProjectConversationRunCompletionReporter = () => false;
  registerProjectConversationRoutes(app, {
    db,
    getAuthContext,
    getProject,
    listConversations,
    insertConversation,
    getConversation,
    updateConversation,
    deleteConversation,
    listMessages,
    upsertMessage,
    listPreviewComments,
    upsertPreviewComment,
    updatePreviewCommentStatus,
    deletePreviewComment,
    updateProject,
    reportProjectMessageRunCompletion: (input) => reportProjectMessageRunCompletion(input),
    randomId,
  });

  // ---- Tabs -----------------------------------------------------------------

  app.get('/api/projects/:id/tabs', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return res.status(404).json({ error: 'project not found' });
    }
    res.json(listTabs(db, req.params.id));
  });

  app.put('/api/projects/:id/tabs', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return res.status(404).json({ error: 'project not found' });
    }
    const { tabs = [], active = null } = req.body || {};
    if (!Array.isArray(tabs) || !tabs.every((t) => typeof t === 'string')) {
      return res.status(400).json({ error: 'tabs must be string[]' });
    }
    const result = setTabs(
      db,
      req.params.id,
      tabs,
      typeof active === 'string' ? active : null,
    );
    res.json(result);
  });

  // ---- Templates ----------------------------------------------------------
  // User-saved snapshots of a project's HTML files. Surfaced in the
  // "From template" tab of the new-project panel so a user can spin up
  // a fresh project pre-seeded with another project's design as a
  // starting point. Created via the project's Share menu (snapshots
  // every .html file in the project folder at the moment of save).

  app.get('/api/templates', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    res.json({ templates: listTemplates(db, user.userId) });
  });

  app.get('/api/templates/:id', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    const t = getTemplate(db, req.params.id, user.userId);
    if (!t) return res.status(404).json({ error: 'not found' });
    res.json({ template: t });
  });

  app.post('/api/templates', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const { name, description, sourceProjectId } = req.body || {};
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ error: 'name required' });
      }
      if (typeof sourceProjectId !== 'string') {
        return res.status(400).json({ error: 'sourceProjectId required' });
      }
      const sourceProject = getProject(db, sourceProjectId, user.userId);
      if (!sourceProject) {
        return res.status(404).json({ error: 'source project not found' });
      }
      // Snapshot every HTML / sketch / text file in the source project.
      // We deliberately skip binary uploads 鈥?templates are about the
      // generated design, not the user's reference imagery.
      const files = await listFiles(PROJECTS_DIR, sourceProjectId, {
        metadata: sourceProject.metadata,
      });
      const snapshot = [];
      for (const f of files) {
        if (f.kind !== 'html' && f.kind !== 'text' && f.kind !== 'code')
          continue;
        const entry = await readProjectFile(
          PROJECTS_DIR,
          sourceProjectId,
          f.name,
          sourceProject.metadata,
        );
        if (entry && Buffer.isBuffer(entry.buffer)) {
          snapshot.push({
            name: f.name,
            content: entry.buffer.toString('utf8'),
          });
        }
      }
      const t = insertTemplate(db, {
        id: randomId(),
        userId: user.userId,
        name: name.trim(),
        description: typeof description === 'string' ? description : null,
        sourceProjectId,
        files: snapshot,
        createdAt: Date.now(),
      });
      res.json({ template: t });
    } catch (err) {
      res.status(400).json({ error: String(err) });
    }
  });

  app.delete('/api/templates/:id', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    deleteTemplate(db, req.params.id, user.userId);
    res.json({ ok: true });
  });

  registerAgentRegistryRoutes(app, { dataDir: RUNTIME_DATA_DIR });

  app.get('/api/skills', async (_req, res) => {
    try {
      const skills = await listAllSkills();
      // Strip full body + on-disk dir from the listing 鈥?frontend fetches the
      // body via /api/skills/:id when needed (keeps the listing payload small).
      res.json({
        skills: skills.map(({ body, dir: _dir, ...rest }) => ({
          ...rest,
          hasBody: typeof body === 'string' && body.length > 0,
        })),
      });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.get('/api/skills/:id', async (req, res) => {
    try {
      const skills = await listAllSkills();
      const skill = findSkillById(skills, req.params.id);
      if (!skill) return res.status(404).json({ error: 'skill not found' });
      const { dir: _dir, ...serializable } = skill;
      res.json(serializable);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Codex hatch-pet registry 鈥?pets packaged by the upstream `hatch-pet`
  // skill under `${CODEX_HOME:-$HOME/.codex}/pets/`. Surfaced so the web
  // pet settings can offer one-click adoption of recently-hatched pets.
  app.get('/api/codex-pets', async (_req, res) => {
    try {
      const result = await listCodexPets({
        baseUrl: '',
        bundledRoot: BUNDLED_PETS_DIR,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // One-click community sync. Hits the Codex Pet Share + j20 Hatchery
  // catalogs and drops every pet into `${CODEX_HOME:-$HOME/.codex}/pets/`
  // so `GET /api/codex-pets` (and the web Pet settings) pick them up
  // immediately. The body is intentionally tiny 鈥?we keep the heavier
  // tuning knobs (`--limit`, `--concurrency`) on the CLI script and
  // only surface `force` + `source` here.
  app.post('/api/codex-pets/sync', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const sourceRaw = typeof body.source === 'string' ? body.source : 'all';
      const source =
        sourceRaw === 'petshare' || sourceRaw === 'hatchery'
          ? sourceRaw
          : 'all';
      const result = await syncCommunityPets({
        source,
        force: Boolean(body.force),
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: String((err && err.message) || err) });
    }
  });

  app.get('/api/codex-pets/:id/spritesheet', async (req, res) => {
    try {
      const sheet = await readCodexPetSpritesheet(req.params.id, {
        bundledRoot: BUNDLED_PETS_DIR,
      });
      if (!sheet) {
        return res
          .status(404)
          .type('text/plain')
          .send('codex pet spritesheet not found');
      }
      const mime =
        sheet.ext === 'webp'
          ? 'image/webp'
          : sheet.ext === 'gif'
            ? 'image/gif'
            : 'image/png';
      res.type(mime);
      // Same-origin callers (the web app proxies `/api/*` through to
      // the daemon, so PetSettings adoption fetches arrive same-origin)
      // do not need any CORS header here. We only echo
      // `Access-Control-Allow-Origin` for sandboxed iframes / data:
      // URIs (Origin: null) which need it to draw the bytes onto a
      // canvas without tainting. Local pet bytes should not be exposed
      // to arbitrary third-party origins via a wildcard ACAO.
      if (req.headers.origin === 'null') {
        res.setHeader('Access-Control-Allow-Origin', 'null');
      }
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(sheet.absPath);
    } catch (err) {
      res.status(500).type('text/plain').send(String(err));
    }
  });

  app.get('/api/design-systems', async (_req, res) => {
    try {
      const systems = await listAllDesignSystems();
      res.json({
        designSystems: systems.map(({ body, ...rest }) => rest),
      });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.get('/api/design-systems/:id', async (req, res) => {
    try {
      const body =
        (await readDesignSystem(DESIGN_SYSTEMS_DIR, req.params.id)) ??
        (await readDesignSystem(USER_DESIGN_SYSTEMS_DIR, req.params.id));
      if (body === null)
        return res.status(404).json({ error: 'design system not found' });
      res.json({ id: req.params.id, body });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.get('/api/prompt-templates', async (_req, res) => {
    try {
      const templates = await listPromptTemplates(PROMPT_TEMPLATES_DIR);
      res.json({
        promptTemplates: templates.map(({ prompt: _prompt, ...rest }) => rest),
      });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.get('/api/prompt-templates/:surface/:id', async (req, res) => {
    try {
      const tpl = await readPromptTemplate(
        PROMPT_TEMPLATES_DIR,
        req.params.surface,
        req.params.id,
      );
      if (!tpl)
        return res.status(404).json({ error: 'prompt template not found' });
      res.json({ promptTemplate: tpl });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Showcase HTML for a design system 鈥?palette swatches, typography
  // samples, sample components, and the full DESIGN.md rendered as prose.
  // Built at request time from the on-disk DESIGN.md so any update to the
  // file shows up on the next view, no rebuild needed.
  app.get('/api/design-systems/:id/preview', async (req, res) => {
    try {
      const body =
        (await readDesignSystem(DESIGN_SYSTEMS_DIR, req.params.id)) ??
        (await readDesignSystem(USER_DESIGN_SYSTEMS_DIR, req.params.id));
      if (body === null)
        return res.status(404).type('text/plain').send('not found');
      const html = renderDesignSystemPreview(req.params.id, body);
      res.type('text/html').send(html);
    } catch (err) {
      res.status(500).type('text/plain').send(String(err));
    }
  });

  // Marketing-style showcase derived from the same DESIGN.md 鈥?full landing
  // page parameterised by the system's tokens. Same lazy-render strategy as
  // /preview: built at request time, no caching.
  app.get('/api/design-systems/:id/showcase', async (req, res) => {
    try {
      const body =
        (await readDesignSystem(DESIGN_SYSTEMS_DIR, req.params.id)) ??
        (await readDesignSystem(USER_DESIGN_SYSTEMS_DIR, req.params.id));
      if (body === null)
        return res.status(404).type('text/plain').send('not found');
      const html = renderDesignSystemShowcase(req.params.id, body);
      res.type('text/html').send(html);
    } catch (err) {
      res.status(500).type('text/plain').send(String(err));
    }
  });

  // Pre-built example HTML for a skill 鈥?what a typical artifact from this
  // skill looks like. Lets users browse skills without running an agent.
  //
  // The skill's `id` (from SKILL.md frontmatter `name`) can differ from its
  // on-disk folder name (e.g. id `magazine-web-ppt` lives in `skills/guizang-ppt/`),
  // so we resolve the actual directory via listSkills() rather than guessing.
  //
  // Resolution order:
  //   1. Derived id (`<parent>:<child>`):
  //      <parentDir>/examples/<child>.html 鈥?pre-baked single-file sample.
  //      Subfolder layouts (e.g. live-artifact's
  //      `examples/<name>/template.html`) are intentionally not served:
  //      they still contain `{{data.x}}` placeholders that only the
  //      daemon-side renderer fills in, and serving the raw template
  //      would render visible placeholder braces in the gallery.
  //   2. <skillDir>/example.html 鈥?fully-baked static example (preferred)
  //   3. <skillDir>/assets/template.html  +
  //      <skillDir>/assets/example-slides.html 鈥?assemble at request time
  //      by replacing the `<!-- SLIDES_HERE -->` marker with the snippet
  //      and patching the placeholder <title>. Lets a skill ship one
  //      canonical seed plus a small content fragment, so the example
  //      never drifts from the seed.
  //   4. <skillDir>/assets/template.html 鈥?raw template, no content slides
  //   5. <skillDir>/assets/index.html 鈥?generic fallback
  //   6. First .html in <skillDir>/examples/ 鈥?used as a friendly fallback
  //      so a skill that aggregates examples (like live-artifact) still has
  //      a real preview on its parent card instead of returning 404.
  app.get('/api/skills/:id/example', async (req, res) => {
    try {
      const skills = await listAllSkills();

      // 1. Derived `<parent>:<child>` id 鈥?resolve straight to the matching
      // file under <parentDir>/examples/. Done before findSkillById so the
      // parent's normal fallback chain never accidentally serves a stale
      // file when a sample is missing (we'd rather 404 explicitly).
      const derived = splitDerivedSkillId(req.params.id);
      if (derived) {
        const parent = findSkillById(skills, derived.parentId);
        if (!parent) {
          return res.status(404).type('text/plain').send('skill not found');
        }
        const candidate = path.join(
          parent.dir,
          'examples',
          `${derived.childKey}.html`,
        );
        if (fs.existsSync(candidate)) {
          const html = await fs.promises.readFile(candidate, 'utf8');
          return res
            .type('text/html')
            .send(rewriteSkillAssetUrls(html, parent.id));
        }
        return res
          .status(404)
          .type('text/plain')
          .send('derived example not found');
      }

      const skill = findSkillById(skills, req.params.id);
      if (!skill) {
        return res.status(404).type('text/plain').send('skill not found');
      }

      const baked = path.join(skill.dir, 'example.html');
      if (fs.existsSync(baked)) {
        const html = await fs.promises.readFile(baked, 'utf8');
        return res
          .type('text/html')
          .send(rewriteSkillAssetUrls(html, skill.id));
      }

      const tpl = path.join(skill.dir, 'assets', 'template.html');
      const slides = path.join(skill.dir, 'assets', 'example-slides.html');
      if (fs.existsSync(tpl) && fs.existsSync(slides)) {
        try {
          const tplHtml = await fs.promises.readFile(tpl, 'utf8');
          const slidesHtml = await fs.promises.readFile(slides, 'utf8');
          const assembled = assembleExample(tplHtml, slidesHtml, skill.name);
          return res
            .type('text/html')
            .send(rewriteSkillAssetUrls(assembled, skill.id));
        } catch {
          // Fall through to raw template on read failure.
        }
      }
      if (fs.existsSync(tpl)) {
        const html = await fs.promises.readFile(tpl, 'utf8');
        return res
          .type('text/html')
          .send(rewriteSkillAssetUrls(html, skill.id));
      }
      const idx = path.join(skill.dir, 'assets', 'index.html');
      if (fs.existsSync(idx)) {
        const html = await fs.promises.readFile(idx, 'utf8');
        return res
          .type('text/html')
          .send(rewriteSkillAssetUrls(html, skill.id));
      }

      // Friendly fallback for skills that aggregate examples in a sibling
      // `examples/` folder (e.g. live-artifact). The parent card would
      // otherwise 404 even though plenty of perfectly valid samples ship
      // alongside SKILL.md; pick the first .html file alphabetically so
      // direct URL access (e.g. deep links) shows something representative.
      // Subfolder layouts are excluded for the same reason as the derived
      // resolver above 鈥?their `template.html` still has unresolved
      // `{{data.x}}` placeholders.
      const examplesDir = path.join(skill.dir, 'examples');
      if (fs.existsSync(examplesDir)) {
        let entries: string[] = [];
        try {
          entries = await fs.promises.readdir(examplesDir);
        } catch {
          entries = [];
        }
        entries.sort();
        for (const name of entries) {
          if (name.startsWith('.')) continue;
          if (!name.toLowerCase().endsWith('.html')) continue;
          const direct = path.join(examplesDir, name);
          try {
            const html = await fs.promises.readFile(direct, 'utf8');
            return res
              .type('text/html')
              .send(rewriteSkillAssetUrls(html, skill.id));
          } catch {
            continue;
          }
        }
      }

      res
        .status(404)
        .type('text/plain')
        .send(
          'no example.html, assets/template.html, assets/index.html, or examples/*.html for this skill',
        );
    } catch (err) {
      res.status(500).type('text/plain').send(String(err));
    }
  });

  // Static assets shipped beside a skill's example/template HTML. Lets the
  // example HTML reference `./assets/foo.png`-style paths that resolve
  // correctly when the response is loaded into a sandboxed `srcdoc` iframe
  // (where relative URLs would otherwise resolve against `about:srcdoc`).
  // The example response above rewrites `./assets/<file>` into a request
  // against this route; we still keep the on-disk paths human-friendly so
  // contributors can preview `example.html` straight from disk.
  app.get('/api/skills/:id/assets/*', async (req, res) => {
    try {
      const skills = await listAllSkills();
      const skill = findSkillById(skills, req.params.id);
      if (!skill) {
        return res.status(404).type('text/plain').send('skill not found');
      }
      const relPath = String(req.params[0] || '');
      const assetsRoot = path.resolve(skill.dir, 'assets');
      const target = path.resolve(assetsRoot, relPath);
      if (target !== assetsRoot && !target.startsWith(assetsRoot + path.sep)) {
        return res.status(400).type('text/plain').send('invalid asset path');
      }
      if (!fs.existsSync(target)) {
        return res.status(404).type('text/plain').send('asset not found');
      }
      // The example HTML is rendered inside a sandboxed iframe (Origin: null).
      // Mirror the project /raw route's allowance so the iframe can fetch the
      // image bytes; same-origin web callers do not need this header.
      if (req.headers.origin === 'null') {
        res.header('Access-Control-Allow-Origin', '*');
      }
      res.type(mimeFor(target)).sendFile(target);
    } catch (err) {
      res.status(500).type('text/plain').send(String(err));
    }
  });

  // Install a skill from a GitHub URL or local path.
  app.post('/api/skills/install', async (req, res) => {
    if (!isLocalSameOrigin(req, resolvedPort)) {
      return res.status(403).json({ error: 'forbidden' });
    }
    try {
      const result = await installFromTarget(req.body, USER_SKILLS_DIR, 'skill');
      if (!result.ok) return res.status(400).json({ error: result.error });
      const skills = await listAllSkills();
      const skill = findSkillById(skills, req.body.source === 'github'
        ? sanitizeRepoName(req.body.url)
        : path.basename(fs.realpathSync.native(req.body.path)));
      res.json({ skill: skill ? { ...skill, dir: undefined, body: undefined, hasBody: typeof skill.body === 'string' && skill.body.length > 0 } : null });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Uninstall a user-installed skill.
  app.delete('/api/skills/:id', async (req, res) => {
    if (!isLocalSameOrigin(req, resolvedPort)) {
      return res.status(403).json({ error: 'forbidden' });
    }
    try {
      const result = await uninstallById(req.params.id, USER_SKILLS_DIR, SKILLS_DIR, 'skill');
      if (!result.ok) return res.status(result.status || 400).json({ error: result.error });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Install a design system from a GitHub URL or local path.
  app.post('/api/design-systems/install', async (req, res) => {
    if (!isLocalSameOrigin(req, resolvedPort)) {
      return res.status(403).json({ error: 'forbidden' });
    }
    try {
      const result = await installFromTarget(req.body, USER_DESIGN_SYSTEMS_DIR, 'design-system');
      if (!result.ok) return res.status(400).json({ error: result.error });
      const systems = await listAllDesignSystems();
      const dsId = req.body.source === 'github'
        ? sanitizeRepoName(req.body.url)
        : path.basename(fs.realpathSync.native(req.body.path));
      const ds = systems.find((s) => s.id === dsId);
      res.json({ designSystem: ds || null });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Uninstall a user-installed design system.
  app.delete('/api/design-systems/:id', async (req, res) => {
    if (!isLocalSameOrigin(req, resolvedPort)) {
      return res.status(403).json({ error: 'forbidden' });
    }
    try {
      const result = await uninstallById(req.params.id, USER_DESIGN_SYSTEMS_DIR, DESIGN_SYSTEMS_DIR, 'design-system');
      if (!result.ok) return res.status(result.status || 400).json({ error: result.error });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  registerChatArtifactRoutes(app, {
    artifactsDir: ARTIFACTS_DIR,
    upload,
  });

  app.use('/artifacts', express.static(ARTIFACTS_DIR));

  // ---- Deploy --------------------------------------------------------------

  app.get('/api/deploy/config', async (req, res) => {
    try {
      const providerId =
        typeof req.query.providerId === 'string' ? req.query.providerId : VERCEL_PROVIDER_ID;
      if (!isDeployProviderId(providerId)) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'unsupported deploy provider');
      }
      /** @type {import('@taolong/contracts').DeployConfigResponse} */
      const body = publicDeployConfigForProvider(providerId, await readDeployConfig(providerId));
      res.json(body);
    } catch (err) {
      sendApiError(res, 500, 'INTERNAL_ERROR', String(err?.message || err));
    }
  });

  app.put('/api/deploy/config', async (req, res) => {
    try {
      const input = req.body || {};
      const providerId =
        typeof input.providerId === 'string' ? input.providerId : VERCEL_PROVIDER_ID;
      if (!isDeployProviderId(providerId)) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'unsupported deploy provider');
      }
      /** @type {import('@taolong/contracts').DeployConfigResponse} */
      const body = await writeDeployConfig(providerId, input);
      res.json(body);
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err?.message || err));
    }
  });

  app.get('/api/deploy/cloudflare-pages/zones', async (_req, res) => {
    try {
      /** @type {import('@taolong/contracts').CloudflarePagesZonesResponse} */
      const body = await listCloudflarePagesZones(await readDeployConfig(CLOUDFLARE_PAGES_PROVIDER_ID));
      res.json(body);
    } catch (err) {
      const status = err instanceof DeployError ? err.status : 400;
      const init =
        err instanceof DeployError && err.details
          ? { details: err.details }
          : {};
      sendApiError(res, status, 'BAD_REQUEST', String(err?.message || err), init);
    }
  });

  app.get('/api/projects/:id/deployments', (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      /** @type {import('@taolong/contracts').ProjectDeploymentsResponse} */
      const body = { deployments: publicDeployments(listDeployments(db, req.params.id)) };
      res.json(body);
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err?.message || err));
    }
  });

  app.post('/api/projects/:id/deploy', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      const { fileName, providerId = VERCEL_PROVIDER_ID, cloudflarePages } = req.body || {};
      if (!isDeployProviderId(providerId)) {
        return sendApiError(
          res,
          400,
          'BAD_REQUEST',
          'unsupported deploy provider',
        );
      }
      if (typeof fileName !== 'string' || !fileName.trim()) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'fileName required');
      }

      const prior = getDeployment(db, req.params.id, fileName, providerId);
      const deployProject = getProject(db, req.params.id, user.userId);
      const files = await buildDeployFileSet(
        PROJECTS_DIR,
        req.params.id,
        fileName,
        { metadata: deployProject?.metadata },
      );
      const project = getProject(db, req.params.id, user.userId);
      const cloudflarePagesProjectName =
        providerId === CLOUDFLARE_PAGES_PROVIDER_ID
          ? cloudflarePagesProjectNameForDeploy(db, req.params.id, project?.name, prior)
          : '';
      const result = providerId === CLOUDFLARE_PAGES_PROVIDER_ID
        ? await deployToCloudflarePages({
            config: {
              ...await readDeployConfig(CLOUDFLARE_PAGES_PROVIDER_ID),
              projectName: cloudflarePagesProjectName,
            },
            files,
            projectId: req.params.id,
            cloudflarePages,
            priorMetadata: prior?.providerMetadata,
          })
        : await deployToVercel({
            config: await readDeployConfig(VERCEL_PROVIDER_ID),
            files,
            projectId: req.params.id,
          });
      const now = Date.now();
      /** @type {import('@taolong/contracts').DeployProjectFileResponse} */
      const body = upsertDeployment(db, {
        id: prior?.id ?? randomUUID(),
        projectId: req.params.id,
        fileName,
        providerId,
        url: result.url,
        deploymentId: result.deploymentId,
        deploymentCount: (prior?.deploymentCount ?? 0) + 1,
        target: 'preview',
        status: result.status,
        statusMessage: result.statusMessage,
        reachableAt: result.reachableAt,
        cloudflarePages: result.cloudflarePages,
        providerMetadata:
          providerId === CLOUDFLARE_PAGES_PROVIDER_ID
            ? (result.providerMetadata ?? cloudflarePagesDeploymentMetadata(cloudflarePagesProjectName))
            : prior?.providerMetadata,
        createdAt: prior?.createdAt ?? now,
        updatedAt: now,
      });
      res.json(publicDeployment(body));
    } catch (err) {
      const status = err instanceof DeployError ? err.status : 400;
      const init =
        err instanceof DeployError && err.details
          ? { details: err.details }
          : {};
      sendApiError(
        res,
        status,
        status === 404 ? 'FILE_NOT_FOUND' : 'BAD_REQUEST',
        String(err?.message || err),
        init,
      );
    }
  });

  app.post('/api/projects/:id/deploy/preflight', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      const { fileName, providerId = VERCEL_PROVIDER_ID } = req.body || {};
      if (!isDeployProviderId(providerId)) {
        return sendApiError(
          res,
          400,
          'BAD_REQUEST',
          'unsupported deploy provider',
        );
      }
      if (typeof fileName !== 'string' || !fileName.trim()) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'fileName required');
      }
      const preflightProject = getProject(db, req.params.id, user.userId);
      /** @type {import('@taolong/contracts').DeployPreflightResponse} */
      const body = await prepareDeployPreflight(
        PROJECTS_DIR,
        req.params.id,
        fileName,
        { metadata: preflightProject?.metadata, providerId },
      );
      res.json(body);
    } catch (err) {
      // DeployError is a known/expected outcome (validation, missing file).
      // Anything else points at a bug or an unexpected runtime state, so
      // surface it in the daemon log without leaking internals to the
      // client which still gets a generic 400.
      if (!(err instanceof DeployError)) {
        console.error('[deploy/preflight]', err);
      }
      const status = err instanceof DeployError ? err.status : 400;
      sendApiError(
        res,
        status,
        status === 404 ? 'FILE_NOT_FOUND' : 'BAD_REQUEST',
        String(err?.message || err),
      );
    }
  });

  registerFinalizeDesignRoute(app, {
    db,
    projectsRoot: PROJECTS_DIR,
    designSystemsRoot: DESIGN_SYSTEMS_DIR,
    sendApiError,
  });

  app.post(
    '/api/projects/:id/deployments/:deploymentId/check-link',
    async (req, res) => {
      try {
        const existing = getDeploymentById(
          db,
          req.params.id,
          req.params.deploymentId,
        );
        if (!existing) {
          return sendApiError(
            res,
            404,
            'FILE_NOT_FOUND',
            'deployment not found',
          );
        }
        const stableCloudflareProjectName =
          existing.providerId === CLOUDFLARE_PAGES_PROVIDER_ID
            ? cloudflarePagesProjectNameFromDeployment(existing)
            : '';
        if (existing.providerId === CLOUDFLARE_PAGES_PROVIDER_ID && existing.cloudflarePages?.pagesDev?.url) {
          const checked = await checkCloudflarePagesDeploymentLinks(existing);
          const now = Date.now();
          /** @type {import('@taolong/contracts').CheckDeploymentLinkResponse} */
          const body = upsertDeployment(db, {
            ...existing,
            ...checked,
            reachableAt: checked.status === 'ready' ? now : existing.reachableAt,
            updatedAt: now,
          });
          return res.json(publicDeployment(body));
        }
        const checkUrl = stableCloudflareProjectName
          ? `https://${stableCloudflareProjectName}.pages.dev`
          : existing.url;
        const result = await checkDeploymentUrl(checkUrl);
        const now = Date.now();
        /** @type {import('@taolong/contracts').CheckDeploymentLinkResponse} */
        const body = upsertDeployment(db, {
          ...existing,
          url: checkUrl || existing.url,
          status: result.reachable ? 'ready' : result.status || 'link-delayed',
          statusMessage: result.reachable
            ? 'Public link is ready.'
            : result.statusMessage ||
              'Vercel is still preparing the public link.',
          reachableAt: result.reachable ? now : existing.reachableAt,
          updatedAt: now,
        });
        res.json(publicDeployment(body));
      } catch (err) {
        sendApiError(res, 400, 'BAD_REQUEST', String(err?.message || err));
      }
    },
  );

  // Shared device frames (iPhone, Android, iPad, MacBook, browser chrome).
  // Skills can compose multi-screen / multi-device layouts by pointing at
  // these files via `<iframe src="/frames/iphone-15-pro.html?screen=...">`.
  // No mtime-based caching 鈥?frames are static and small.
  app.use('/frames', express.static(FRAMES_DIR));

  // Project files. Each project owns a flat folder under .od/projects/<id>/
  // containing every file the user has uploaded, pasted, sketched, or that
  // the agent has generated. Names are sanitized; paths are confined to the
  // project's own folder (see apps/daemon/src/projects.ts).
  app.get('/api/projects/:id/files', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      const since = Number(req.query?.since);
      const project = getProject(db, req.params.id, user.userId);
      const files = await listFiles(PROJECTS_DIR, req.params.id, {
        since: Number.isFinite(since) ? since : undefined,
        metadata: project?.metadata,
      });
      /** @type {import('@taolong/contracts').ProjectFilesResponse} */
      const body = { files };
      res.json(body);
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err));
    }
  });

  registerPptAgentRoute(app, { db, projectsRoot: PROJECTS_DIR, sendApiError });

  app.get('/api/projects/:id/search', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      const query = String(req.query.q ?? '');
      if (!query) {
        sendApiError(res, 400, 'BAD_REQUEST', 'q query parameter is required');
        return;
      }
      const pattern = req.query.pattern ? String(req.query.pattern) : null;
      const max = Math.min(Number(req.query.max) || 200, 1000);
      const searchProject = getProject(db, req.params.id, user.userId);
      const matches = await searchProjectFiles(PROJECTS_DIR, req.params.id, query, {
        pattern,
        max,
        metadata: searchProject?.metadata,
      });
      res.json({ query, matches });
    } catch (err) {
      sendApiError(res, 400, 'BAD_REQUEST', String(err));
    }
  });

  // Streams a ZIP of the project's on-disk tree so the "Download as .zip"
  // share menu can hand the user the actual files they uploaded 鈥?e.g. the
  // imported `ui-design/` folder 鈥?instead of a one-file snapshot of the
  // rendered HTML. `root` scopes the archive to a subdirectory; without
  // it, the whole project is packed.
  app.get('/api/projects/:id/archive', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      // Billing: deduct points before building the archive.
      const cfg = getAiConfig(db);
      const cost = cfg?.costPerCall ?? 1;
      const userRow = getUserById(db, user.userId);
      if (!userRow) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'User not found' } });
      }
      if (userRow.pointsBalance < cost) {
        return res.status(402).json({ error: { code: 'INSUFFICIENT_POINTS', message: '绉垎涓嶈冻锛岃鍏呭€煎悗鍐嶈瘯' } });
      }
      consumePointsTracked(db, user.userId, cost, 'archive project');
      const root = typeof req.query?.root === 'string' ? req.query.root : '';
      const project = getProject(db, req.params.id, user.userId);
      const { buffer, baseName } = await buildProjectArchive(
        PROJECTS_DIR,
        req.params.id,
        root,
        project?.metadata,
      );
      const fallbackName = project?.name || req.params.id;
      const fileSlug = sanitizeArchiveFilename(baseName || fallbackName) || 'project';
      const filename = `${fileSlug}.zip`;
      // RFC 5987 dance: legacy `filename=` carries an ASCII fallback, while
      // `filename*=UTF-8''鈥 lets modern browsers pick up project names
      // with non-ASCII characters (accents, CJK, etc.) without mojibake.
      const asciiFallback =
        filename.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '_') || 'project.zip';
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      );
      res.send(buffer);
    } catch (err) {
      const code = err && err.code;
      const status = code === 'ENOENT' || code === 'ENOTDIR' ? 404 : 400;
      sendApiError(
        res,
        status,
        status === 404 ? 'FILE_NOT_FOUND' : 'BAD_REQUEST',
        String(err?.message || err),
      );
    }
  });

  // Batch archive: accepts a list of file names and returns a ZIP of just
  // those files. Used by the Design Files panel multi-select download.
  app.post('/api/projects/:id/archive/batch', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      // Billing: deduct points before building the batch archive.
      const cfg = getAiConfig(db);
      const cost = cfg?.costPerCall ?? 1;
      const userRow = getUserById(db, user.userId);
      if (!userRow) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'User not found' } });
      }
      if (userRow.pointsBalance < cost) {
        return res.status(402).json({ error: { code: 'INSUFFICIENT_POINTS', message: '绉垎涓嶈冻锛岃鍏呭€煎悗鍐嶈瘯' } });
      }
      consumePointsTracked(db, user.userId, cost, 'archive batch');
      const { files } = req.body || {};
      if (!Array.isArray(files) || files.length === 0) {
        sendApiError(res, 400, 'BAD_REQUEST', 'files must be a non-empty array');
        return;
      }
      const project = getProject(db, req.params.id, user.userId);
      const { buffer } = await buildBatchArchive(
        PROJECTS_DIR,
        req.params.id,
        files,
        project?.metadata,
      );
      const fileSlug = sanitizeArchiveFilename(project?.name || req.params.id) || 'project';
      const filename = `${fileSlug}.zip`;
      const asciiFallback =
        filename.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '_') || 'project.zip';
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      );
      res.send(buffer);
    } catch (err) {
      const code = err && err.code;
      const status = code === 'ENOENT' ? 404 : 400;
      sendApiError(
        res,
        status,
        status === 404 ? 'FILE_NOT_FOUND' : 'BAD_REQUEST',
        String(err?.message || err),
      );
    }
  });

  // Preflight for the raw file route. Current artifact fetches are simple GETs
  // (no preflight needed), but an explicit handler future-proofs the route if
  // artifacts ever add custom request headers.
  app.options('/api/projects/:id/raw/*', (req, res) => {
    if (req.headers.origin === 'null') {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Methods', 'GET');
      res.header('Access-Control-Allow-Headers', 'Content-Type');
    }
    res.sendStatus(204);
  });

  app.get('/api/projects/:id/raw/*', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      const relPath = req.params[0];
      const project = getProject(db, req.params.id, user.userId);

      // PreviewModal loads artifact HTML via srcdoc, giving the iframe Origin: "null".
      // data: URIs, file://, and some sandboxed iframes also send null 鈥?all are
      // local-only callers, so this is safe. Real cross-origin sites send a real
      // origin and remain blocked by the browser's same-origin policy.
      if (req.headers.origin === 'null') {
        res.header('Access-Control-Allow-Origin', '*');
      }

      // Stat the file first without buffering so we can choose the right path.
      const meta = await resolveProjectFilePath(
        PROJECTS_DIR,
        req.params.id,
        relPath,
        project?.metadata,
      );

      // Stream video/audio with HTTP 206 Partial Content support (RFC 7233).
      // The inline VideoViewer and AudioViewer components fetch this route;
      // browsers require Accept-Ranges + 206 responses to play and seek media.
      if (meta.mime.startsWith('video/') || meta.mime.startsWith('audio/')) {
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Type', meta.mime);

        if (meta.size === 0) {
          res.setHeader('Content-Length', '0');
          return res.status(200).end();
        }

        const range = parseByteRange(req.headers.range, meta.size);

        if (range === 'unsatisfiable') {
          res.setHeader('Content-Range', `bytes */${meta.size}`);
          return res.status(416).end();
        }

        let start, end, statusCode;
        if (range) {
          ({ start, end } = range);
          statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${meta.size}`);
          res.setHeader('Content-Length', String(end - start + 1));
        } else {
          start = 0;
          end = meta.size - 1;
          statusCode = 200;
          res.setHeader('Content-Length', String(meta.size));
        }

        res.status(statusCode);
        const stream = fs.createReadStream(meta.filePath, { start, end });
        stream.on('error', (streamErr) => {
          if (!res.headersSent) {
            sendApiError(res, 500, 'STREAM_ERROR', String(streamErr));
          } else {
            res.destroy(streamErr);
          }
        });
        stream.pipe(res);
        return;
      }

      // Non-media files: read into buffer (existing behaviour).
      const file = await readProjectFile(PROJECTS_DIR, req.params.id, relPath, project?.metadata);
      res.type(file.mime).send(file.buffer);
    } catch (err) {
      const status = err && err.code === 'ENOENT' ? 404 : 400;
      sendApiError(
        res,
        status,
        status === 404 ? 'FILE_NOT_FOUND' : 'BAD_REQUEST',
        String(err),
      );
    }
  });

  app.post('/api/projects/:id/export/pdf', async (req, res) => {
    if (typeof desktopPdfExporter !== 'function') {
      return sendApiError(
        res,
        501,
        'UPSTREAM_UNAVAILABLE',
        'desktop PDF export is only available in the desktop runtime',
      );
    }
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      // Billing: deduct points before PDF generation.
      const cfg = getAiConfig(db);
      const cost = cfg?.costPerCall ?? 1;
      const userRow = getUserById(db, user.userId);
      if (!userRow) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'User not found' } });
      }
      if (userRow.pointsBalance < cost) {
        return res.status(402).json({ error: { code: 'INSUFFICIENT_POINTS', message: '绉垎涓嶈冻锛岃鍏呭€煎悗鍐嶈瘯' } });
      }
      consumePointsTracked(db, user.userId, cost, 'export PDF');
      const { fileName, title, deck } = req.body || {};
      if (typeof fileName !== 'string' || fileName.length === 0) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'fileName required');
      }
      const input = await buildDesktopPdfExportInput({
        daemonUrl,
        deck: deck === true,
        fileName,
        projectId: req.params.id,
        projectsRoot: PROJECTS_DIR,
        title: typeof title === 'string' ? title : undefined,
      });
      const result = await desktopPdfExporter(input);
      res.json(result);
    } catch (err) {
      const status = err && err.code === 'ENOENT' ? 404 : 400;
      sendApiError(
        res,
        status,
        status === 404 ? 'FILE_NOT_FOUND' : 'BAD_REQUEST',
        String(err?.message || err),
      );
    }
  });

  // PNG export route
  app.get('/api/projects/:id/export/png', async (req, res) => {
    await handleImageExport(req, res, 'png');
  });

  // JPG export route
  app.get('/api/projects/:id/export/jpg', async (req, res) => {
    await handleImageExport(req, res, 'jpg');
  });

  async function handleImageExport(req: express.Request, res: express.Response, format: 'png' | 'jpg') {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }

      const project = getProject(db, req.params.id, user.userId);
      if (!project) {
        return res.status(404).json({ error: 'project not found' });
      }

      const cfg = getAiConfig(db);
      const cost = cfg?.costPerCall ?? 1;
      const shouldCharge = cost > 0;
      if (shouldCharge) {
        const userRow = getUserById(db, user.userId);
        if (!userRow) {
          return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'User not found' } });
        }
        if (userRow.pointsBalance < cost) {
          return res.status(402).json({ error: { code: 'INSUFFICIENT_POINTS', message: '绉垎涓嶈冻锛岃鍏呭€煎悗鍐嶈瘯' } });
        }
      }

      const scaleStr = typeof req.query.scale === 'string' ? req.query.scale : '1';
      const scale = parseInt(scaleStr, 10);
      if (![1, 2, 3].includes(scale)) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'scale must be 1, 2, or 3');
      }

      const files = await listFiles(PROJECTS_DIR, req.params.id, { metadata: project.metadata });
      const htmlEntry = files.find((file) => file.path === 'index.html')
        || files.find((file) => /\.html?$/i.test(file.path));
      if (!htmlEntry) {
        return sendApiError(res, 404, 'HTML_ENTRY_NOT_FOUND', 'No HTML entry file found for project export');
      }

      const encodedHtmlPath = htmlEntry.path.split('/').map(encodeURIComponent).join('/');
      const previewUrl = `${daemonUrl}/api/projects/${encodeURIComponent(req.params.id)}/raw/${encodedHtmlPath}`;
      const token = getTokenFromRequest(req);
      const browser = await getOrCreateBrowser();
      const result = await captureScreenshot({
        browser,
        format,
        previewUrl,
        projectTitle: project.name || 'artifact',
        requestHeaders: token ? { Authorization: `Bearer ${token}` } : undefined,
        scale: scale as ImageScale,
      });

      if (shouldCharge) {
        const consumed = consumePointsTracked(db, user.userId, cost, `export ${format.toUpperCase()}`);
        if (!consumed.ok) {
          return res.status(402).json({ error: { code: 'INSUFFICIENT_POINTS', message: '绉垎涓嶈冻锛岃鍏呭€煎悗鍐嶈瘯' } });
        }
      }

      res.setHeader('Content-Type', result.contentType);
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(result.filename)}`);
      res.setHeader('Content-Length', result.buffer.length);
      res.send(result.buffer);
    } catch (err) {
      console.error(`[image-export] ${format} export failed:`, err);
      sendApiError(res, 500, 'EXPORT_FAILED', String(err?.message || err));
    }
  }

  app.delete('/api/projects/:id/raw/*', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      const project = getProject(db, req.params.id, user.userId);
      await deleteProjectFile(PROJECTS_DIR, req.params.id, req.params[0], project?.metadata);
      /** @type {import('@taolong/contracts').DeleteProjectFileResponse} */
      const body = { ok: true };
      res.json(body);
    } catch (err) {
      const status = err && err.code === 'ENOENT' ? 404 : 400;
      sendApiError(
        res,
        status,
        status === 404 ? 'FILE_NOT_FOUND' : 'BAD_REQUEST',
        String(err),
      );
    }
  });

  registerDocumentPreviewRoute(app, { db, projectsRoot: PROJECTS_DIR, sendApiError });

  app.get('/api/projects/:id/files/*', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      const project = getProject(db, req.params.id, user.userId);

      // Resolve path + stat without reading content so we can decide whether
      // to stream (media) or buffer (everything else).
      const meta = await resolveProjectFilePath(
        PROJECTS_DIR,
        req.params.id,
        req.params[0],
        project?.metadata,
      );

      // Stream video and audio with HTTP 206 Partial Content support (RFC 7233).
      // Browsers require range responses to seek/scrub media; buffering the
      // whole file into memory would also block the process on large videos.
      if (meta.mime.startsWith('video/') || meta.mime.startsWith('audio/')) {
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Type', meta.mime);

        // Empty file edge case: nothing to range over.
        if (meta.size === 0) {
          res.setHeader('Content-Length', '0');
          return res.status(200).end();
        }

        const range = parseByteRange(req.headers.range, meta.size);

        if (range === 'unsatisfiable') {
          res.setHeader('Content-Range', `bytes */${meta.size}`);
          return res.status(416).end();
        }

        let start, end, statusCode;
        if (range) {
          ({ start, end } = range);
          statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${meta.size}`);
          res.setHeader('Content-Length', String(end - start + 1));
        } else {
          start = 0;
          end = meta.size - 1;
          statusCode = 200;
          res.setHeader('Content-Length', String(meta.size));
        }

        res.status(statusCode);
        const stream = fs.createReadStream(meta.filePath, { start, end });
        stream.on('error', (streamErr) => {
          if (!res.headersSent) {
            sendApiError(res, 500, 'STREAM_ERROR', String(streamErr));
          } else {
            res.destroy(streamErr);
          }
        });
        stream.pipe(res);
        return;
      }

      // Non-media files: read into buffer (existing behaviour).
      const file = await readProjectFile(
        PROJECTS_DIR,
        req.params.id,
        req.params[0],
        project?.metadata,
      );
      res.type(file.mime).send(file.buffer);
    } catch (err) {
      const status = err && err.code === 'ENOENT' ? 404 : 400;
      sendApiError(
        res,
        status,
        status === 404 ? 'FILE_NOT_FOUND' : 'BAD_REQUEST',
        String(err),
      );
    }
  });

  // Two ways to upload: multipart for binary files (images), and JSON
  // {name, content, encoding} for sketches and pasted text. The frontend
  // uses both depending on the file source.
  app.post(
    '/api/projects/:id/files',
    (req, res, next) => {
      upload.single('file')(req, res, (err) => {
        if (err) return sendMulterError(res, err);
        next();
      });
    },
    async (req, res) => {
      try {
        const user = getAuthContext(req);
        if (!user) {
          return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
        }
        if (!getProject(db, req.params.id, user.userId)) {
          return res.status(404).json({ error: 'project not found' });
        }
        const uploadProject = getProject(db, req.params.id, user.userId);
        await ensureProject(PROJECTS_DIR, req.params.id, uploadProject?.metadata);
        if (req.file) {
          const buf = await fs.promises.readFile(req.file.path);
          const desiredName = sanitizeName(
            req.body?.name || req.file.originalname,
          );
          const meta = await writeProjectFile(
            PROJECTS_DIR,
            req.params.id,
            desiredName,
            buf,
            {},
            uploadProject?.metadata,
          );
          fs.promises.unlink(req.file.path).catch(() => {});
          /** @type {import('@taolong/contracts').ProjectFileResponse} */
          const body = { file: meta };
          return res.json(body);
        }
        const { name, content, encoding, artifactManifest } = req.body || {};
        if (typeof name !== 'string' || typeof content !== 'string') {
          return sendApiError(
            res,
            400,
            'BAD_REQUEST',
            'name and content required',
          );
        }
        if (artifactManifest !== undefined && artifactManifest !== null) {
          const validated = validateArtifactManifestInput(
            artifactManifest,
            name,
          );
          if (!validated.ok) {
            return sendApiError(
              res,
              400,
              'BAD_REQUEST',
              `invalid artifactManifest: ${validated.error}`,
            );
          }
        }
        const buf =
          encoding === 'base64'
            ? Buffer.from(content, 'base64')
            : Buffer.from(content, 'utf8');
        const meta = await writeProjectFile(
          PROJECTS_DIR,
          req.params.id,
          name,
          buf,
          { artifactManifest },
          uploadProject?.metadata,
        );
        /** @type {import('@taolong/contracts').ProjectFileResponse} */
        const body = { file: meta };
        res.json(body);
      } catch (err) {
        sendApiError(res, 500, 'INTERNAL_ERROR', 'upload failed');
      }
    },
  );

  app.post('/api/projects/:id/files/rename', async (req, res) => {
    try {
      const { from, to } = req.body || {};
      if (typeof from !== 'string' || typeof to !== 'string') {
        return sendApiError(res, 400, 'BAD_REQUEST', 'from and to required');
      }
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      const project = getProject(db, req.params.id, user.userId);
      const result = await renameProjectFile(
        PROJECTS_DIR,
        req.params.id,
        from,
        to,
        project?.metadata,
      );
      /** @type {import('@taolong/contracts').RenameProjectFileResponse} */
      const body = result;
      res.json(body);
    } catch (err) {
      const code = err && err.code;
      if (code === 'ENOENT') {
        return sendApiError(res, 404, 'FILE_NOT_FOUND', 'file not found');
      }
      if (code === 'EEXIST') {
        return sendApiError(res, 409, 'FILE_EXISTS', 'target file already exists');
      }
      sendApiError(res, 400, 'BAD_REQUEST', String(err?.message || err));
    }
  });

  app.delete('/api/projects/:id/files/:name', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      const delProject = getProject(db, req.params.id, user.userId);
      await deleteProjectFile(PROJECTS_DIR, req.params.id, req.params.name, delProject?.metadata);
      /** @type {import('@taolong/contracts').DeleteProjectFileResponse} */
      const body = { ok: true };
      res.json(body);
    } catch (err) {
      const status = err && err.code === 'ENOENT' ? 404 : 400;
      sendApiError(
        res,
        status,
        status === 404 ? 'FILE_NOT_FOUND' : 'BAD_REQUEST',
        String(err),
      );
    }
  });

  registerMediaConfigRoutes(app, { projectRoot: PROJECT_ROOT });

  registerAppConfigRoutes(app, {
    dataDir: RUNTIME_DATA_DIR,
    resolvedPort: () => resolvedPort,
    orbitService,
  });

  registerOrbitRoutes(app, {
    orbitService,
    getResolvedPort: () => resolvedPort,
    isLocalSameOrigin,
  });

  // ---------- routines ----------

  // Each routine fire: resolve agent, mint (or reuse) project + a fresh
  // conversation, prime the user/assistant message pair, and dispatch into
  // startChatRun. Returns the in-flight handles so the service can persist
  // the routine_run row and observe completion.
  routineService.setRunHandler(createRoutineRunHandler({
    RUNTIME_DATA_DIR,
    db,
    detectAgents,
    formatLocalProjectTimestamp,
    getAgentDef,
    getProject,
    getRuns: () => design.runs,
    insertConversation,
    insertProject,
    randomUUID,
    readAppConfig,
    startChatRun: (input, run) => startChatRun(input, run),
    upsertMessage,
  }));
  registerRoutineRoutes(app, {
    db,
    routineService,
    getResolvedPort: () => resolvedPort,
    isLocalSameOrigin,
  });

  // Native OS folder picker dialog. Returns { path: string | null }.
  app.post('/api/dialog/open-folder', async (req, res) => {
    if (!isLocalSameOrigin(req, resolvedPort)) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    try {
      const selected = await openNativeFolderDialog();
      res.json({ path: selected });
    } catch (err) {
      res
        .status(500)
        .json({ error: String(err && err.message ? err.message : err) });
    }
  });

  registerMediaGenerationRoutes(app, {
    db,
    projectRoot: PROJECT_ROOT,
    projectsRoot: PROJECTS_DIR,
    getResolvedPort: () => resolvedPort,
    isLocalSameOrigin,
  });
  registerResearchRoute(app, {
    projectRoot: PROJECT_ROOT,
    getResolvedPort: () => resolvedPort,
    isLocalSameOrigin,
  });

  // Multi-file upload that the chat composer uses for paste/drop/picker.
  // Files land flat in the project folder; the response carries the same
  // metadata as listFiles so the client can stage them as ChatAttachments
  // without a separate refetch.
  app.post(
    '/api/projects/:id/upload',
    handleProjectUpload,
    async (req, res) => {
      try {
        const incoming = Array.isArray(req.files) ? req.files : [];
        const out = [];
        for (const f of incoming) {
          try {
            const stat = await fs.promises.stat(f.path);
            out.push({
              name: f.filename,
              path: f.filename,
              size: stat.size,
              mtime: stat.mtimeMs,
              originalName: f.originalname,
            });
          } catch {
            // skip files that vanished mid-flight
          }
        }
        /** @type {import('@taolong/contracts').UploadProjectFilesResponse} */
        const body = { files: out };
        res.json(body);
      } catch (err) {
        sendApiError(res, 500, 'INTERNAL_ERROR', 'upload failed');
      }
    },
  );

  const design = {
    runs: createChatRunService({ createSseResponse, createSseErrorPayload }),
  };

  // App-version snapshot read once at server start. Used as static metadata
  // on every Langfuse trace so we can correlate behaviour with releases
  // without paying the package.json read cost per turn. Updates require a
  // daemon restart, which is fine 鈥?version doesn't change in-process.
  let cachedAppVersion = null;
  void (async () => {
    try {
      cachedAppVersion = await readCurrentAppVersionInfo();
    } catch {
      // Telemetry is best-effort; running with appVersion === null just
      // omits the field from the trace.
    }
  })();

  reportProjectMessageRunCompletion =
    createProjectConversationRunCompletionReporter({
      db,
      dataDir: RUNTIME_DATA_DIR,
      runs: design.runs,
      getAppVersion: () => cachedAppVersion,
    });

  const daemonSystemPromptDeps = {
    critiqueCfg,
    craftDir: CRAFT_DIR,
    designSystemsDir: DESIGN_SYSTEMS_DIR,
    userDesignSystemsDir: USER_DESIGN_SYSTEMS_DIR,
    getProject: (id) => getProject(db, id),
    getTemplate: (id) => getTemplate(db, id),
    listAllSkills,
    listAllDesignSystems,
    readDesignSystem,
  };

  const {
    prepareDaemonAgentBilling,
    attachDaemonAgentBillingFinalizer,
  } = createDaemonAgentBillingHelpers({
    db,
    sendApiError,
    getAiConfig,
    getUserById,
    consumePointsTracked,
    refundPoints,
    runs: design.runs,
  });

  const startChatRun = createChatRunStarter({
    activeChatAgentEventSinks,
    agentCliEnvForAgent,
    attachAcpSession,
    attachPiRpcSession,
    buildAcpMcpServers,
    buildClaudeMcpJson,
    buildLiveArtifactsMcpServersForAgent,
    CHAT_TOOL_ENDPOINTS,
    CHAT_TOOL_OPERATIONS,
    checkPromptArgvBudget,
    checkWindowsCmdShimCommandLineBudget,
    checkWindowsDirectExeCommandLineBudget,
    composeDaemonSystemPrompt,
    composeLiveInstructionPrompt,
    createAgentRuntimeEnv,
    createAgentRuntimeToolPrompt,
    createClaudeStreamHandler,
    createCommandInvocation,
    createCopilotStreamHandler,
    createJsonEventStreamHandler,
    createQoderStreamHandler,
    createSseErrorPayload,
    critiqueCfg,
    CRITIQUE_ARTIFACTS_DIR,
    critiqueRunRegistry,
    critiqueWarnedAdapters,
    DAEMON_AGENT_EXECUTION_FAILED_MESSAGE,
    daemonSystemPromptDeps,
    db,
    design,
    DESIGN_SYSTEMS_DIR,
    ensureProject,
    fs,
    getAgentDef,
    getDaemonUrl: () => daemonUrl,
    getProject,
    isKnownModel,
    isManagedProjectCwd,
    isTokenExpired,
    listFiles,
    normalizeCommentAttachments,
    OD_BIN,
    OD_NODE_BIN,
    path,
    PROJECT_ROOT,
    PROJECTS_DIR,
    readAllTokens,
    readAppConfig,
    readMcpConfig,
    refreshAndPersistToken,
    renderCommentAttachmentHint,
    resolveAgentBin,
    resolveChatExtraAllowedDirs,
    resolveChatRunInactivityTimeoutMs,
    resolveCodexGeneratedImagesDir,
    resolveGrantedCodexImagegenOverride,
    resolveResearchCommandContract,
    RUNTIME_DATA_DIR,
    runOrchestrator,
    sanitizeCustomModel,
    SKILLS_DIR,
    spawn,
    spawnEnvForAgent,
    stageActiveSkill,
    telemetryPromptFromRunRequest,
    toolTokenRegistry,
    UPLOAD_DIR,
    validateCodexGeneratedImagesDir,
    validateLinkedDirs,
  });

  orbitService.setRunHandler(createOrbitRunHandler({
    PROJECTS_DIR,
    RUNTIME_DATA_DIR,
    db,
    design,
    detectAgents,
    ensureProject,
    formatLocalProjectTimestamp,
    getAgentDef,
    insertConversation,
    insertProject,
    listLiveArtifacts,
    path,
    randomUUID,
    readAppConfig,
    renderOrbitTemplateSystemPrompt,
    stageActiveSkill,
    startChatRun,
    upsertMessage,
    consoleWarn: console.warn,
  }));

  orbitService.setTemplateResolver(createOrbitTemplateResolver({
    findSkillById,
    listAllSkills,
  }));

  registerChatRunRoutes(app, {
    runs: design.runs,
    getDaemonShuttingDown: () => daemonShuttingDown,
    getAuthContext,
    sendApiError,
    daemonAgentAuthRequiredMessage: DAEMON_AGENT_AUTH_REQUIRED_MESSAGE,
    findActiveDaemonRunByClientRequest: (userId, body) => (
      findActiveDaemonRunByClientRequest(design.runs, userId, body)
    ),
    prepareDaemonAgentBilling,
    attachDaemonAgentBillingFinalizer,
    startChatRun,
  });

  registerProviderDiagnosticsRoutes(app, { sendApiError });

  registerCritiqueRoutes(app, {
    db,
    registry: critiqueRunRegistry,
    artifactsRoot: CRITIQUE_ARTIFACTS_DIR,
    responseCapBytes: critiqueCfg.parserMaxBlockBytes,
  });

  registerProxyRoutes(app, { db, createSseResponse, sendApiError });

  // Wait for `listen` to bind so callers always see the resolved URL 鈥?  // critical when port=0 (ephemeral port) and when the embedding sidecar
  // needs to advertise the port to a parent process before any request
  // can flow. Three callers depend on this contract:
  //   - `apps/daemon/src/cli.ts`            鈫?expects `{ url, server, shutdown }`
  //   - `apps/daemon/sidecar/server.ts`     鈫?expects `{ url, server }`
  //   - `apps/daemon/tests/version-route.test.ts` 鈫?expects `{ url, server }`
  return await new Promise((resolve, reject) => {
    let daemonShutdownStarted = false;
    const cleanupDaemonBackgroundWork = () => {
      composioConnectorProvider.stopCatalogRefreshLoop();
      orbitService.stop();
      routineService?.stop();
    };
    const shutdownDaemonRuns = async () => {
      if (daemonShutdownStarted) return;
      daemonShutdownStarted = true;
      daemonShuttingDown = true;
      await design.runs.shutdownActive({ graceMs: resolveChatRunShutdownGraceMs() });
    };
    let server;
    try {
      server = app.listen(port, host, () => {
        const address = server.address();
        // `address()` can in theory return `string | AddressInfo | null`. For
        // a TCP listener it's always `AddressInfo` with a `.port` 鈥?the guard
        // is belt-and-braces so an unexpected null never silently produces a
        // `http://127.0.0.1:0` URL that callers would then try to fetch.
        const boundPort =
          address && typeof address === 'object' ? address.port : null;
        if (!boundPort) {
          reject(
            new Error(
              `[od] daemon failed to resolve listening port (address=${JSON.stringify(address)})`,
            ),
          );
          return;
        }
        resolvedPort = boundPort;
        // When binding to all interfaces report localhost for local callers;
        // when binding to a specific address (e.g. a Tailscale IP) report that
        // address so remote callers and the sidecar use the correct URL.
        const reportHost = host === '0.0.0.0' || host === '::' ? '127.0.0.1' : host;
        const url = `http://${reportHost}:${resolvedPort}`;
        if (!returnServer) {
          console.log(`[od] daemon listening on ${url}`);
        }
        daemonUrl = url;
        resolve(returnServer ? { url, server, shutdown: shutdownDaemonRuns } : url);
      });
    } catch (error) {
      cleanupDaemonBackgroundWork();
      reject(error);
      return;
    }
    server.once('close', () => {
      void shutdownDaemonRuns().finally(cleanupDaemonBackgroundWork);
    });
    // `app.listen` throws synchronously when the port is already in use on
    // some Node versions, but emits an `error` event on others (and for
    // EACCES / EADDRNOTAVAIL even on the same Node). Wire the event so the
    // returned Promise always settles instead of hanging forever.
    server.on('error', (error) => {
      cleanupDaemonBackgroundWork();
      reject(error);
    });
  });
}

function randomId() {
  return randomUUID();
}

function assembleExample(templateHtml, slidesHtml, title) {
  return templateHtml
    .replace('<!-- SLIDES_HERE -->', slidesHtml)
    .replace(
      /<title>.*?<\/title>/,
      `<title>${title} | Open Design Example</title>`,
    );
}

// Skill example HTML often references shipped images via relative paths
// like `./assets/hero.png`. Those resolve correctly when the file is
// opened from disk, but the web app loads the example into a sandboxed
// iframe via `srcdoc`, where the document URL is `about:srcdoc` and
// relative URLs cannot find the assets. Rewriting them to an absolute
// `/api/skills/<id>/assets/...` URL lets the same HTML render in both
// places 鈥?the disk preview keeps working, and the in-app preview now
// fetches assets through the matching route below.
export function rewriteSkillAssetUrls(html: string, skillId: string): string {
  if (typeof html !== 'string' || html.length === 0) return html;
  // Match src/href attributes whose values point at the current skill's
  // assets (`./assets/...` or `assets/...`) or a sibling skill's assets
  // (`../other-skill/assets/...`). Quote style is preserved so we do not
  // disturb the surrounding markup.
  return html.replace(
    /(\s(?:src|href)\s*=\s*)(['"])((?:\.\.\/([^/'"#?]+)\/)?(?:\.\/)?assets\/([^'"#?]+))(\2)/gi,
    (_match, attr, openQuote, _fullPath, siblingSkillId, relPath, closeQuote) => {
      const resolvedSkillId = siblingSkillId || skillId;
      const prefix = `/api/skills/${encodeURIComponent(resolvedSkillId)}/assets/`;
      return `${attr}${openQuote}${prefix}${relPath}${closeQuote}`;
    },
  );
}

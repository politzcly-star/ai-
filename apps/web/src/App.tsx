import { useCallback, useEffect, useMemo, useState } from 'react';
import { LoginGate } from './components/LoginGate';
import { PersonalCenter } from './components/PersonalCenter';
import { EntryView } from './components/EntryView';
import type { CreateInput } from './components/NewProjectPanel';
import { ProjectView } from './components/ProjectView';
import { AdminPanel } from './components/AdminPanel';
import { useAuth } from './state/auth';
import { EmailVerificationBanner } from './components/EmailVerificationBanner';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';
import { SettingsDialog, type SettingsSection } from './components/SettingsDialog';
import { CEndSettings, type CEndSettingsSection } from './components/CEndSettings';
import { PointsHeader } from './components/PointsHeader';
import { RechargeDialog } from './components/RechargeDialog';
import { LowPointsDialog } from './components/LowPointsDialog';
import { subscribeLowPoints } from './state/lowPointsBus';
import {
  daemonIsLive,
  fetchAppVersionInfo,
  fetchAgents,
  fetchDesignSystems,
  fetchPromptTemplates,
  fetchSkills,
} from './providers/registry';
import { navigate, parseRoute, useRoute } from './router';
import { getRedirectIntent } from './state/redirectIntent';
import {
  fetchDaemonConfig,
  fetchComposioConfigFromDaemon,
  loadConfig,
  mergeDaemonConfig,
  mergeDaemonMediaProviders,
  saveConfig,
  shouldSyncLocalMediaProvidersToDaemon,
  syncComposioConfigToDaemon,
  syncConfigToDaemon,
  syncMediaProvidersToDaemon,
  fetchUserPetConfigFromDaemon,
  syncUserPetConfigToDaemon,
} from './state/config';
import { applyAppearanceToDocument } from './state/appearance';
import {
  createProject,
  deleteProject as deleteProjectApi,
  importClaudeDesignZip,
  getProject,
  importFolderProject,
  listProjects,
  listTemplates,
  patchProject,
} from './state/projects';
import { useI18n } from './i18n';
import type {
  AgentInfo,
  AppConfig,
  AppVersionInfo,
  DesignSystemSummary,
  Project,
  ProjectTemplate,
  PromptTemplateSummary,
  SkillSummary,
} from './types';
import { liveArtifactTabId } from './types';
import { AnnouncementLiveRegion, SkipLink } from './components/AccessibilityHelpers';

function getIntentPathname(intent: string): string {
  if (typeof window === 'undefined') return intent;
  try {
    return new URL(intent, window.location.origin).pathname;
  } catch {
    return intent;
  }
}

function shouldReplayRedirectIntent(intentPathname: string, currentPathname: string): boolean {
  const intentRoute = parseRoute(intentPathname);
  const currentRoute = parseRoute(currentPathname);
  const currentIsProjectDeepLink =
    currentRoute.kind === 'project' || currentRoute.kind === 'projectReview';

  return !(currentIsProjectDeepLink && intentRoute.kind === 'projects');
}

export function buildPersistedConfig(draft: AppConfig, persisted: AppConfig): AppConfig {
  return { ...draft, onboardingCompleted: draft.onboardingCompleted || persisted.onboardingCompleted };
}

export function resolveSettingsCloseConfig(draft: AppConfig, persisted: AppConfig): AppConfig {
  return { ...draft, ...persisted, onboardingCompleted: true };
}

export function shouldSyncMediaProvidersOnSave(
  providers: AppConfig['mediaProviders'],
  options?: { force?: boolean },
): boolean {
  return options?.force === true || Object.keys(providers ?? {}).length > 0;
}

export async function persistComposioConfigChange(
  config: AppConfig,
  composio: NonNullable<AppConfig['composio']>,
  persist: (value: NonNullable<AppConfig['composio']>) => Promise<boolean>,
): Promise<AppConfig> {
  if (!(await persist(composio))) throw new Error('Composio config save failed');
  const apiKey = composio.apiKey ?? '';
  return {
    ...config,
    composio: { ...composio, apiKey: '', apiKeyConfigured: true, apiKeyTail: apiKey.slice(-4) },
  };
}

function cEndConfig(config: AppConfig, useCEndConfig: boolean): AppConfig {
  return useCEndConfig ? { ...config, agentId: null } : config;
}

function syncPersistedConfig(config: AppConfig): void {
  syncConfigToDaemon(config);
  syncUserPetConfigToDaemon(config.pet);
}

export function App() {
  const { t } = useI18n();

  // ---------- route --------------------------------------------------
  const route = useRoute();

  // ---------- shared open/close state --------------------------------
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection | undefined>();
  const [cEndSettingsOpen, setCEndSettingsOpen] = useState(false);
  const [cEndSettingsSection, setCEndSettingsSection] =
    useState<CEndSettingsSection>('account');
  const [personalCenterOpen, setPersonalCenterOpen] = useState(false);
  const [rechargeOpen, setRechargeOpen] = useState(false);

  const openCEndSettings = useCallback((section: CEndSettingsSection = 'account') => {
    setCEndSettingsSection(section);
    setCEndSettingsOpen(true);
  }, []);

  // ---------- auth ---------------------------------------------------
  const { user, initialized: authInitialized } = useAuth();
  const isAdminUser = user?.isAdmin === true;
  const useCEndConfig = authInitialized && !isAdminUser;

  // ---------- Daemon config (agents, skills, design systems) --------
  const [appVersion, setAppVersion] = useState<import('./types').AppVersionInfo | null>(null);
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [designSystems, setDesignSystems] = useState<DesignSystemSummary[]>([]);
  const [promptTemplates, setPromptTemplates] = useState<PromptTemplateSummary[]>([]);
  const [skills, setSkills] = useState<SkillSummary[]>([]);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [daemonLive, setDaemonLive] = useState(false);
  const configLoaded = config !== null;
  const _unusedAppVersion = appVersion; // intentionally retained for future use

  // ---------- projects ------------------------------------------------
  const [projects, setProjects] = useState<Project[]>([]);
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectDetailLoading, setProjectDetailLoading] = useState(false);
  const [projectDetailError, setProjectDetailError] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [activeProjectId, projects],
  );

  // ---------- low-points overlay --------------------------------------
  const [lowPointsOpen, setLowPointsOpen] = useState(false);

  // ------------------------------------------------------------------------
  // Handle redirect intent (stored before navigation to login)
  // ------------------------------------------------------------------------
  useEffect(() => {
    const intent = getRedirectIntent();
    if (!intent) return;
    if (user) {
      const intentPathname = getIntentPathname(intent);
      const currentPathname = window.location.pathname;
      if (shouldReplayRedirectIntent(intentPathname, currentPathname)) {
        navigate(parseRoute(intentPathname), { replace: true });
      }
    }
  }, [user]);

  // ------------------------------------------------------------------------
  // Register service worker for PWA
  // ------------------------------------------------------------------------
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .catch(() => { /* SW registration failure is non-fatal */ });
    }
  }, []);

  // ------------------------------------------------------------------------
  // Auto-pick the first available agent once both the daemon-stored config
  // and the agent list are available.
  // ------------------------------------------------------------------------
  useEffect(() => {
    if (!isAdminUser) return;
    if (!config || !agents.length) return;
    if (config.agentId && agents.some((a) => a.id === config.agentId)) return;
    const first = agents[0];
    if (!first) return;
    const next: AppConfig = { ...config, agentId: first.id };
    setConfig(next);
    saveConfig(next);
    syncPersistedConfig(next);
  }, [config, agents, isAdminUser]);

  // ------------------------------------------------------------------------
  // Load daemon-provided resources (agents, skills, design systems)
  // ------------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const live = await daemonIsLive();
      if (!cancelled) setDaemonLive(live);
      if (!live || cancelled) return;

      const results = await Promise.all([
        fetchAppVersionInfo().catch(() => null),
        fetchAgents().catch(() => [] as AgentInfo[]),
        fetchDesignSystems().catch(() => [] as DesignSystemSummary[]),
        fetchPromptTemplates().catch(() => [] as PromptTemplateSummary[]),
        fetchSkills().catch(() => [] as SkillSummary[]),
        fetchComposioConfigFromDaemon().catch(() => null),
      ]) as [unknown, AgentInfo[], DesignSystemSummary[], PromptTemplateSummary[], SkillSummary[], unknown];

      const [ver, agts, ds, tmpl, sklls, composio] = results;

      if (cancelled) return;
      if (ver) setAppVersion(ver as AppVersionInfo);
      setAgents(agts);
      setDesignSystems(ds);
      setPromptTemplates(tmpl);
      setSkills(sklls);

      if (!configLoaded) {
        const [daemonCfg, userPet] = await Promise.all([
          fetchDaemonConfig().catch(() => null),
          fetchUserPetConfigFromDaemon().catch(() => null),
        ]);
        if (cancelled || (!daemonCfg && !userPet)) return;
        const localCfg = loadConfig();
        const merged = mergeDaemonConfig(localCfg, daemonCfg);
        const mergedWithPet = userPet ? { ...merged, pet: userPet } : merged;
        const daemonMediaProviders = daemonCfg?.mediaProviders ?? {};
        const mergedWithMedia = mergeDaemonMediaProviders(mergedWithPet, daemonMediaProviders);
        if (shouldSyncLocalMediaProvidersToDaemon(mergedWithMedia.mediaProviders, daemonMediaProviders)) {
          syncMediaProvidersToDaemon(mergedWithMedia.mediaProviders, { daemonProviders: daemonMediaProviders });
        }
        setConfig(mergedWithMedia);
        saveConfig(mergedWithMedia);
        applyAppearanceToDocument(mergedWithMedia);
      }

      if (composio) {
        setConfig((prev) => {
          if (!prev) return prev;
          const next: AppConfig = { ...prev, composio };
          saveConfig(next);
          return next;
        });
      }
    })();

    return () => { cancelled = true; };
  }, [configLoaded]);

  // ------------------------------------------------------------------------
  // Apply appearance (dark mode, accent color) from config
  // ------------------------------------------------------------------------
  useEffect(() => {
    if (config) {
      applyAppearanceToDocument(config);
    }
  }, [config?.theme, config?.accentColor]);

  // ------------------------------------------------------------------------
  // Load projects and templates when on the projects/project route
  // ------------------------------------------------------------------------
  useEffect(() => {
    if (route.kind === 'project' || route.kind === 'projectReview') {
      setActiveProjectId(route.projectId);
      setProjectDetailError(null);
    }
  }, [route]);

  const loadProjects = useCallback(async () => {
    setProjectsLoading(true);
    try {
      const [projs, tmpls] = await Promise.all([listProjects(), listTemplates()]);
      setProjects(projs);
      setTemplates(tmpls);
    } finally {
      setProjectsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (route.kind === 'projects' || route.kind === 'home' || route.kind === 'project' || route.kind === 'projectReview') {
      void loadProjects();
    }
  }, [route.kind, loadProjects]);

  useEffect(() => {
    if (route.kind !== 'project' && route.kind !== 'projectReview') {
      setProjectDetailError(null);
      return;
    }
    if (activeProject) {
      setProjectDetailError(null);
      return;
    }
    if (projectsLoading) return;
    let cancelled = false;
    setProjectDetailLoading(true);
    setProjectDetailError(null);
    void getProject(route.projectId)
      .then((project) => {
        if (cancelled) return;
        if (!project) {
          setProjectDetailError('项目不存在，或当前账号无权访问该项目。');
          return;
        }
        setProjects((prev) => {
          const exists = prev.some((p) => p.id === project.id);
          if (exists) {
            return prev.map((p) => (p.id === project.id ? project : p));
          }
          return [project, ...prev];
        });
        setActiveProjectId(project.id);
      })
      .catch(() => {
        if (!cancelled) {
          setProjectDetailError('项目详情加载失败，请稍后重试。');
        }
      })
      .finally(() => {
        if (!cancelled) setProjectDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeProject, projectsLoading, route]);

  // ------------------------------------------------------------------------
  // Subscribe to low-points events
  // ------------------------------------------------------------------------
  useEffect(() => {
    return subscribeLowPoints(() => setLowPointsOpen(true));
  }, []);

  // ------------------------------------------------------------------------
  // Project action handlers
  // ------------------------------------------------------------------------
  const handleCreate = useCallback(async (input: CreateInput) => {
    const result = await createProject(input);
    if (!result?.project) return;
    setProjects((prev) => [result.project, ...prev]);
    setActiveProjectId(result.project.id);
    navigate({ kind: 'project', projectId: result.project.id, fileName: null });
  }, []);

  const handleDeleteProject = useCallback(async (id: string) => {
    await deleteProjectApi(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    if (activeProjectId === id) {
      setActiveProjectId(null);
      navigate({ kind: 'projects' });
    }
  }, [activeProjectId]);

  const handlePatchProject = useCallback(async (id: string, patch: Partial<Project>) => {
    const updated = await patchProject(id, patch);
    if (!updated) return;
    setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
  }, []);

  const handleImportZip = useCallback(async (file: File) => {
    const result = await importClaudeDesignZip(file);
    if (!result?.project) return;
    setProjects((prev) => [result.project, ...prev]);
    setActiveProjectId(result.project.id);
    navigate({ kind: 'project', projectId: result.project.id, fileName: null });
  }, []);

  const handleImportFolder = useCallback(async (baseDir: string) => {
    const result = await importFolderProject({ baseDir });
    if (!result?.project) return;
    setProjects((prev) => [result.project, ...prev]);
    setActiveProjectId(result.project.id);
    navigate({ kind: 'project', projectId: result.project.id, fileName: result.entryFile ?? null });
  }, []);

  const handleImportFolderResponse = useCallback(async (result: { project: Project; entryFile: string | null }) => {
    setProjects((prev) => [result.project, ...prev]);
    setActiveProjectId(result.project.id);
    navigate({ kind: 'project', projectId: result.project.id, fileName: result.entryFile ?? null });
  }, []);

  const persistConfig = useCallback(async (next: AppConfig, options?: { forceMediaProviderSync?: boolean }) => {
    const safeNext = cEndConfig(next, useCEndConfig);
    setConfig(safeNext);
    saveConfig(safeNext);
    syncPersistedConfig(safeNext);
    if (options?.forceMediaProviderSync) {
      await syncMediaProvidersToDaemon(safeNext.mediaProviders, { force: true, throwOnError: true });
    }
  }, [useCEndConfig]);

  const persistComposioConfig = useCallback(async (composio: AppConfig['composio']) => {
    const base = config ?? loadConfig();
    const key = composio?.apiKey?.trim() ?? '';
    const normalizedComposio = key
      ? {
          ...composio,
          apiKey: '',
          apiKeyConfigured: true,
          apiKeyTail: key.slice(-4),
        }
      : composio;
    const next: AppConfig = cEndConfig({ ...base, composio: normalizedComposio }, useCEndConfig);
    setConfig(next);
    saveConfig(next);
    await syncComposioConfigToDaemon(composio);
  }, [config, useCEndConfig]);

  const refreshAgents = useCallback(async (options?: { throwOnError?: boolean }) => {
    const nextAgents = await fetchAgents(options);
    setAgents(nextAgents);
    return nextAgents;
  }, []);

  const updateConfig = useCallback((updater: (prev: AppConfig) => AppConfig) => {
    setConfig((prev) => {
      const base = prev ?? loadConfig();
      const next = cEndConfig(updater(base), useCEndConfig);
      saveConfig(next);
      syncPersistedConfig(next);
      return next;
    });
  }, [useCEndConfig]);

  const handleProjectChange = useCallback((next: Project) => {
    setProjects((prev) => prev.map((p) => (p.id === next.id ? next : p)));
  }, []);

  const handleTouchProject = useCallback(() => {
    if (!activeProjectId) return;
    const updatedAt = Date.now();
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProjectId ? { ...p, updatedAt } : p)),
    );
  }, [activeProjectId]);

  const handleClearPendingPrompt = useCallback(() => {
    if (!activeProjectId) return;
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProjectId ? { ...p, pendingPrompt: undefined } : p)),
    );
    void patchProject(activeProjectId, { pendingPrompt: null });
  }, [activeProjectId]);

  // ------------------------------------------------------------------------
  // Route → view renderer
  // ------------------------------------------------------------------------
  const renderView = () => {
    if (route.kind === 'admin') {
      return (
        <AdminPanel />
      );
    }

    if (route.kind === 'notifications') {
      return (
        <div className="od-loading-shell">
          <div style={{ padding: '2rem', textAlign: 'center' }}>
            {t('notifications.title') || 'Notifications'}
          </div>
        </div>
      );
    }

    if (route.kind === 'project' || route.kind === 'projectReview') {
      if (!activeProject && (projectDetailLoading || !projectDetailError)) {
        return (
          <div className="od-loading-shell">
            <div style={{ padding: '2rem', textAlign: 'center' }}>
              {t('project.loading') || 'Loading project...'}
            </div>
          </div>
        );
      }
      if (!activeProject) {
        return (
          <div className="od-loading-shell">
            <div style={{ padding: '2rem', textAlign: 'center' }}>
              <h2 style={{ margin: '0 0 0.75rem' }}>无法打开项目</h2>
              <p style={{ margin: '0 0 1rem', color: '#666' }}>{projectDetailError}</p>
              <button
                type="button"
                className="primary"
                onClick={() => navigate({ kind: 'projects' })}
              >
                返回项目列表
              </button>
            </div>
          </div>
        );
      }
      const currentConfig = cEndConfig(config ?? loadConfig(), useCEndConfig);
      return (
        <ProjectView
          project={activeProject}
          routeFileName={route.kind === 'project' ? route.fileName : null}
          agents={agents}
          designSystems={designSystems}
          skills={skills}
          config={currentConfig}
          allowLocalAgents={isAdminUser}
          daemonLive={daemonLive}
          onModeChange={(mode) => updateConfig((prev) => ({ ...prev, mode }))}
          onAgentChange={(agentId) => {
            if (!isAdminUser) return;
            updateConfig((prev) => ({ ...prev, agentId }));
          }}
          onAgentModelChange={(agentId, choice) => {
            if (!isAdminUser) return;
            updateConfig((prev) => ({
              ...prev,
              agentModels: {
                ...(prev.agentModels ?? {}),
                [agentId]: choice,
              },
            }));
          }}
          onRefreshAgents={() => {
            void fetchAgents().then(setAgents);
          }}
          onOpenSettings={() => {
            openCEndSettings();
          }}
          onOpenMcpSettings={() => {
            if (!isAdminUser) {
              openCEndSettings();
              return;
            }
            setSettingsSection('composio');
            setSettingsOpen(true);
          }}
          onBack={() => navigate({ kind: 'projects' })}
          onClearPendingPrompt={handleClearPendingPrompt}
          onTouchProject={handleTouchProject}
          onProjectChange={handleProjectChange}
          onProjectsRefresh={loadProjects}
        />
      );
    }

    // Default: projects/home
    const currentConfig = cEndConfig(config ?? loadConfig(), useCEndConfig);
    return (
      <EntryView
        skills={skills}
        designSystems={designSystems}
        projects={projects}
        templates={templates}
        promptTemplates={promptTemplates}
        defaultDesignSystemId={currentConfig.designSystemId ?? null}
        config={currentConfig}
        agents={agents}
        projectsLoading={projectsLoading}
        onCreateProject={handleCreate}
        onDeleteProject={handleDeleteProject}
        onOpenProject={(id) => {
          setActiveProjectId(id);
          navigate({ kind: 'project', projectId: id, fileName: null });
        }}
        onOpenLiveArtifact={(projectId, artifactId) => {
          setActiveProjectId(projectId);
          navigate({ kind: 'project', projectId, fileName: liveArtifactTabId(artifactId) });
        }}
        onImportClaudeDesign={handleImportZip}
        onImportFolder={handleImportFolder}
        onImportFolderResponse={handleImportFolderResponse}
        onChangeDefaultDesignSystem={(id) =>
          updateConfig((prev) => ({ ...prev, designSystemId: id }))
        }
        onOpenSettings={(section) => {
          if (!isAdminUser) {
            openCEndSettings(
              section === 'appearance' || section === 'notifications' || section === 'pet'
                ? section
                : 'account',
            );
            return;
          }
          setSettingsSection(section);
          setSettingsOpen(true);
        }}
        onOpenPersonalCenter={() => setPersonalCenterOpen(true)}
        onAdoptPet={() => {
          if (!isAdminUser) {
            openCEndSettings('pet');
            return;
          }
          setSettingsSection('pet');
          setSettingsOpen(true);
        }}
        onAdoptPetInline={() => {
          if (!isAdminUser) {
            openCEndSettings('pet');
            return;
          }
          setSettingsSection('pet');
          setSettingsOpen(true);
        }}
        onTogglePet={() =>
          updateConfig((prev) => ({
            ...prev,
            pet: prev.pet ? { ...prev.pet, enabled: !prev.pet.enabled } : prev.pet,
          }))
        }
      />
    );
  };

  // ------------------------------------------------------------------------
  // Shared overlays
  // ------------------------------------------------------------------------
  const isAdminRoute = route.kind === 'admin';
  const showChrome = !isAdminRoute && !!activeProject;
  const currentConfig = cEndConfig(config ?? loadConfig(), useCEndConfig);

  return (
    <>
      <AnnouncementLiveRegion />
      <SkipLink targetId="main-content" />
      <LoginGate>
        <EmailVerificationBanner />
        <div className="od-app-shell">
          {showChrome && (
            <PointsHeader
              onOpenRecharge={() => setRechargeOpen(true)}
              onOpenAccountSettings={() => setPersonalCenterOpen(true)}
            />
          )}

          {renderView()}

          <PWAInstallPrompt />

          {lowPointsOpen && (
            <LowPointsDialog
              open
              onClose={() => setLowPointsOpen(false)}
              onOpenRecharge={() => {
                setLowPointsOpen(false);
                setRechargeOpen(true);
              }}
            />
          )}

          {rechargeOpen && (
            <RechargeDialog
              open
              onClose={() => setRechargeOpen(false)}
              onRecharged={() => setRechargeOpen(false)}
            />
          )}

          {settingsOpen && isAdminUser && (
            <SettingsDialog
              initial={currentConfig}
              agents={agents}
              daemonLive={daemonLive}
              appVersionInfo={appVersion}
              initialSection={settingsSection ?? 'execution'}
              onPersist={persistConfig}
              onPersistComposioKey={persistComposioConfig}
              onClose={() => {
                setSettingsOpen(false);
                setSettingsSection(undefined);
              }}
              onRefreshAgents={refreshAgents}
            />
          )}

          {personalCenterOpen && (
            <PersonalCenter onClose={() => setPersonalCenterOpen(false)} />
          )}

          {cEndSettingsOpen && (
            <CEndSettings
              open
              onClose={() => setCEndSettingsOpen(false)}
              initialSection={cEndSettingsSection}
              config={currentConfig}
              onConfigChange={(next) => {
                const safeNext = cEndConfig(next, useCEndConfig);
                setConfig(safeNext);
                saveConfig(safeNext);
                syncPersistedConfig(safeNext);
              }}
              onOpenRecharge={() => {
                setCEndSettingsOpen(false);
                setRechargeOpen(true);
              }}
            />
          )}
        </div>
      </LoginGate>
    </>
  );
}

export default App;

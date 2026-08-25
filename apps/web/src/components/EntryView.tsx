import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ConnectorDetail, ConnectorStatusResponse, ImportFolderResponse } from '@taolong/contracts';
import { useT } from '../i18n';
import {
  DEFAULT_AUDIO_MODEL,
  DEFAULT_IMAGE_MODEL,
} from '../media/models';
import { DEFAULT_VIDEO_MODEL_ID } from '../modules/video/definition';
import type {
  AgentInfo,
  AppConfig,
  DesignSystemSummary,
  Project,
  ProjectKind,
  ProjectMetadata,
  ProjectTemplate,
  PromptTemplateSummary,
  SkillSummary,
} from '../types';
import { DesignsTab } from './DesignsTab';
import { DesignSystemPreviewModal } from './DesignSystemPreviewModal';
import { DesignSystemsTab } from './DesignSystemsTab';
import { ExamplesTab } from './ExamplesTab';
import { AppChromeHeader } from './AppChromeHeader';
import { Icon } from './Icon';
import { CenteredLoader } from './Loading';
import { NewProjectPanel, type CreateInput } from './NewProjectPanel';
import {
  fetchConnectors,
  fetchConnectorStatuses,
} from '../providers/registry';
import { PetRail } from './pet/PetRail';
import { PromptTemplatePreviewModal } from './PromptTemplatePreviewModal';
import { PromptTemplatesTab } from './PromptTemplatesTab';
import { TemplateGallery } from './TemplateGallery';
import { useAuth } from '../state/auth';
import { RechargeDialog } from './RechargeDialog';
import { FirstRechargeGuide } from './FirstRechargeGuide';

type TopTab = 'designs' | 'examples' | 'design-systems' | 'templates' | 'image-templates' | 'video-templates';

interface Props {
  skills: SkillSummary[];
  designSystems: DesignSystemSummary[];
  projects: Project[];
  templates: ProjectTemplate[];
  promptTemplates: PromptTemplateSummary[];
  defaultDesignSystemId: string | null;
  config: AppConfig;
  agents: AgentInfo[];
  // Per-resource loading flags. Each tab gates its own content on whichever
  // flag matches the data it renders, so a slow `/api/agents` probe does
  // not block tabs that don't need agents. Templates are not gated here —
  // the sidebar 'From template' tab renders an empty state until they
  // arrive (fast fetch), which keeps the prop surface narrower.
  skillsLoading?: boolean;
  designSystemsLoading?: boolean;
  projectsLoading?: boolean;
  promptTemplatesLoading?: boolean;
  onCreateProject: (input: CreateInput & { pendingPrompt?: string }) => void;
  onImportClaudeDesign: (file: File) => Promise<void> | void;
  onImportFolder?: (baseDir: string) => Promise<void> | void;
  onImportFolderResponse?: (response: ImportFolderResponse) => Promise<void> | void;
  onOpenProject: (id: string) => void;
  onOpenLiveArtifact: (projectId: string, artifactId: string) => void;
  onDeleteProject: (id: string) => void;
  onChangeDefaultDesignSystem: (id: string) => void;
  onOpenSettings: (section?: 'execution' | 'media' | 'composio' | 'appearance' | 'notifications' | 'pet' | 'about') => void;
  onOpenPersonalCenter: () => void;
  onAdoptPet: () => void;
  onAdoptPetInline: (petId: string) => void;
  onTogglePet: () => void;
}

const SIDEBAR_MIN = 320;
const SIDEBAR_MAX = 560;
const SIDEBAR_DEFAULT = 380;
const SIDEBAR_STORAGE_KEY = 'od-entry-sidebar-width';
const CONNECTOR_CALLBACK_MESSAGE_TYPE = 'taolong:connector-connected';

export function isTrustedConnectorCallbackOrigin(origin: string, currentOrigin?: string): boolean {
  const expectedOrigin = currentOrigin ?? (typeof window === 'undefined' ? '' : window.location.origin);
  if (origin === expectedOrigin) return true;
  try {
    const url = new URL(origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    return url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]' || url.hostname === '::1';
  } catch {
    return false;
  }
}

// Lets the user fully remove the right-side pet rail from the entry
// layout. They re-summon it from the entry-view avatar dropdown — the
// PetRail's own collapse toggle only narrows the column, so this state
// is the "the rail isn't there at all" escape hatch.
const PET_RAIL_HIDDEN_KEY = 'taolong:pet-rail-hidden';

function loadSidebarWidth(): number {
  try {
    const raw = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (!raw) return SIDEBAR_DEFAULT;
    const n = parseInt(raw, 10);
    if (Number.isNaN(n)) return SIDEBAR_DEFAULT;
    return Math.max(SIDEBAR_MIN, Math.min(SIDEBAR_MAX, n));
  } catch {
    return SIDEBAR_DEFAULT;
  }
}

function applyConnectorStatuses(
  current: ConnectorDetail[],
  statuses: ConnectorStatusResponse['statuses'],
): ConnectorDetail[] {
  if (!Object.keys(statuses).length) return current;
  return current.map((connector) => {
    const next = statuses[connector.id];
    if (!next) return connector;
    const { accountLabel: _accountLabel, lastError: _lastError, ...base } = connector;
    return {
      ...base,
      status: next.status,
      ...(next.accountLabel === undefined ? {} : { accountLabel: next.accountLabel }),
      ...(next.lastError === undefined ? {} : { lastError: next.lastError }),
    };
  });
}

export function sortConnectorsForDisplay(connectors: ConnectorDetail[]): ConnectorDetail[] {
  return [...connectors].sort((a, b) => {
    const aConnected = a.status === 'connected';
    const bConnected = b.status === 'connected';
    if (aConnected !== bConnected) return aConnected ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id.localeCompare(b.id);
  });
}

function normalizedSearchValue(value: string | undefined): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function scoreConnectorText(value: string | undefined, query: string, baseScore: number): number | null {
  const normalized = normalizedSearchValue(value);
  if (!normalized) return null;
  if (normalized === query) return baseScore;
  if (normalized.startsWith(query)) return baseScore + 1;
  if (normalized.includes(query)) return baseScore + 2;
  return null;
}

export function getConnectorSearchScore(connector: ConnectorDetail, query: string): number | null {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return 0;

  const scores: number[] = [];
  const collect = (value: string | undefined, baseScore: number) => {
    const score = scoreConnectorText(value, normalizedQuery, baseScore);
    if (score !== null) scores.push(score);
  };

  // Connector identity fields carry the most intent: exact and prefix
  // name/provider matches should beat incidental mentions elsewhere.
  collect(connector.name, 0);
  collect(connector.provider, 0);

  // Secondary connector metadata is still searchable, but lower priority.
  collect(connector.category, 3);
  collect(connector.accountLabel, 3);

  // Tool names/titles are more relevant than prose descriptions, but below
  // connector-level identity matches.
  for (const tool of connector.tools) {
    collect(tool.title, 5);
    collect(tool.name, 5);
  }

  // Prose descriptions are broad and often mention other products, so they
  // are intentionally down-ranked rather than excluded.
  collect(connector.description, 8);
  for (const tool of connector.tools) {
    collect(tool.description, 8);
  }

  return scores.length ? Math.min(...scores) : null;
}

export function sortConnectorsForSearch(
  connectors: ConnectorDetail[],
  query: string,
): ConnectorDetail[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return sortConnectorsForDisplay(connectors);

  return [...connectors]
    .map((connector) => ({ connector, score: getConnectorSearchScore(connector, normalizedQuery) }))
    .filter((entry): entry is { connector: ConnectorDetail; score: number } => entry.score !== null)
    .sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      const aConnected = a.connector.status === 'connected';
      const bConnected = b.connector.status === 'connected';
      if (aConnected !== bConnected) return aConnected ? -1 : 1;
      return (
        a.connector.name.localeCompare(b.connector.name, undefined, { sensitivity: 'base' }) ||
        a.connector.id.localeCompare(b.connector.id)
      );
    })
    .map((entry) => entry.connector);
}

export function MobileCreateTrigger({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" className="entry-mobile-create" onClick={onOpen}>
      <Icon name="plus" size={16} />
      <span>新建</span>
    </button>
  );
}

export function MobileCreateSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="entry-mobile-create-dialog" role="dialog" aria-modal="true" aria-label="新建项目">
      <div className="entry-mobile-create-sheet">
        <div className="entry-mobile-create-head">
          <strong>新建项目</strong>
          <button type="button" onClick={onClose} aria-label="关闭新建项目">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function loadPetRailHidden(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PET_RAIL_HIDDEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function EntryView({
  skills,
  designSystems,
  projects,
  templates,
  promptTemplates,
  defaultDesignSystemId,
  config,
  agents,
  skillsLoading = false,
  designSystemsLoading = false,
  projectsLoading = false,
  promptTemplatesLoading = false,
  onCreateProject,
  onImportClaudeDesign,
  onImportFolder,
  onImportFolderResponse,
  onOpenProject,
  onOpenLiveArtifact,
  onDeleteProject,
  onChangeDefaultDesignSystem,
  onOpenSettings,
  onOpenPersonalCenter,
  onAdoptPet,
  onAdoptPetInline,
  onTogglePet,
}: Props) {
  const t = useT();
  const [topTab, setTopTab] = useState<TopTab>('designs');
  const [previewSystemId, setPreviewSystemId] = useState<string | null>(null);
  const [previewPromptTemplate, setPreviewPromptTemplate] =
    useState<PromptTemplateSummary | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => loadSidebarWidth());
  const [mobileCreateOpen, setMobileCreateOpen] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [connectors, setConnectors] = useState<ConnectorDetail[]>([]);
  const [connectorsLoading, setConnectorsLoading] = useState(false);
  const [petRailHidden, setPetRailHiddenState] = useState<boolean>(() => loadPetRailHidden());
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [firstRechargeGuideOpen, setFirstRechargeGuideOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  // Move useAuth to the top to ensure it's initialized before any usage
  const { user, logout, triggerLogin } = useAuth();
  const showPetRail = !!user && !petRailHidden;

  useEffect(() => {
    if (user || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('login') !== '1') return;
    triggerLogin();
    url.searchParams.delete('login');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, [user, triggerLogin]);

  function setPetRailHidden(next: boolean) {
    setPetRailHiddenState(next);
    try {
      window.localStorage.setItem(PET_RAIL_HIDDEN_KEY, next ? '1' : '0');
    } catch {
      /* ignore */
    }
  }

  function previewDesignSystem(id: string) {
    setPreviewSystemId(id);
  }
  function usePromptFromSkill(skill: SkillSummary) {
    onCreateProject({
      name: skill.name,
      skillId: skill.id,
      designSystemId: null,
      metadata: metadataForSkill(skill),
      pendingPrompt: skill.examplePrompt || skill.description,
    });
  }

  const previewSystem = useMemo(
    () => (previewSystemId ? designSystems.find((d) => d.id === previewSystemId) ?? null : null),
    [designSystems, previewSystemId],
  );

  function handleCreate(input: CreateInput) {
    if (!user) {
      triggerLogin();
      return;
    }
    onCreateProject(input);
  }

  const startWidthRef = useRef(0);
  const startXRef = useRef(0);

  useEffect(() => {
    if (!resizing) return;
    function onMove(e: MouseEvent) {
      const dx = e.clientX - startXRef.current;
      const next = Math.max(
        SIDEBAR_MIN,
        Math.min(SIDEBAR_MAX, startWidthRef.current + dx),
      );
      setSidebarWidth(next);
    }
    function onUp() {
      setResizing(false);
    }
    document.body.classList.add('entry-resizing');
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      document.body.classList.remove('entry-resizing');
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [resizing]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarWidth));
    } catch {
      /* ignore */
    }
  }, [sidebarWidth]);


  const reloadConnectorStatuses = useCallback(async () => {
    const statuses = await fetchConnectorStatuses();
    setConnectors((curr) => applyConnectorStatuses(curr, statuses));
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Fetch connectors on mount so the New project panel can show
    // already-configured connectors on the live-artifact tab without
    // waiting for the user to open the Settings → Connectors surface.
    setConnectorsLoading(true);
    (async () => {
      const next = await fetchConnectors();
      if (cancelled) return;
      setConnectors(next);
      setConnectorsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const data = event.data;
      if (!data || typeof data !== 'object' || (data as { type?: unknown }).type !== CONNECTOR_CALLBACK_MESSAGE_TYPE) return;
      if (!isTrustedConnectorCallbackOrigin(event.origin)) return;
      void reloadConnectorStatuses();
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [reloadConnectorStatuses]);

  // When the OAuth flow is handed off to the user's system browser (desktop
  // shell opens connector auth URLs externally rather than in an Electron
  // popup), the callback page has no `window.opener` to postMessage back to.
  // Refresh connector statuses whenever the window regains focus so the UI
  // picks up a just-completed connection without manual intervention.
  useEffect(() => {
    function onFocus() {
      void reloadConnectorStatuses();
    }
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [reloadConnectorStatuses]);

  // Dismiss the user menu on outside-click / Escape
  useEffect(() => {
    if (!userMenuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (!userMenuRef.current) return;
      if (!userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [userMenuOpen]);

  const userNickButton = user ? (
    <div className="avatar-menu-with-points">
      <div
        className="points-chip"
        aria-label="当前积分"
        title="当前积分"
      >
        <span className="points-chip-icon" aria-hidden>💰</span>
        <span className="points-chip-value">{user.pointsBalance.toLocaleString()}</span>
        <span className="points-chip-unit">{t('auth.points')}</span>
      </div>
      <div className="avatar-menu" ref={userMenuRef}>
        <button
          type="button"
          className="login-btn"
          onClick={() => setUserMenuOpen((v) => !v)}
          title={user.displayName || user.email}
          aria-haspopup="menu"
          aria-expanded={userMenuOpen}
        >
          {user.displayName || user.email}
        </button>
        {userMenuOpen ? (
          <div className="avatar-popover" role="menu">
            <div className="avatar-popover-head">
              <span className="who">{user.displayName || user.email}</span>
              <span className="where">{user.pointsBalance.toLocaleString()} {t('auth.points')}</span>
            </div>
            <button
              type="button"
              className="avatar-item"
              onClick={() => {
                setUserMenuOpen(false);
                onOpenPersonalCenter();
              }}
            >
              <span className="avatar-item-icon" aria-hidden>
                <Icon name="user" size={14} />
              </span>
              <span>{t('pc.title')}</span>
            </button>
            {!confirmLogout ? (
              <button
                type="button"
                className="avatar-item"
                onClick={() => setConfirmLogout(true)}
              >
                <span className="avatar-item-icon" aria-hidden>
                  <Icon name="logout" size={14} />
                </span>
                <span>{t('auth.logout')}</span>
              </button>
            ) : (
              <div className="avatar-logout-confirm">
                <span className="avatar-item-meta">{t('settings.cEnd.confirmLogout')}</span>
                <div className="avatar-logout-confirm-btns">
                  <button
                    type="button"
                    className="avatar-item"
                    onClick={() => setConfirmLogout(false)}
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    className="avatar-item danger"
                    onClick={() => {
                      setUserMenuOpen(false);
                      void logout().finally(() => {
                        window.location.assign('https://taolong.com/');
                      });
                    }}
                  >
                    {t('common.confirm')}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
      <RechargeDialog open={rechargeOpen} onClose={() => setRechargeOpen(false)} />
    </div>
  ) : null;

  const petRailToggle = !user ? (
    <button
      type="button"
      className="settings-icon-btn"
      onClick={() => setPetRailHidden(!petRailHidden)}
      title={petRailHidden ? t('pet.railShow') : t('pet.railHide')}
      aria-label={petRailHidden ? t('pet.railShow') : t('pet.railHide')}
    >
      <Icon name={petRailHidden ? 'sparkles' : 'eye'} size={17} />
    </button>
  ) : null;

  const loginButton = !user ? (
    <button
      type="button"
      className="login-btn"
      onClick={triggerLogin}
    >
      {t('auth.login')}
    </button>
  ) : null;

  const themeToggle = null;

  const settingsButton = (
    <button
      type="button"
      className="settings-icon-btn"
      onClick={() => onOpenSettings()}
      title={t('entry.openSettingsTitle')}
      aria-label={t('entry.openSettingsAria')}
    >
      <Icon name="settings" size={17} />
    </button>
  );

  return (
    <div className="entry-shell">
      <AppChromeHeader
        actions={<>{userNickButton}{loginButton}{petRailToggle}{themeToggle}{settingsButton}</>}
      />
      <div
        className={`entry${showPetRail ? ' has-pet-rail' : ''}`}
        style={{
          gridTemplateColumns: showPetRail
            ? `${sidebarWidth}px 1fr auto`
            : `${sidebarWidth}px 1fr`,
        }}
      >
      <aside className="entry-side" style={{ width: sidebarWidth }}>
        <NewProjectPanel
          skills={skills}
          designSystems={designSystems}
          defaultDesignSystemId={defaultDesignSystemId}
          templates={templates}
          promptTemplates={promptTemplates}
          onCreate={handleCreate}
          onImportClaudeDesign={onImportClaudeDesign}
          onImportFolder={onImportFolder}
          onImportFolderResponse={onImportFolderResponse}
          mediaProviders={config.mediaProviders}
          connectors={connectors}
          connectorsLoading={connectorsLoading}
          onOpenConnectorsTab={() => onOpenSettings('composio')}
          loading={skillsLoading || designSystemsLoading}
        />
        <div className="entry-side-foot">
          <div className="entry-side-foot-row">
            <a
              className="foot-pill foot-pill-follow"
              href="https://weibo.com/taolongcom"
              target="_blank"
              rel="noreferrer noopener"
              title={t('entry.followOnX')}
              aria-label={t('entry.followOnXShort')}
            >
              <Icon name="external-link" size={12} />
              <span className="foot-pill-follow-label">{t('entry.followLabel')}</span>
            </a>
          </div>
        </div>
        <button
          type="button"
          aria-label={t('entry.resizeAria')}
          className={`entry-side-resizer${resizing ? ' dragging' : ''}`}
          onMouseDown={(e) => {
            e.preventDefault();
            startWidthRef.current = sidebarWidth;
            startXRef.current = e.clientX;
            setResizing(true);
          }}
        />
      </aside>
      <main className="entry-main" id="main-content">
        <div className="entry-header">
          <MobileCreateTrigger onOpen={() => setMobileCreateOpen(true)} />
          <div className="entry-tabs" role="tablist">
            <TopTabButton current={topTab} value="designs" label={t('entry.tabDesigns')} onClick={setTopTab} />
            <TopTabButton current={topTab} value="examples" label={t('entry.tabExamples')} onClick={setTopTab} />
            <TopTabButton
              current={topTab}
              value="design-systems"
              label={t('entry.tabDesignSystems')}
              onClick={setTopTab}
            />
            <TopTabButton
              current={topTab}
              value="templates"
              label={t('entry.tabTemplates')}
              onClick={setTopTab}
            />
            <TopTabButton
              current={topTab}
              value="image-templates"
              label={t('entry.tabImageTemplates')}
              onClick={setTopTab}
            />
            <TopTabButton
              current={topTab}
              value="video-templates"
              label={t('entry.tabVideoTemplates')}
              onClick={setTopTab}
            />
          </div>
        </div>
        <div className="entry-tab-content">
          {topTab === 'designs' ? (
            // DesignsTab uses skills + designSystems for tag rendering on
            // each card, so wait until projects + that metadata are present
            // to avoid a flash of "No projects yet" before the real list
            // arrives.
            projectsLoading || skillsLoading || designSystemsLoading ? (
              <CenteredLoader label={t('common.loading')} />
            ) : (
              <DesignsTab
                projects={projects}
                skills={skills}
                designSystems={designSystems}
                onOpen={onOpenProject}
                onOpenLiveArtifact={onOpenLiveArtifact}
                onDelete={onDeleteProject}
              />
            )
          ) : null}
          {topTab === 'examples' ? (
            skillsLoading ? (
              <CenteredLoader label={t('common.loading')} />
            ) : (
              <ExamplesTab skills={skills} onUsePrompt={usePromptFromSkill} />
            )
          ) : null}
          {topTab === 'design-systems' ? (
            designSystemsLoading ? (
              <CenteredLoader label={t('common.loading')} />
            ) : (
              <DesignSystemsTab
                systems={designSystems}
                selectedId={defaultDesignSystemId}
                onSelect={onChangeDefaultDesignSystem}
                onPreview={previewDesignSystem}
              />
            )
          ) : null}
          {topTab === 'templates' ? (
            <TemplateGallery templates={templates} />
          ) : null}
          {topTab === 'image-templates' ? (
            promptTemplatesLoading ? (
              <CenteredLoader label={t('common.loading')} />
            ) : (
              <PromptTemplatesTab
                surface="image"
                templates={promptTemplates}
                onPreview={setPreviewPromptTemplate}
              />
            )
          ) : null}
          {topTab === 'video-templates' ? (
            promptTemplatesLoading ? (
              <CenteredLoader label={t('common.loading')} />
            ) : (
              <PromptTemplatesTab
                surface="video"
                templates={promptTemplates}
                onPreview={setPreviewPromptTemplate}
              />
            )
          ) : null}
        </div>
        {mobileCreateOpen ? (
          <MobileCreateSheet onClose={() => setMobileCreateOpen(false)}>
            <NewProjectPanel
              skills={skills}
              designSystems={designSystems}
              defaultDesignSystemId={defaultDesignSystemId}
              templates={templates}
              promptTemplates={promptTemplates}
              onCreate={(input) => {
                setMobileCreateOpen(false);
                handleCreate(input);
              }}
              onImportClaudeDesign={onImportClaudeDesign}
              onImportFolder={onImportFolder}
              onImportFolderResponse={onImportFolderResponse}
              mediaProviders={config.mediaProviders}
              connectors={connectors}
              connectorsLoading={connectorsLoading}
              onOpenConnectorsTab={() => onOpenSettings('composio')}
              loading={skillsLoading || designSystemsLoading}
            />
          </MobileCreateSheet>
        ) : null}
      </main>
      {showPetRail ? (
        <PetRail
          config={config}
          onAdoptInline={onAdoptPetInline}
          onOpenPetSettings={onAdoptPet}
          onTuck={onTogglePet}
          onHide={() => setPetRailHidden(true)}
        />
      ) : null}
      </div>
      {previewSystem ? (
        <DesignSystemPreviewModal
          system={previewSystem}
          onClose={() => setPreviewSystemId(null)}
        />
      ) : null}
      {previewPromptTemplate ? (
        <PromptTemplatePreviewModal
          summary={previewPromptTemplate}
          onClose={() => setPreviewPromptTemplate(null)}
          onUseTemplate={(detail) => {
            const aspect = ['1:1', '16:9', '9:16', '4:3', '3:4'].includes(detail.aspect ?? '')
              ? detail.aspect
              : '1:1';
            onCreateProject({
              name: detail.title,
              skillId: null,
              designSystemId: null,
              pendingPrompt: detail.prompt,
              metadata: {
                kind: 'image',
                imageModel: detail.model === 'gpt-image-2' ? detail.model : 'gpt-image-2',
                imageAspect: aspect as NonNullable<ProjectMetadata['imageAspect']>,
                promptTemplate: {
                  id: detail.id,
                  surface: detail.surface,
                  title: detail.title,
                  prompt: detail.prompt,
                  summary: detail.summary,
                  category: detail.category,
                  tags: detail.tags,
                  model: detail.model,
                  aspect: detail.aspect,
                  source: { ...detail.source },
                },
              },
            });
            setPreviewPromptTemplate(null);
          }}
        />
      ) : null}
      <FirstRechargeGuide
        isOpen={firstRechargeGuideOpen}
        onClose={() => setFirstRechargeGuideOpen(false)}
        onRecharge={() => {
          setFirstRechargeGuideOpen(false);
          setRechargeOpen(true);
        }}
      />
    </div>
  );
}

function TopTabButton({
  current,
  value,
  label,
  onClick,
}: {
  current: TopTab;
  value: TopTab;
  label: string;
  onClick: (v: TopTab) => void;
}) {
  return (
    <button
      role="tab"
      data-testid={`entry-tab-${value}`}
      aria-selected={current === value}
      className={`entry-tab ${current === value ? 'active' : ''}`}
      onClick={() => onClick(value)}
    >
      {label}
    </button>
  );
}

// Map a skill's declared mode to project metadata. Falls back to the same
// defaults the new-project form would apply (high-fidelity prototype, no
// speaker notes on decks, no template animations) so 'Use this prompt'
// produces a project indistinguishable from one created via the form. Per-
// skill hints in SKILL.md frontmatter (od.fidelity, od.speaker_notes,
// od.animations) override the defaults so each example reproduces the
// shipped example.html — e.g. wireframe-sketch declares fidelity:wireframe.
function metadataForSkill(skill: SkillSummary): ProjectMetadata {
  const kind = kindForSkill(skill);
  if (kind === 'prototype') {
    return { kind, fidelity: skill.fidelity ?? 'high-fidelity' };
  }
  if (kind === 'deck') {
    return {
      kind,
      speakerNotes:
        typeof skill.speakerNotes === 'boolean' ? skill.speakerNotes : false,
    };
  }
  if (kind === 'template') {
    return {
      kind,
      animations:
        typeof skill.animations === 'boolean' ? skill.animations : false,
    };
  }
  if (kind === 'image') {
    return { kind, imageModel: DEFAULT_IMAGE_MODEL, imageAspect: '1:1' };
  }
  if (kind === 'video') {
    return { kind, videoModel: DEFAULT_VIDEO_MODEL_ID, videoAspect: '16:9', videoLength: 15 };
  }
  if (kind === 'audio') {
    return {
      kind,
      audioKind: 'speech',
      audioModel: DEFAULT_AUDIO_MODEL.speech,
      audioDuration: 10,
    };
  }
  return { kind: 'other' };
}

function kindForSkill(skill: SkillSummary): ProjectKind {
  if (skill.mode === 'deck') return 'deck';
  if (skill.mode === 'prototype') return 'prototype';
  if (skill.mode === 'template') return 'template';
  if (skill.mode === 'image' || skill.surface === 'image') return 'image';
  if (skill.mode === 'video' || skill.surface === 'video') return 'video';
  if (skill.mode === 'audio' || skill.surface === 'audio') return 'audio';
  return 'other';
}

import { useCallback, useEffect, useState } from 'react';
import { useT } from '../i18n';
import { ArtifactRating } from './ArtifactRating';
import { DiffViewer } from './DiffViewer';
import {
  getArtifactBranches,
  createArtifactBranch,
  updateArtifactBranch,
  deleteArtifactBranch,
  type ArtifactBranch,
} from '../api/artifacts';

export interface ArtifactVersion {
  id: string;
  versionNumber: number;
  source: 'comment-edit' | 'manual-edit';
  createdAt: number;
  createdBy: string;
  comment?: string;
  snapshot?: unknown;
  branchId?: string;
}

export interface VersionHistoryPanelProps {
  artifactId: string;
  projectId?: string;
  isOpen: boolean;
  onClose: () => void;
  onPreviewVersion?: (version: ArtifactVersion) => void;
  onRestoreVersion?: (versionId: string) => void;
}

interface VersionsResponse {
  versions: ArtifactVersion[];
}

function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return '刚刚';
  if (diffMins < 60) return `${diffMins} 分钟前`;
  if (diffHours < 24) return `${diffHours} 小时前`;
  if (diffDays < 7) return `${diffDays} 天前`;

  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getSourceLabel(source: string, t: ReturnType<typeof useT>): string {
  switch (source) {
    case 'comment-edit':
      return t('version.sourceCommentEdit');
    case 'manual-edit':
      return t('version.sourceManualEdit');
    default:
      return source;
  }
}

export function VersionHistoryPanel({
  artifactId,
  projectId,
  isOpen,
  onClose,
  onPreviewVersion,
  onRestoreVersion,
}: VersionHistoryPanelProps) {
  const t = useT();
  const [versions, setVersions] = useState<ArtifactVersion[]>([]);
  const [branches, setBranches] = useState<ArtifactBranch[]>([]);
  const [activeBranchId, setActiveBranchId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [selectedVersions, setSelectedVersions] = useState<Set<string>>(new Set());
  const [compareMode, setCompareMode] = useState(false);
  const [diffVersions, setDiffVersions] = useState<{ left: ArtifactVersion; right: ArtifactVersion } | null>(null);
  const [expandedRating, setExpandedRating] = useState<string | null>(null);
  const [showBranchDropdown, setShowBranchDropdown] = useState(false);
  const [showForkModal, setShowForkModal] = useState(false);
  const [forkVersionId, setForkVersionId] = useState<string | null>(null);
  const [forkBranchName, setForkBranchName] = useState('');
  const [forking, setForking] = useState(false);
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editingBranchName, setEditingBranchName] = useState('');

  const fetchVersions = useCallback(async () => {
    if (!isOpen) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/artifacts/${encodeURIComponent(artifactId)}/versions`, {
        credentials: 'include',
      });
      if (!resp.ok) {
        throw new Error(`Failed to fetch versions: ${resp.status}`);
      }
      const data: VersionsResponse = await resp.json();
      setVersions(data.versions || []);
    } catch (err) {
      console.error('[VersionHistoryPanel] Failed to fetch versions:', err);
      setError(t('version.fetchError'));
    } finally {
      setLoading(false);
    }
  }, [artifactId, isOpen, t]);

  const fetchBranches = useCallback(async () => {
    setBranchesLoading(true);
    try {
      const data = await getArtifactBranches(artifactId);
      setBranches(data.branches || []);
      // Set active branch to the first active one if not set
      if (!activeBranchId && data.branches.length > 0) {
        const active = data.branches.find(b => b.isActive);
        if (active) {
          setActiveBranchId(active.id);
        }
      }
    } catch (err) {
      console.error('[VersionHistoryPanel] Failed to fetch branches:', err);
    } finally {
      setBranchesLoading(false);
    }
  }, [artifactId, activeBranchId]);

  useEffect(() => {
    if (isOpen) {
      fetchVersions();
      fetchBranches();
    }
  }, [isOpen, fetchVersions, fetchBranches]);

  const handlePreview = async (version: ArtifactVersion) => {
    if (onPreviewVersion) {
      onPreviewVersion(version);
    }
  };

  const handleRestore = async (versionId: string) => {
    if (!confirm(t('version.confirmRestore'))) return;

    setRestoring(versionId);
    try {
      const resp = await fetch(`/api/artifacts/${encodeURIComponent(artifactId)}/rollback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ versionId }),
      });
      if (!resp.ok) {
        throw new Error(`Failed to restore: ${resp.status}`);
      }
      const data = await resp.json();
      onRestoreVersion?.(data.newVersionId);
      fetchVersions();
    } catch (err) {
      console.error('[VersionHistoryPanel] Failed to restore:', err);
      alert(t('version.restoreError'));
    } finally {
      setRestoring(null);
    }
  };

  const handleToggleSelect = (versionId: string) => {
    setSelectedVersions(prev => {
      const next = new Set(prev);
      if (next.has(versionId)) {
        next.delete(versionId);
      } else {
        if (next.size >= 2) {
          const first = next.values().next().value;
          if (first) next.delete(first);
        }
        next.add(versionId);
      }
      return next;
    });
  };

  const handleCompare = () => {
    if (selectedVersions.size !== 2) return;
    const selected = Array.from(selectedVersions);
    const left = versions.find(v => v.id === selected[0]);
    const right = versions.find(v => v.id === selected[1]);
    if (left && right) {
      if (left.versionNumber > right.versionNumber) {
        setDiffVersions({ left: right, right: left });
      } else {
        setDiffVersions({ left, right });
      }
    }
  };

  const handleCloseDiff = () => {
    setDiffVersions(null);
    setCompareMode(false);
    setSelectedVersions(new Set());
  };

  const handleOpenForkModal = (versionId: string) => {
    setForkVersionId(versionId);
    setForkBranchName(t('version.newBranch') || 'New Branch');
    setShowForkModal(true);
  };

  const handleFork = async () => {
    if (!forkVersionId || !forkBranchName.trim()) return;

    setForking(true);
    try {
      const result = await createArtifactBranch(artifactId, {
        parentVersionId: forkVersionId,
        name: forkBranchName.trim(),
      });
      // Set this new branch as active
      await updateArtifactBranch(artifactId, result.branch.id, { isActive: true });
      setShowForkModal(false);
      setForkVersionId(null);
      setForkBranchName('');
      await fetchBranches();
      await fetchVersions();
    } catch (err) {
      console.error('[VersionHistoryPanel] Failed to fork:', err);
      alert(t('version.forkError') || 'Failed to create branch');
    } finally {
      setForking(false);
    }
  };

  const handleSwitchBranch = async (branchId: string) => {
    try {
      await updateArtifactBranch(artifactId, branchId, { isActive: true });
      setActiveBranchId(branchId);
      setShowBranchDropdown(false);
      await fetchBranches();
      await fetchVersions();
    } catch (err) {
      console.error('[VersionHistoryPanel] Failed to switch branch:', err);
      alert(t('version.switchBranchError') || 'Failed to switch branch');
    }
  };

  const handleStartRenameBranch = (branch: ArtifactBranch) => {
    setEditingBranchId(branch.id);
    setEditingBranchName(branch.name);
  };

  const handleSaveRenameBranch = async () => {
    if (!editingBranchId || !editingBranchName.trim()) return;
    try {
      await updateArtifactBranch(artifactId, editingBranchId, { name: editingBranchName.trim() });
      setEditingBranchId(null);
      setEditingBranchName('');
      await fetchBranches();
    } catch (err) {
      console.error('[VersionHistoryPanel] Failed to rename branch:', err);
      alert(t('version.renameBranchError') || 'Failed to rename branch');
    }
  };

  const handleDeleteBranch = async (branchId: string) => {
    if (!confirm(t('version.deleteBranchConfirm') || 'Are you sure you want to delete this branch?')) return;
    try {
      await deleteArtifactBranch(artifactId, branchId);
      if (activeBranchId === branchId) {
        setActiveBranchId(null);
      }
      await fetchBranches();
      await fetchVersions();
    } catch (err) {
      console.error('[VersionHistoryPanel] Failed to delete branch:', err);
      alert(t('version.deleteBranchError') || 'Failed to delete branch');
    }
  };

  const handleNewBranch = () => {
    setForkVersionId(null);
    setForkBranchName(t('version.newBranch') || 'New Branch');
    setShowForkModal(true);
  };

  const getBranchName = (branchId: string | undefined): string | null => {
    if (!branchId) return null;
    const branch = branches.find(b => b.id === branchId);
    return branch?.name || null;
  };

  const getCurrentBranchName = (): string => {
    if (!activeBranchId) return t('version.branchMain') || 'Main';
    const branch = branches.find(b => b.id === activeBranchId);
    return branch?.name || t('version.branchMain') || 'Main';
  };

  // Filter versions by active branch
  const filteredVersions = activeBranchId
    ? versions.filter(v => v.branchId === activeBranchId)
    : versions.filter(v => !v.branchId);

  if (diffVersions) {
    return (
      <DiffViewer
        leftVersion={diffVersions.left}
        rightVersion={diffVersions.right}
        artifactId={artifactId}
        onClose={handleCloseDiff}
      />
    );
  }

  if (!isOpen) return null;

  return (
    <div className="version-history-overlay" onClick={onClose}>
      <div className="version-history-panel" onClick={(e) => e.stopPropagation()}>
        <div className="version-history-header">
          <h2>{t('version.title')}</h2>
          <div className="version-history-actions">
            {versions.length >= 2 && (
              <button
                type="button"
                className={`version-compare-btn ${compareMode ? 'active' : ''}`}
                onClick={() => {
                  setCompareMode(!compareMode);
                  if (compareMode) {
                    setSelectedVersions(new Set());
                  }
                }}
              >
                {t('diff.compare')}
              </button>
            )}
            <button
              type="button"
              className="version-history-close"
              onClick={onClose}
              aria-label={t('common.close')}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M15 5L5 15M5 5l10 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>

        {/* Branch selector */}
        <div className="version-history-branch-bar">
          <div className="branch-selector">
            <button
              type="button"
              className="branch-selector-btn"
              onClick={() => setShowBranchDropdown(!showBranchDropdown)}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M4 4H8M8 4V8M8 4L12 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 12H8M8 12V8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <span>{getCurrentBranchName()}</span>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M3 5L6 8L9 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>

            {showBranchDropdown && (
              <div className="branch-dropdown">
                <div className="branch-dropdown-header">
                  <span>{t('version.switchBranch') || 'Switch Branch'}</span>
                </div>
                <div className="branch-dropdown-items">
                  {/* Main branch (no branchId) */}
                  <button
                    type="button"
                    className={`branch-dropdown-item ${!activeBranchId ? 'active' : ''}`}
                    onClick={() => handleSwitchBranch('')}
                  >
                    <span className="branch-name">{t('version.branchMain') || 'Main'}</span>
                    {!activeBranchId && <span className="branch-active-indicator">✓</span>}
                  </button>
                  {/* Other branches */}
                  {branches.map(branch => (
                    editingBranchId === branch.id ? (
                      <div key={branch.id} className="branch-dropdown-item editing">
                        <input
                          type="text"
                          value={editingBranchName}
                          onChange={(e) => setEditingBranchName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRenameBranch();
                            if (e.key === 'Escape') setEditingBranchId(null);
                          }}
                          onBlur={handleSaveRenameBranch}
                          autoFocus
                        />
                      </div>
                    ) : (
                      <div key={branch.id} className={`branch-dropdown-item ${activeBranchId === branch.id ? 'active' : ''}`}>
                        <button
                          type="button"
                          className="branch-name-btn"
                          onClick={() => handleSwitchBranch(branch.id)}
                        >
                          <span className="branch-name">{branch.name}</span>
                        </button>
                        <div className="branch-actions">
                          <button
                            type="button"
                            className="branch-action-btn"
                            onClick={() => handleStartRenameBranch(branch)}
                            title={t('common.rename') || 'Rename'}
                          >
                            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                              <path d="M10.5 1.5L12.5 3.5L4 12H2V10L10.5 1.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/>
                            </svg>
                          </button>
                          <button
                            type="button"
                            className="branch-action-btn delete"
                            onClick={() => handleDeleteBranch(branch.id)}
                            title={t('common.delete') || 'Delete'}
                          >
                            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                              <path d="M2 4H12M5 4V3C5 2.44772 5.44772 2 6 2H8C8.55228 2 9 2.44772 9 3V4M11 4V11C11 11.5523 10.5523 12 10 12H4C3.44772 12 3 11.5523 3 11V4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
                            </svg>
                          </button>
                        </div>
                      </div>
                    )
                  ))}
                </div>
                <div className="branch-dropdown-footer">
                  <button type="button" className="new-branch-btn" onClick={handleNewBranch}>
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M7 3V11M3 7H11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                    <span>{t('version.newBranch') || 'New Branch'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="version-history-content">
          {loading && branchesLoading && (
            <div className="version-history-loading">
              <span>{t('common.loading')}</span>
            </div>
          )}

          {error && (
            <div className="version-history-error">
              <span>{error}</span>
              <button type="button" onClick={fetchVersions}>
                {t('common.retry')}
              </button>
            </div>
          )}

          {!loading && !error && filteredVersions.length === 0 && (
            <div className="version-history-empty">
              <span>{t('version.empty')}</span>
            </div>
          )}

          {!loading && !error && filteredVersions.length > 0 && (
            <div className="version-list">
              {filteredVersions.map((version, index) => {
                const branchName = getBranchName(version.branchId);
                return (
                  <div
                    key={version.id}
                    className={`version-item ${selectedVersions.has(version.id) ? 'selected' : ''}`}
                  >
                    {compareMode && (
                      <div className="version-item-checkbox">
                        <input
                          type="checkbox"
                          id={`version-select-${version.id}`}
                          checked={selectedVersions.has(version.id)}
                          onChange={() => handleToggleSelect(version.id)}
                        />
                      </div>
                    )}
                    <div className="version-item-content">
                      <div className="version-item-header">
                        <div className="version-number">
                          <span className="version-badge">v{version.versionNumber}</span>
                          {index === 0 && <span className="version-current-badge">{t('version.current')}</span>}
                          {branchName && (
                            <span className="version-branch-badge" title={t('version.versionsInBranch') || 'Branch'}>
                              {branchName}
                            </span>
                          )}
                        </div>
                        <span className="version-time">{formatTimestamp(version.createdAt)}</span>
                      </div>
                      <div className="version-item-meta">
                        <span className={`version-source source-${version.source}`}>
                          {getSourceLabel(version.source, t)}
                        </span>
                      </div>
                      {version.comment && (
                        <div className="version-item-comment">
                          <span>{version.comment}</span>
                        </div>
                      )}
                      {!compareMode && (
                        <div className="version-item-actions">
                          <button
                            type="button"
                            className="version-action-btn view"
                            onClick={() => handlePreview(version)}
                          >
                            {t('version.view')}
                          </button>
                          <button
                            type="button"
                            className="version-action-btn fork"
                            onClick={() => handleOpenForkModal(version.id)}
                            title={t('version.forkFromThis') || 'Fork from this version'}
                          >
                            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                              <path d="M4 4H8M8 4V8M8 4L12 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M12 12H8M8 12V8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                            <span>{t('version.forkBranch') || 'Fork'}</span>
                          </button>
                          {index !== 0 && (
                            <button
                              type="button"
                              className="version-action-btn restore"
                              onClick={() => handleRestore(version.id)}
                              disabled={restoring === version.id}
                            >
                              {restoring === version.id ? t('common.loading') : t('version.restore')}
                            </button>
                          )}
                          <button
                            type="button"
                            className="version-action-btn rate"
                            onClick={() => setExpandedRating(expandedRating === version.id ? null : version.id)}
                          >
                            {t('rating.rate')}
                          </button>
                        </div>
                      )}
                      {expandedRating === version.id && (
                        <div className="version-item-rating-panel">
                          <ArtifactRating
                            artifactId={artifactId}
                            compact
                            inline
                            onRated={() => setExpandedRating(null)}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              {compareMode && selectedVersions.size === 2 && (
                <div className="version-compare-actions">
                  <button
                    type="button"
                    className="version-action-btn primary"
                    onClick={handleCompare}
                  >
                    {t('diff.compareVersions')}
                  </button>
                  <span className="version-compare-hint">{t('diff.selectTwo')}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Fork Modal */}
        {showForkModal && (
          <div className="modal-overlay" onClick={() => setShowForkModal(false)}>
            <div className="fork-modal" onClick={(e) => e.stopPropagation()}>
              <div className="fork-modal-header">
                <h3>{t('version.forkBranch') || 'Create Branch'}</h3>
                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setShowForkModal(false)}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M12 4L4 12M4 4l8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                </button>
              </div>
              <div className="fork-modal-body">
                <label htmlFor="fork-branch-name">{t('version.branchName') || 'Branch Name'}</label>
                <input
                  id="fork-branch-name"
                  type="text"
                  value={forkBranchName}
                  onChange={(e) => setForkBranchName(e.target.value)}
                  placeholder={t('version.branchNamePlaceholder') || 'Enter branch name'}
                  autoFocus
                />
              </div>
              <div className="fork-modal-footer">
                <button
                  type="button"
                  className="modal-btn cancel"
                  onClick={() => setShowForkModal(false)}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  className="modal-btn primary"
                  onClick={handleFork}
                  disabled={forking || !forkBranchName.trim()}
                >
                  {forking ? t('common.loading') : (t('common.create') || 'Create')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

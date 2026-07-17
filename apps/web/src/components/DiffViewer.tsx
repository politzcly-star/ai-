import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n';
import type { ArtifactVersion } from './VersionHistoryPanel';

export interface DiffViewerProps {
  leftVersion: ArtifactVersion;
  rightVersion: ArtifactVersion;
  onClose: () => void;
  artifactId: string;
}

type ViewMode = 'side-by-side' | 'overlay' | 'unified';

interface DiffLine {
  type: 'unchanged' | 'added' | 'removed' | 'modified';
  leftLineNum?: number;
  rightLineNum?: number;
  leftContent?: string;
  rightContent?: string;
}

function computeTextDiff(oldText: string, newText: string): DiffLine[] {
  const oldLines = oldText.split('\n');
  const newLines = newText.split('\n');
  const result: DiffLine[] = [];

  // Simple LCS-based diff
  const m = oldLines.length;
  const n = newLines.length;

  // Build LCS matrix
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i]![j] = (dp[i - 1]![j - 1] ?? 0) + 1;
      } else {
        dp[i]![j] = Math.max(dp[i - 1]![j] ?? 0, dp[i]![j - 1] ?? 0);
      }
    }
  }

  // Backtrack to build diff
  const diff: DiffLine[] = [];
  let i = m, j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      diff.unshift({
        type: 'unchanged',
        leftLineNum: i,
        rightLineNum: j,
        leftContent: oldLines[i - 1] ?? '',
        rightContent: newLines[j - 1] ?? '',
      });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || (dp[i]![j - 1] ?? 0) >= (dp[i - 1]![j] ?? 0))) {
      diff.unshift({
        type: 'added',
        rightLineNum: j,
        rightContent: newLines[j - 1] ?? '',
      });
      j--;
    } else {
      diff.unshift({
        type: 'removed',
        leftLineNum: i,
        leftContent: oldLines[i - 1] ?? '',
      });
      i--;
    }
  }

  // Merge consecutive removed/added lines into modified pairs
  const merged: DiffLine[] = [];
  let k = 0;
  while (k < diff.length) {
    const curr = diff[k]!;
    const next = diff[k + 1];
    if (curr.type === 'removed' && next?.type === 'added') {
      merged.push({
        type: 'modified',
        leftLineNum: curr.leftLineNum,
        rightLineNum: next.rightLineNum,
        leftContent: curr.leftContent,
        rightContent: next.rightContent,
      });
      k += 2;
    } else {
      merged.push(curr);
      k++;
    }
  }

  return merged;
}

function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DiffViewer({ leftVersion, rightVersion, onClose, artifactId }: DiffViewerProps) {
  const t = useT();
  const [viewMode, setViewMode] = useState<ViewMode>('side-by-side');
  const [leftContent, setLeftContent] = useState<string | null>(null);
  const [rightContent, setRightContent] = useState<string | null>(null);
  const [leftLoading, setLeftLoading] = useState(true);
  const [rightLoading, setRightLoading] = useState(true);
  const [overlayOpacity, setOverlayOpacity] = useState(50);
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const sliderRef = useRef<HTMLDivElement>(null);
  const leftIframeRef = useRef<HTMLIFrameElement>(null);
  const rightIframeRef = useRef<HTMLIFrameElement>(null);

  // Fetch left version content
  useEffect(() => {
    let cancelled = false;
    setLeftLoading(true);
    fetch(`/api/artifacts/${encodeURIComponent(artifactId)}/versions/${encodeURIComponent(leftVersion.id)}/content`, {
      credentials: 'include',
    })
      .then(r => r.text())
      .then(text => {
        if (!cancelled) {
          setLeftContent(text);
          setLeftLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLeftContent('');
          setLeftLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [artifactId, leftVersion.id]);

  // Fetch right version content
  useEffect(() => {
    let cancelled = false;
    setRightLoading(true);
    fetch(`/api/artifacts/${encodeURIComponent(artifactId)}/versions/${encodeURIComponent(rightVersion.id)}/content`, {
      credentials: 'include',
    })
      .then(r => r.text())
      .then(text => {
        if (!cancelled) {
          setRightContent(text);
          setRightLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRightContent('');
          setRightLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [artifactId, rightVersion.id]);

  // Compute diff lines
  const diffLines = useMemo(() => {
    if (!leftContent || !rightContent) return [];
    return computeTextDiff(leftContent, rightContent);
  }, [leftContent, rightContent]);

  // Count changes
  const stats = useMemo(() => {
    const added = diffLines.filter(l => l.type === 'added').length;
    const removed = diffLines.filter(l => l.type === 'removed').length;
    const modified = diffLines.filter(l => l.type === 'modified').length;
    return { added, removed, modified };
  }, [diffLines]);

  // Check if content is HTML
  const isHtml = useMemo(() => {
    const htmlPattern = /<(!DOCTYPE|html|head|body|div|span|p|a|img|table|form)\b/i;
    return htmlPattern.test(leftContent || '') || htmlPattern.test(rightContent || '');
  }, [leftContent, rightContent]);

  // Handle slider drag
  const handleSliderMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const container = sliderRef.current?.parentElement;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const percent = Math.max(0, Math.min(100, (x / rect.width) * 100));
      setSliderPosition(percent);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  // Generate iframe srcdoc for preview
  const generateSrcdoc = useCallback((content: string): string => {
    if (content.trim().startsWith('<!DOCTYPE') || content.trim().startsWith('<html')) {
      return content;
    }
    return `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{font-family:system-ui;padding:16px;background:#fff;margin:0;white-space:pre-wrap;word-break:break-word}</style></head><body>${content}</body></html>`;
  }, []);

  return (
    <div className="diff-viewer-overlay" onClick={onClose}>
      <div className="diff-viewer" onClick={(e) => e.stopPropagation()}>
        <div className="diff-header">
          <div className="diff-header-left">
            <span className="diff-label diff-label-before">{t('diff.before')}</span>
            <span className="diff-version-badge">v{leftVersion.versionNumber}</span>
            <span className="diff-timestamp">{formatTimestamp(leftVersion.createdAt)}</span>
          </div>
          <div className="diff-header-center">
            <div className="diff-stats">
              {stats.added > 0 && <span className="diff-stat diff-stat-added">+{stats.added}</span>}
              {stats.removed > 0 && <span className="diff-stat diff-stat-removed">-{stats.removed}</span>}
              {stats.modified > 0 && <span className="diff-stat diff-stat-modified">~{stats.modified}</span>}
              {stats.added === 0 && stats.removed === 0 && stats.modified === 0 && (
                <span className="diff-stat diff-stat-no-changes">{t('diff.noChanges')}</span>
              )}
            </div>
          </div>
          <div className="diff-header-right">
            <span className="diff-timestamp">{formatTimestamp(rightVersion.createdAt)}</span>
            <span className="diff-version-badge">v{rightVersion.versionNumber}</span>
            <span className="diff-label diff-label-after">{t('diff.after')}</span>
          </div>
        </div>

        <div className="diff-toolbar">
          <div className="diff-view-modes">
            <button
              type="button"
              className={`diff-mode-btn ${viewMode === 'side-by-side' ? 'active' : ''}`}
              onClick={() => setViewMode('side-by-side')}
            >
              {t('diff.sideBySide')}
            </button>
            <button
              type="button"
              className={`diff-mode-btn ${viewMode === 'overlay' ? 'active' : ''}`}
              onClick={() => setViewMode('overlay')}
            >
              {t('diff.overlay')}
            </button>
            <button
              type="button"
              className={`diff-mode-btn ${viewMode === 'unified' ? 'active' : ''}`}
              onClick={() => setViewMode('unified')}
            >
              {t('diff.unified')}
            </button>
          </div>
          <button
            type="button"
            className="diff-close-btn"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M15 5L5 15M5 5l10 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="diff-content">
          {viewMode === 'side-by-side' && (
            <div className="diff-side-by-side">
              <div className="diff-pane diff-pane-left">
                <div className="diff-pane-header">{t('diff.before')} v{leftVersion.versionNumber}</div>
                <div className="diff-pane-body">
                  {leftLoading ? (
                    <div className="diff-loading">{t('common.loading')}</div>
                  ) : isHtml ? (
                    <iframe
                      ref={leftIframeRef}
                      className="diff-iframe"
                      srcDoc={generateSrcdoc(leftContent || '')}
                      sandbox="allow-scripts allow-same-origin"
                      title={`Version ${leftVersion.versionNumber} preview`}
                    />
                  ) : (
                    <pre className="diff-code">{leftContent || ''}</pre>
                  )}
                </div>
              </div>

              <div className="diff-divider" ref={sliderRef}>
                <div
                  className="diff-slider"
                  style={{ left: `${sliderPosition}%` }}
                  onMouseDown={handleSliderMouseDown}
                >
                  <div className="diff-slider-handle">
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                      <path d="M4 2L1 6L4 10M8 2L11 6L8 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="diff-pane diff-pane-right">
                <div className="diff-pane-header">{t('diff.after')} v{rightVersion.versionNumber}</div>
                <div className="diff-pane-body">
                  {rightLoading ? (
                    <div className="diff-loading">{t('common.loading')}</div>
                  ) : isHtml ? (
                    <iframe
                      ref={rightIframeRef}
                      className="diff-iframe"
                      srcDoc={generateSrcdoc(rightContent || '')}
                      sandbox="allow-scripts allow-same-origin"
                      title={`Version ${rightVersion.versionNumber} preview`}
                    />
                  ) : (
                    <pre className="diff-code">{rightContent || ''}</pre>
                  )}
                </div>
              </div>
            </div>
          )}

          {viewMode === 'overlay' && (
            <div className="diff-overlay">
              <div className="diff-overlay-controls">
                <label className="diff-overlay-label">
                  {t('diff.opacity')}: {overlayOpacity}%
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={overlayOpacity}
                  onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                  className="diff-overlay-slider"
                />
              </div>
              <div className="diff-overlay-container">
                <div className="diff-overlay-pane diff-overlay-left">
                  <div className="diff-overlay-header">{t('diff.before')} v{leftVersion.versionNumber}</div>
                  {leftLoading ? (
                    <div className="diff-loading">{t('common.loading')}</div>
                  ) : isHtml ? (
                    <iframe
                      className="diff-iframe"
                      srcDoc={generateSrcdoc(leftContent || '')}
                      sandbox="allow-scripts allow-same-origin"
                      title={`Version ${leftVersion.versionNumber}`}
                    />
                  ) : (
                    <pre className="diff-code">{leftContent || ''}</pre>
                  )}
                </div>
                <div
                  className="diff-overlay-pane diff-overlay-right"
                  style={{ opacity: overlayOpacity / 100 }}
                >
                  <div className="diff-overlay-header">{t('diff.after')} v{rightVersion.versionNumber}</div>
                  {rightLoading ? (
                    <div className="diff-loading">{t('common.loading')}</div>
                  ) : isHtml ? (
                    <iframe
                      className="diff-iframe"
                      srcDoc={generateSrcdoc(rightContent || '')}
                      sandbox="allow-scripts allow-same-origin"
                      title={`Version ${rightVersion.versionNumber}`}
                    />
                  ) : (
                    <pre className="diff-code">{rightContent || ''}</pre>
                  )}
                </div>
              </div>
            </div>
          )}

          {viewMode === 'unified' && (
            <div className="diff-unified">
              <div className="diff-unified-header">
                <span className="diff-unified-label">{t('diff.changes')}</span>
              </div>
              <div className="diff-unified-body">
                {diffLines.length === 0 ? (
                  <div className="diff-loading">{t('common.loading')}</div>
                ) : (
                  <table className="diff-table">
                    <tbody>
                      {diffLines.map((line, idx) => (
                        <tr
                          key={idx}
                          className={`diff-line diff-line-${line.type}`}
                        >
                          <td className="diff-line-num diff-line-left">
                            {line.leftLineNum || ''}
                          </td>
                          <td className="diff-line-num diff-line-right">
                            {line.rightLineNum || ''}
                          </td>
                          <td className="diff-line-sign">
                            {line.type === 'added' && '+'}
                            {line.type === 'removed' && '-'}
                            {line.type === 'modified' && '~'}
                            {line.type === 'unchanged' && ' '}
                          </td>
                          <td className="diff-line-content">
                            <pre>{line.leftContent || line.rightContent || ''}</pre>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

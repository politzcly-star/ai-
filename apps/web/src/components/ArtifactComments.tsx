import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';

export interface ArtifactCommentData {
  id: string;
  artifactId: string;
  userId: string;
  content: string;
  positionX?: number;
  positionY?: number;
  resolved: boolean;
  createdAt: number;
  // Element targeting
  elementId?: string;
  elementSelector?: string;
  elementLabel?: string;
  elementRect?: { x: number; y: number; width: number; height: number };
  // AI response tracking
  aiResponded?: boolean;
  aiResponseAt?: number;
  editFailed?: boolean;
  editFailedReason?: string;
}

export interface ArtifactCommentsProps {
  artifactId: string;
  isOpen: boolean;
  onClose: () => void;
  onAddComment?: (position?: { x: number; y: number }) => void;
  showPinMode?: boolean;
  onPreviewClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  // Element selection support
  onSelectElement?: (element: { id: string; label: string; rect: DOMRect } | null) => void;
  selectedElement?: { id: string; label: string; rect: DOMRect } | null;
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

export function ArtifactComments({
  artifactId,
  isOpen,
  onClose,
  onAddComment,
  showPinMode = false,
  onPreviewClick,
  onSelectElement,
  selectedElement,
}: ArtifactCommentsProps) {
  const t = useT();
  const [comments, setComments] = useState<ArtifactCommentData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [showResolved, setShowResolved] = useState(true);
  const previewRef = useRef<HTMLDivElement | null>(null);

  const fetchComments = useCallback(async () => {
    if (!isOpen) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/artifacts/${encodeURIComponent(artifactId)}/comments`, {
        credentials: 'include',
      });
      if (!resp.ok) {
        throw new Error(`Failed to fetch comments: ${resp.status}`);
      }
      const data = await resp.json();
      setComments(data.comments || []);
    } catch (err) {
      console.error('[ArtifactComments] Failed to fetch comments:', err);
      setError(t('comment.fetchError'));
    } finally {
      setLoading(false);
    }
  }, [artifactId, isOpen, t]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const handleSubmit = async () => {
    if (!newComment.trim()) return;

    setSubmitting(true);
    try {
      const resp = await fetch(`/api/artifacts/${encodeURIComponent(artifactId)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ content: newComment.trim() }),
      });
      if (!resp.ok) {
        throw new Error(`Failed to create comment: ${resp.status}`);
      }
      const data = await resp.json();
      setComments((prev) => [data.comment, ...prev]);
      setNewComment('');
    } catch (err) {
      console.error('[ArtifactComments] Failed to create comment:', err);
      alert(t('comment.createError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolve = async (commentId: string, resolved: boolean) => {
    try {
      const resp = await fetch(`/api/comments/${encodeURIComponent(commentId)}/resolve`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ resolved }),
      });
      if (!resp.ok) {
        throw new Error(`Failed to update comment: ${resp.status}`);
      }
      const data = await resp.json();
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? data.comment : c))
      );
    } catch (err) {
      console.error('[ArtifactComments] Failed to update comment:', err);
      alert(t('comment.updateError'));
    }
  };

  const handleDelete = async (commentId: string) => {
    if (!confirm(t('comment.confirmDelete'))) return;

    try {
      const resp = await fetch(`/api/comments/${encodeURIComponent(commentId)}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!resp.ok) {
        throw new Error(`Failed to delete comment: ${resp.status}`);
      }
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      console.error('[ArtifactComments] Failed to delete comment:', err);
      alert(t('comment.deleteError'));
    }
  };

  const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!showPinMode) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    onAddComment?.({ x, y });
  };

  const filteredComments = comments.filter((c) => {
    if (filter === 'open') return !c.resolved;
    if (filter === 'resolved') return c.resolved;
    return true;
  });

  const pendingComments = comments.filter((c) => !c.resolved);
  const resolvedComments = comments.filter((c) => c.resolved);

  const displayedComments = showResolved ? filteredComments : pendingComments.filter((c) => !c.resolved);

  const handleJumpToElement = (comment: ArtifactCommentData) => {
    if (comment.elementId) {
      const iframe = document.querySelector('iframe[data-od-sandbox-shim]') as HTMLIFrameElement;
      if (iframe?.contentWindow) {
        iframe.contentWindow.postMessage(
          { type: 'od-edit-selected', id: comment.elementId, bridgedFrom: 'comment' },
          '*',
        );
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="artifact-comments-overlay" onClick={onClose}>
      <div className="artifact-comments-panel" onClick={(e) => e.stopPropagation()}>
        <div className="artifact-comments-header">
          <h2>{t('comment.title')}</h2>
          <button
            type="button"
            className="artifact-comments-close"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M15 5L5 15M5 5l10 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="artifact-comments-stats">
          <button
            type="button"
            className={`stat-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            {t('comment.all')} ({comments.length})
          </button>
          <button
            type="button"
            className={`stat-btn ${filter === 'open' ? 'active' : ''}`}
            onClick={() => setFilter('open')}
          >
            {t('comment.open')} ({pendingComments.length})
          </button>
          <button
            type="button"
            className={`stat-btn ${filter === 'resolved' ? 'active' : ''}`}
            onClick={() => setFilter('resolved')}
          >
            {t('comment.resolved')} ({resolvedComments.length})
          </button>
        </div>

        {selectedElement && (
          <div className="element-selection-preview">
            <span className="element-selection-label">
              {t('comment.elementSelected')}: {selectedElement.label}
            </span>
            <button
              type="button"
              className="artifact-action-btn small"
              onClick={() => onSelectElement?.(null)}
            >
              {t('comment.clearSelection')}
            </button>
          </div>
        )}

        <div className="artifact-comments-input">
          <textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder={t('comment.placeholder')}
            rows={3}
          />
          <button
            type="button"
            className="submit-comment-btn"
            onClick={handleSubmit}
            disabled={submitting || !newComment.trim()}
          >
            {submitting ? t('common.loading') : t('comment.submit')}
          </button>
        </div>

        {showPinMode && (
          <div className="artifact-comments-pin-hint">
            <span>{t('comment.pinModeHint')}</span>
          </div>
        )}

        <div className="artifact-comments-content" ref={previewRef}>
          {loading && (
            <div className="artifact-comments-loading">
              <span>{t('common.loading')}</span>
            </div>
          )}

          {error && (
            <div className="artifact-comments-error">
              <span>{error}</span>
              <button type="button" onClick={fetchComments}>
                {t('common.retry')}
              </button>
            </div>
          )}

          {!loading && !error && displayedComments.length === 0 && (
            <div className="artifact-comments-empty">
              <span>{t('comment.empty')}</span>
            </div>
          )}

          {!loading && !error && displayedComments.length > 0 && (
            <div className="comment-list">
              {displayedComments.map((comment) => (
                <div
                  key={comment.id}
                  className={`comment-item ${comment.resolved ? 'resolved' : 'pending'} ${
                    comment.aiResponded ? 'ai-responded' : ''
                  } ${comment.editFailed ? 'edit-failed' : ''}`}
                  style={
                    comment.positionX !== undefined && comment.positionY !== undefined
                      ? {
                          left: `${comment.positionX}%`,
                          top: `${comment.positionY}%`,
                        }
                      : undefined
                  }
                >
                  <div className="comment-pin" />
                  <div className="comment-content">
                    <div className="comment-header">
                      <span className="comment-time">{formatTimestamp(comment.createdAt)}</span>
                      {comment.elementLabel && (
                        <span className="comment-target-badge">
                          {t('comment.elementTarget', { label: comment.elementLabel })}
                        </span>
                      )}
                      <span className={`comment-status ${comment.resolved ? 'resolved' : 'open'}`}>
                        {comment.resolved ? t('comment.resolved') : t('comment.pendingBadge')}
                      </span>
                      {comment.aiResponded && (
                        <span className="comment-status ai-responded">
                          {t('comment.aiResponded')}
                        </span>
                      )}
                      {comment.editFailed && (
                        <span className="comment-status error" title={comment.editFailedReason}>
                          {t('comment.editFailed')}
                        </span>
                      )}
                    </div>

                    {comment.elementLabel && (
                      <div className="comment-element-target">
                        <button
                          type="button"
                          className="comment-jump-btn"
                          onClick={() => handleJumpToElement(comment)}
                          title={t('comment.jumpToElement')}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
                          </svg>
                          {t('comment.jumpToElement')}
                        </button>
                      </div>
                    )}

                    <p className="comment-text">{comment.content}</p>

                    {comment.aiResponded && (
                      <div className="comment-ai-indicator">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                        </svg>
                        <span>{t('comment.aiResponded')}</span>
                        {comment.resolved && (
                          <>
                            <span className="ai-separator">·</span>
                            <span className="ai-resolved">{t('comment.changesApplied')}</span>
                          </>
                        )}
                      </div>
                    )}

                    {comment.editFailed && (
                      <div className="comment-error-indicator">
                        <span>{comment.editFailedReason || t('comment.editFailedHint')}</span>
                      </div>
                    )}

                    <div className="comment-actions">
                      <button
                        type="button"
                        className="comment-action-btn"
                        onClick={() => handleResolve(comment.id, !comment.resolved)}
                      >
                        {comment.resolved ? t('comment.unresolve') : t('comment.resolve')}
                      </button>
                      <button
                        type="button"
                        className="comment-action-btn delete"
                        onClick={() => handleDelete(comment.id)}
                      >
                        {t('common.delete')}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!showResolved && resolvedComments.length > 0 && (
            <button
              type="button"
              className="show-resolved-btn"
              onClick={() => setShowResolved(true)}
            >
              {t('comment.resolvedSection', { count: resolvedComments.length })}
            </button>
          )}

          {showResolved && resolvedComments.length > 0 && (
            <button
              type="button"
              className="hide-resolved-btn"
              onClick={() => setShowResolved(false)}
            >
              {t('comment.hideResolved')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface CommentPinProps {
  positionX: number;
  positionY: number;
  resolved: boolean;
  onClick: () => void;
}

export function CommentPin({ positionX, positionY, resolved, onClick }: CommentPinProps) {
  return (
    <button
      type="button"
      className={`comment-pin-marker ${resolved ? 'resolved' : ''}`}
      style={{ left: `${positionX}%`, top: `${positionY}%` }}
      onClick={onClick}
      aria-label="Comment pin"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 2C12 2 12 10 12 12C12 14 14 16 16 18L12 22L8 18C10 16 12 14 12 12C12 10 12 2 12 2Z"
          fill="currentColor"
        />
      </svg>
    </button>
  );
}

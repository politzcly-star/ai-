import { useCallback, useEffect, useState } from 'react';
import { useT } from '../i18n';
import { Icon } from './Icon';
import {
  getReview,
  createReview,
  updateReviewStatus,
  addReviewComment,
  deleteReviewComment,
  toggleReviewLike,
  getCollaborators,
  addCollaborator,
  removeCollaborator,
  type ReviewData,
  type ReviewCommentData,
  type CollaboratorData,
  type ReviewStatus,
  type CollaboratorRole,
} from '../api/review';

export interface ReviewPanelProps {
  projectId: string;
  isOpen: boolean;
  onClose: () => void;
}

function formatTimestamp(timestamp: number, t: ReturnType<typeof useT>): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return t('review.justNow');
  if (diffMins < 60) return t('review.minutesAgo', { count: diffMins });
  if (diffHours < 24) return t('review.hoursAgo', { count: diffHours });
  if (diffDays < 7) return t('review.daysAgo', { count: diffDays });

  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function StatusBadge({ status }: { status: ReviewStatus }) {
  const t = useT();
  const statusConfig: Record<ReviewStatus, { label: string; className: string }> = {
    pending: { label: t('review.pending'), className: 'review-status-pending' },
    in_review: { label: t('review.inReview'), className: 'review-status-in-review' },
    approved: { label: t('review.approved'), className: 'review-status-approved' },
    rejected: { label: t('review.rejected'), className: 'review-status-rejected' },
  };

  const config = statusConfig[status] || statusConfig.pending;

  return <span className={`review-status-badge ${config.className}`}>{config.label}</span>;
}

function RoleBadge({ role }: { role: CollaboratorRole }) {
  const t = useT();
  const roleConfig: Record<CollaboratorRole, { label: string; className: string }> = {
    owner: { label: t('review.roleOwner'), className: 'review-role-owner' },
    reviewer: { label: t('review.roleReviewer'), className: 'review-role-reviewer' },
    viewer: { label: t('review.roleViewer'), className: 'review-role-viewer' },
  };

  const config = roleConfig[role] || roleConfig.viewer;

  return <span className={`review-role-badge ${config.className}`}>{config.label}</span>;
}

export function ReviewPanel({ projectId, isOpen, onClose }: ReviewPanelProps) {
  const t = useT();
  const [review, setReview] = useState<ReviewData | null>(null);
  const [canModify, setCanModify] = useState(false);
  const [hasLiked, setHasLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [comments, setComments] = useState<ReviewCommentData[]>([]);
  const [collaborators, setCollaborators] = useState<CollaboratorData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<'comments' | 'collaborators'>('comments');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<CollaboratorRole>('viewer');
  const [inviting, setInviting] = useState(false);

  const fetchData = useCallback(async () => {
    if (!isOpen) return;
    setLoading(true);
    setError(null);
    try {
      const [reviewData, collabData] = await Promise.all([
        getReview(projectId),
        getCollaborators(projectId),
      ]);
      setReview(reviewData.review);
      setCanModify(reviewData.canModify);
      setHasLiked(reviewData.hasLiked);
      setLikeCount(reviewData.likeCount);
      setComments(reviewData.comments);
      setCollaborators(collabData.collaborators);
    } catch (err) {
      console.error('[ReviewPanel] Failed to fetch:', err);
      setError(t('review.fetchError'));
    } finally {
      setLoading(false);
    }
  }, [projectId, isOpen, t]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleCreateReview = async () => {
    try {
      const result = await createReview(projectId);
      setReview(result.review);
    } catch (err) {
      console.error('[ReviewPanel] Failed to create review:', err);
    }
  };

  const handleStatusChange = async (newStatus: ReviewStatus) => {
    if (!review) return;
    try {
      const result = await updateReviewStatus(review.id, newStatus);
      setReview(result.review);
    } catch (err) {
      console.error('[ReviewPanel] Failed to update status:', err);
      alert(t('review.updateError'));
    }
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim() || !review) return;

    setSubmitting(true);
    try {
      const result = await addReviewComment(review.id, newComment.trim());
      setComments((prev) => [...prev, result.comment]);
      setNewComment('');
    } catch (err) {
      console.error('[ReviewPanel] Failed to add comment:', err);
      alert(t('review.commentError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!confirm(t('review.confirmDeleteComment'))) return;
    if (!review) return;

    try {
      await deleteReviewComment(review.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      console.error('[ReviewPanel] Failed to delete comment:', err);
      alert(t('review.deleteError'));
    }
  };

  const handleToggleLike = async () => {
    if (!review) return;

    try {
      const result = await toggleReviewLike(review.id);
      setHasLiked(result.liked);
      setLikeCount(result.count);
    } catch (err) {
      console.error('[ReviewPanel] Failed to toggle like:', err);
    }
  };

  const handleInvite = async () => {
    if (!inviteEmail.trim()) return;

    setInviting(true);
    try {
      const result = await addCollaborator(projectId, inviteEmail.trim(), inviteRole);
      setCollaborators((prev) => [...prev, result.collaborator]);
      setInviteEmail('');
      setInviteRole('viewer');
    } catch (err) {
      console.error('[ReviewPanel] Failed to invite:', err);
      alert(t('review.inviteError'));
    } finally {
      setInviting(false);
    }
  };

  const handleRemoveCollaborator = async (userId: string) => {
    if (!confirm(t('review.confirmRemoveCollaborator'))) return;

    try {
      await removeCollaborator(projectId, userId);
      setCollaborators((prev) => prev.filter((c) => c.userId !== userId));
    } catch (err) {
      console.error('[ReviewPanel] Failed to remove collaborator:', err);
      alert(t('review.removeError'));
    }
  };

  if (!isOpen) return null;

  const statusOptions: ReviewStatus[] = ['pending', 'in_review', 'approved', 'rejected'];

  return (
    <div className="review-panel-overlay" onClick={onClose}>
      <div className="review-panel" onClick={(e) => e.stopPropagation()}>
        <div className="review-panel-header">
          <h2>{t('review.title')}</h2>
          <button
            type="button"
            className="review-panel-close"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        {error && (
          <div className="review-panel-error">
            <span>{error}</span>
            <button type="button" onClick={fetchData}>
              {t('common.retry')}
            </button>
          </div>
        )}

        {loading && (
          <div className="review-panel-loading">
            <span>{t('common.loading')}</span>
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="review-panel-content">
              {/* Status Section */}
              <div className="review-section">
                <div className="review-section-header">
                  <span className="review-section-title">{t('review.status')}</span>
                  {review && <StatusBadge status={review.status} />}
                </div>
                {canModify && review && (
                  <div className="review-status-buttons">
                    {statusOptions.map((status) => (
                      <button
                        key={status}
                        type="button"
                        className={`review-status-btn ${review.status === status ? 'active' : ''}`}
                        onClick={() => void handleStatusChange(status)}
                      >
                        <StatusBadge status={status} />
                      </button>
                    ))}
                  </div>
                )}
                {!review && (
                  <button
                    type="button"
                    className="review-create-btn"
                    onClick={() => void handleCreateReview()}
                  >
                    {t('review.startReview')}
                  </button>
                )}
              </div>

              {/* Like Section */}
              {review && (
                <div className="review-section">
                  <button
                    type="button"
                    className={`review-like-btn ${hasLiked ? 'liked' : ''}`}
                    onClick={() => void handleToggleLike()}
                  >
                    <Icon name={hasLiked ? 'heart-filled' : 'heart'} size={18} />
                    <span>
                      {t('review.likes', { count: likeCount })}
                    </span>
                  </button>
                </div>
              )}

              {/* Tabs */}
              {review && (
                <div className="review-tabs">
                  <button
                    type="button"
                    className={`review-tab ${activeTab === 'comments' ? 'active' : ''}`}
                    onClick={() => setActiveTab('comments')}
                  >
                    {t('review.comments')} ({comments.length})
                  </button>
                  <button
                    type="button"
                    className={`review-tab ${activeTab === 'collaborators' ? 'active' : ''}`}
                    onClick={() => setActiveTab('collaborators')}
                  >
                    {t('review.collaborators')} ({collaborators.length})
                  </button>
                </div>
              )}

              {/* Comments Tab */}
              {review && activeTab === 'comments' && (
                <div className="review-comments-section">
                  <div className="review-comments-input">
                    <textarea
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder={t('review.commentPlaceholder')}
                      rows={3}
                    />
                    <button
                      type="button"
                      className="review-submit-btn"
                      onClick={() => void handleSubmitComment()}
                      disabled={submitting || !newComment.trim()}
                    >
                      {submitting ? t('common.loading') : t('review.submitComment')}
                    </button>
                  </div>

                  <div className="review-comments-list">
                    {comments.length === 0 && (
                      <div className="review-comments-empty">
                        <span>{t('review.noComments')}</span>
                      </div>
                    )}
                    {comments.map((comment) => (
                      <div key={comment.id} className="review-comment-item">
                        <div className="review-comment-header">
                          <span className="review-comment-time">
                            {formatTimestamp(comment.createdAt, t)}
                          </span>
                          <button
                            type="button"
                            className="review-comment-delete"
                            onClick={() => void handleDeleteComment(comment.id)}
                          >
                            <Icon name="trash" size={14} />
                          </button>
                        </div>
                        <p className="review-comment-text">{comment.content}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Collaborators Tab */}
              {review && activeTab === 'collaborators' && (
                <div className="review-collaborators-section">
                  <div className="review-invite-form">
                    <input
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder={t('review.emailPlaceholder')}
                    />
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as CollaboratorRole)}
                    >
                      <option value="viewer">{t('review.roleViewer')}</option>
                      <option value="reviewer">{t('review.roleReviewer')}</option>
                    </select>
                    <button
                      type="button"
                      className="review-invite-btn"
                      onClick={() => void handleInvite()}
                      disabled={inviting || !inviteEmail.trim()}
                    >
                      {inviting ? t('common.loading') : t('review.invite')}
                    </button>
                  </div>

                  <div className="review-collaborators-list">
                    {collaborators.length === 0 && (
                      <div className="review-collaborators-empty">
                        <span>{t('review.noCollaborators')}</span>
                      </div>
                    )}
                    {collaborators.map((collab) => (
                      <div key={collab.id} className="review-collaborator-item">
                        <div className="review-collaborator-info">
                          <span className="review-collaborator-name">
                            {collab.user?.display_name || collab.user?.email || collab.userId}
                          </span>
                          <RoleBadge role={collab.role} />
                        </div>
                        <button
                          type="button"
                          className="review-collaborator-remove"
                          onClick={() => void handleRemoveCollaborator(collab.userId)}
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { useT } from '../i18n';
import type { Dict } from '../i18n/types';
import { Icon } from './Icon';
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  type Notification,
  type NotificationType,
} from '../api/notifications';

type Translator = ReturnType<typeof useT>;

function formatRelativeTime(timestamp: number, t: Translator): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return t('notifications.justNow');
  if (minutes < 60) return t('notifications.minutesAgo', { count: minutes });
  if (hours < 24) return t('notifications.hoursAgo', { count: hours });
  return t('notifications.daysAgo', { count: days });
}

function getNotificationIcon(type: NotificationType): string {
  switch (type) {
    case 'render_complete':
      return 'check';
    case 'render_failed':
      return 'alert-circle';
    case 'points_low':
      return 'credit-card';
    case 'system':
    default:
      return 'bell';
  }
}

function getNotificationTypeLabel(type: NotificationType, t: Translator): string {
  switch (type) {
    case 'render_complete':
      return t('notifications.renderComplete');
    case 'render_failed':
      return t('notifications.renderFailed');
    case 'points_low':
      return t('notifications.pointsLow');
    case 'system':
    default:
      return t('notifications.system');
  }
}

const NOTIFICATION_TYPES: Array<{ value: NotificationType | ''; label: keyof Dict }> = [
  { value: '', label: 'notifications.all' },
  { value: 'render_complete', label: 'notifications.renderComplete' },
  { value: 'render_failed', label: 'notifications.renderFailed' },
  { value: 'points_low', label: 'notifications.pointsLow' },
  { value: 'system', label: 'notifications.system' },
];

interface NotificationItemProps {
  notification: Notification;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
  t: Translator;
}

function NotificationItem({ notification, onMarkRead, onDelete, t }: NotificationItemProps) {
  return (
    <div
      className={`notification-panel-item ${notification.isRead ? 'notification-panel-item-read' : 'notification-panel-item-unread'}`}
      onClick={() => !notification.isRead && onMarkRead(notification.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !notification.isRead) {
          onMarkRead(notification.id);
        }
      }}
    >
      <div className={`notification-panel-icon notification-type-${notification.type}`}>
        <Icon name={getNotificationIcon(notification.type) as Parameters<typeof Icon>[0]['name']} size={20} />
      </div>
      <div className="notification-panel-content">
        <div className="notification-panel-header">
          <span className="notification-panel-title">{notification.title}</span>
          <span className="notification-panel-type-badge">{getNotificationTypeLabel(notification.type, t)}</span>
        </div>
        <p className="notification-panel-body">{notification.body}</p>
        <span className="notification-panel-time">{formatRelativeTime(notification.createdAt, t)}</span>
      </div>
      <div className="notification-panel-actions">
        {!notification.isRead && (
          <button
            type="button"
            className="notification-panel-action-btn"
            onClick={(e) => {
              e.stopPropagation();
              onMarkRead(notification.id);
            }}
            title={t('notifications.markRead')}
          >
            <Icon name="check" size={14} />
          </button>
        )}
        <button
          type="button"
          className="notification-panel-action-btn notification-panel-delete"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(notification.id);
          }}
          title={t('common.delete')}
        >
          <Icon name="trash" size={14} />
        </button>
      </div>
    </div>
  );
}

interface Props {
  onOpenSettings?: () => void;
}

export function NotificationPanel({ onOpenSettings }: Props) {
  const t = useT();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [filterType, setFilterType] = useState<NotificationType | ''>('');
  const limit = 20;

  const fetchNotifications = useCallback(async (pageNum: number, type: NotificationType | '') => {
    setLoading(true);
    try {
      const data = await getNotifications({
        page: pageNum,
        limit,
        type: type || undefined,
      });
      setNotifications(data.notifications);
      setTotalPages(data.totalPages);
      setTotal(data.total);
    } catch {
      // Silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchNotifications(page, filterType);
  }, [fetchNotifications, page, filterType]);

  const handleMarkRead = useCallback(async (id: string) => {
    try {
      await markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true, readAt: Date.now() } : n))
      );
    } catch {
      // Silently fail
    }
  }, []);

  const handleMarkAllRead = useCallback(async () => {
    try {
      await markAllAsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true, readAt: Date.now() }))
      );
    } catch {
      // Silently fail
    }
  }, []);

  const handleDelete = useCallback(async (id: string) => {
    try {
      await deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setTotal((prev) => Math.max(0, prev - 1));
    } catch {
      // Silently fail
    }
  }, []);

  const handleFilterChange = (type: NotificationType | '') => {
    setFilterType(type);
    setPage(1);
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="notification-panel">
      <div className="notification-panel-header">
        <h2 className="notification-panel-page-title">{t('notifications.title')}</h2>
        <div className="notification-panel-header-actions">
          {unreadCount > 0 && (
            <button
              type="button"
              className="notification-panel-mark-all-btn"
              onClick={handleMarkAllRead}
            >
              {t('notifications.markAllRead')}
            </button>
          )}
          {onOpenSettings && (
            <button
              type="button"
              className="notification-panel-settings-btn"
              onClick={onOpenSettings}
            >
              <Icon name="settings" size={16} />
              {t('notifications.preferences')}
            </button>
          )}
        </div>
      </div>

      <div className="notification-panel-filters">
        <select
          className="notification-panel-filter-select"
          value={filterType}
          onChange={(e) => handleFilterChange(e.target.value as NotificationType | '')}
        >
          {NOTIFICATION_TYPES.map(({ value, label }) => (
            <option key={value || 'all'} value={value}>
              {t(label)}
            </option>
          ))}
        </select>
      </div>

      <div className="notification-panel-list">
        {loading ? (
          <div className="notification-panel-loading">
            <Icon name="spinner" size={24} />
          </div>
        ) : notifications.length === 0 ? (
          <div className="notification-panel-empty">
            <Icon name="bell" size={48} />
            <p>{t('notifications.noNotifications')}</p>
          </div>
        ) : (
          <>
            {notifications.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                onMarkRead={handleMarkRead}
                onDelete={handleDelete}
                t={t}
              />
            ))}
          </>
        )}
      </div>

      {totalPages > 1 && (
        <div className="notification-panel-pagination">
          <button
            type="button"
            className="notification-panel-page-btn"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1 || loading}
          >
            <Icon name="chevron-left" size={16} />
          </button>
          <span className="notification-panel-page-info">
            {t('notifications.pageInfo', { page, totalPages, total })}
          </span>
          <button
            type="button"
            className="notification-panel-page-btn"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages || loading}
          >
            <Icon name="chevron-right" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

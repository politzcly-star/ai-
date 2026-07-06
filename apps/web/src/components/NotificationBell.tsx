import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { Icon } from './Icon';
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  type Notification,
  type NotificationType,
} from '../api/notifications';
import { navigate } from '../router';

function formatRelativeTime(timestamp: number, t: (key: string, opts?: Record<string, unknown>) => string): string {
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

function getNotificationTypeLabel(type: NotificationType, t: (key: string) => string): string {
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

interface NotificationItemProps {
  notification: Notification;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
  t: (key: string) => string;
}

function NotificationItem({ notification, onMarkRead, onDelete, t }: NotificationItemProps) {
  return (
    <div
      className={`notification-item ${notification.isRead ? 'notification-item-read' : 'notification-item-unread'}`}
      onClick={() => !notification.isRead && onMarkRead(notification.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !notification.isRead) {
          onMarkRead(notification.id);
        }
      }}
    >
      <div className={`notification-icon notification-type-${notification.type}`}>
        <Icon name={getNotificationIcon(notification.type) as Parameters<typeof Icon>[0]['name']} size={16} />
      </div>
      <div className="notification-content">
        <div className="notification-header">
          <span className="notification-title">{notification.title}</span>
          <span className="notification-type-badge">{getNotificationTypeLabel(notification.type, t)}</span>
        </div>
        <p className="notification-body">{notification.body}</p>
        <span className="notification-time">{formatRelativeTime(notification.createdAt, t)}</span>
      </div>
      <button
        type="button"
        className="notification-delete"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(notification.id);
        }}
        title={t('common.delete')}
        aria-label={t('common.delete')}
      >
        <Icon name="trash" size={14} />
      </button>
      {!notification.isRead && <span className="notification-unread-dot" aria-hidden="true" />}
    </div>
  );
}

interface Props {
  className?: string;
}

export function NotificationBell({ className }: Props) {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const count = await getUnreadCount();
      setUnreadCount(count);
    } catch {
      // Silently fail - notifications are non-critical
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getNotifications({ limit: 10 });
      setNotifications(data.notifications);
    } catch {
      // Silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchUnreadCount();
    const interval = setInterval(() => {
      void fetchUnreadCount();
    }, 30000); // Poll every 30 seconds
    return () => clearInterval(interval);
  }, [fetchUnreadCount]);

  useEffect(() => {
    if (isOpen) {
      void fetchNotifications();
    }
  }, [isOpen, fetchNotifications]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleMarkRead = useCallback(async (id: string) => {
    try {
      await markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true, readAt: Date.now() } : n))
      );
      void fetchUnreadCount();
    } catch {
      // Silently fail
    }
  }, [fetchUnreadCount]);

  const handleMarkAllRead = useCallback(async () => {
    try {
      await markAllAsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true, readAt: Date.now() }))
      );
      setUnreadCount(0);
    } catch {
      // Silently fail
    }
  }, []);

  const handleDelete = useCallback(async (id: string) => {
    try {
      await deleteNotification(id);
      setNotifications((prev) => {
        const deleted = prev.find((n) => n.id === id);
        if (deleted && !deleted.isRead) {
          setUnreadCount((c) => Math.max(0, c - 1));
        }
        return prev.filter((n) => n.id !== id);
      });
    } catch {
      // Silently fail
    }
  }, []);

  const handleViewAll = useCallback(() => {
    setIsOpen(false);
    navigate({ kind: 'notifications' });
  }, []);

  return (
    <div className={`notification-bell-container ${className ?? ''}`}>
      <button
        ref={buttonRef}
        type="button"
        className="notification-bell"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={t('notifications.title')}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <Icon name="bell" size={20} />
        {unreadCount > 0 && (
          <span className="notification-badge" aria-label={`${unreadCount} unread`}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div ref={dropdownRef} className="notification-dropdown" role="menu">
          <div className="notification-dropdown-header">
            <h3 className="notification-dropdown-title">{t('notifications.title')}</h3>
            <div className="notification-dropdown-actions">
              {unreadCount > 0 && (
                <button
                  type="button"
                  className="notification-action-btn"
                  onClick={handleMarkAllRead}
                >
                  {t('notifications.markAllRead')}
                </button>
              )}
              <button
                type="button"
                className="notification-action-btn"
                onClick={handleViewAll}
              >
                {t('notifications.viewAll')}
              </button>
            </div>
          </div>

          <div className="notification-list">
            {loading ? (
              <div className="notification-loading">
                <Icon name="spinner" size={20} />
              </div>
            ) : notifications.length === 0 ? (
              <div className="notification-empty">
                <Icon name="bell" size={32} />
                <p>{t('notifications.noNotifications')}</p>
              </div>
            ) : (
              notifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onMarkRead={handleMarkRead}
                  onDelete={handleDelete}
                  t={t}
                />
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

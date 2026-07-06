import { authFetch } from './auth';

export type NotificationType = 'render_complete' | 'render_failed' | 'points_low' | 'system';

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt: number | null;
  createdAt: number;
}

export interface NotificationPreferences {
  pushEnabled: boolean;
  emailEnabled: boolean;
  inAppEnabled: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}

export interface NotificationListResponse {
  notifications: Notification[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getNotifications(options?: {
  page?: number;
  limit?: number;
  type?: NotificationType;
}): Promise<NotificationListResponse> {
  const params = new URLSearchParams();
  if (options?.page) params.set('page', String(options.page));
  if (options?.limit) params.set('limit', String(options.limit));
  if (options?.type) params.set('type', options.type);

  const query = params.toString();
  const resp = await authFetch(`/api/notifications${query ? `?${query}` : ''}`);
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw new Error(msg);
  }
  return resp.json() as Promise<NotificationListResponse>;
}

export async function getUnreadCount(): Promise<number> {
  const resp = await authFetch('/api/notifications/unread-count');
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw new Error(msg);
  }
  const data = (await resp.json()) as { unreadCount: number };
  return data.unreadCount;
}

export async function markAsRead(notificationId: string): Promise<boolean> {
  const resp = await authFetch(`/api/notifications/${notificationId}/read`, { method: 'POST' });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw new Error(msg);
  }
  const data = (await resp.json()) as { success: boolean };
  return data.success;
}

export async function markAllAsRead(): Promise<number> {
  const resp = await authFetch('/api/notifications/read-all', { method: 'POST' });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw new Error(msg);
  }
  const data = (await resp.json()) as { markedRead: number };
  return data.markedRead;
}

export async function deleteNotification(notificationId: string): Promise<boolean> {
  const resp = await authFetch(`/api/notifications/${notificationId}`, { method: 'DELETE' });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw new Error(msg);
  }
  const data = (await resp.json()) as { success: boolean };
  return data.success;
}

export async function getPreferences(): Promise<NotificationPreferences> {
  const resp = await authFetch('/api/notifications/preferences');
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw new Error(msg);
  }
  return resp.json() as Promise<NotificationPreferences>;
}

export async function updatePreferences(prefs: Partial<NotificationPreferences>): Promise<NotificationPreferences> {
  const resp = await authFetch('/api/notifications/preferences', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(prefs),
  });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw new Error(msg);
  }
  return resp.json() as Promise<NotificationPreferences>;
}

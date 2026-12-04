import { api } from './client';
import type { NotificationItem, NotificationPage } from '../types/notification';

export const notificationsApi = {
  list: (options: { unreadOnly?: boolean; limit?: number } = {}) => {
    const params = new URLSearchParams({ limit: String(options.limit ?? 50) });
    if (options.unreadOnly) params.set('unread_only', 'true');
    return api.get<NotificationPage>(`/notifications?${params}`).then((r) => r.data);
  },
  markRead: (id: number) => api.patch<NotificationItem>(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.post<{ updated: number }>('/notifications/read-all').then((r) => r.data),
};

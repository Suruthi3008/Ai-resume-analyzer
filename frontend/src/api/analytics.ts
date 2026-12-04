import { api } from './client';
import type { AnalyticsData } from '../types/analytics';

export const analyticsApi = {
  get: (days: number | null, granularity: 'week' | 'month') => {
    const params = new URLSearchParams({ granularity });
    if (days) params.set('days', String(days));
    return api.get<AnalyticsData>(`/analytics?${params}`).then((r) => r.data);
  },
};

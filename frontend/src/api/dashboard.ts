import { api } from './client';
import type { DashboardSummary } from '../types/dashboard';

export const dashboardApi = {
  summary: () => api.get<DashboardSummary>('/dashboard/summary').then((r) => r.data),
};

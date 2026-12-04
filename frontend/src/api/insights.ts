import { api } from './client';
import type { CareerInsights } from '../types/insights';

export const insightsApi = {
  get: () => api.get<CareerInsights>('/career-insights').then((r) => r.data),
};

import { api } from './client';
import type {
  Application,
  Job,
  ApplicationCreatePayload,
  ApplicationPage,
  ApplicationStatus,
  ApplicationUpdatePayload,
  JobPayload,
  JobType,
  WorkMode,
} from '../types/application';

export interface ApplicationQuery {
  q?: string;
  statuses?: ApplicationStatus[];
  jobType?: JobType | '';
  workMode?: WorkMode | '';
  appliedFrom?: string;
  appliedTo?: string;
  minMatch?: number;
  sort?: string;
  limit?: number;
  offset?: number;
}

/** Builds the query string. Repeated status params (status=A&status=B) are what the API expects. */
export function buildApplicationQuery(query: ApplicationQuery): string {
  const params = new URLSearchParams();
  if (query.q?.trim()) params.set('q', query.q.trim());
  for (const status of query.statuses ?? []) params.append('status', status);
  if (query.jobType) params.set('job_type', query.jobType);
  if (query.workMode) params.set('work_mode', query.workMode);
  if (query.appliedFrom) params.set('applied_from', query.appliedFrom);
  if (query.appliedTo) params.set('applied_to', query.appliedTo);
  if (query.minMatch !== undefined) params.set('min_match', String(query.minMatch));
  if (query.sort) params.set('sort', query.sort);
  params.set('limit', String(query.limit ?? 10));
  params.set('offset', String(query.offset ?? 0));
  return params.toString();
}

export const applicationsApi = {
  list: (query: ApplicationQuery) =>
    api.get<ApplicationPage>(`/applications?${buildApplicationQuery(query)}`).then((r) => r.data),
  get: (id: number) => api.get<Application>(`/applications/${id}`).then((r) => r.data),
  create: (payload: ApplicationCreatePayload) =>
    api.post<Application>('/applications', payload).then((r) => r.data),
  update: (id: number, payload: ApplicationUpdatePayload) =>
    api.patch<Application>(`/applications/${id}`, payload).then((r) => r.data),
  remove: (id: number) => api.delete(`/applications/${id}`),
  exportCsv: () => api.get<Blob>('/applications/export', { responseType: 'blob' }).then((r) => r.data),
};

export const jobsApi = {
  list: () => api.get<Job[]>('/jobs?limit=200').then((r) => r.data),
  update: (id: number, payload: JobPayload) => api.put(`/jobs/${id}`, payload).then((r) => r.data),
};

import { api } from './client';
import type { Resume } from '../types/resume';

export const resumesApi = {
  list: () => api.get<Resume[]>('/resumes').then((r) => r.data),
  upload: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<Resume>('/resumes/upload', form).then((r) => r.data);
  },
  remove: (id: number) => api.delete(`/resumes/${id}`),
};

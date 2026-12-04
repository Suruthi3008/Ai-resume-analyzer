import { api } from './client';
import type { User } from '../types/user';

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export const authApi = {
  register: (payload: RegisterPayload) => api.post<AuthResponse>('/auth/register', payload).then((r) => r.data),
  login: (payload: { email: string; password: string }) =>
    api.post<AuthResponse>('/auth/login', payload).then((r) => r.data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get<User>('/users/me').then((r) => r.data),
  updateProfile: (payload: { name?: string; target_role?: string | null; location?: string | null }) =>
    api.patch<User>('/users/me', payload).then((r) => r.data),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/users/me/password', { current_password: currentPassword, new_password: newPassword }),
};

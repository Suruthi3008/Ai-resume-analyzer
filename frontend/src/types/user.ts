export type UserRole = 'USER' | 'ADMIN';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  target_role: string | null;
  location: string | null;
  created_at: string;
}

export interface Resume {
  id: number;
  file_name: string;
  file_size: number;
  mime_type: string;
  skills: string[];
  experience: string | null;
  education: string | null;
  projects: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

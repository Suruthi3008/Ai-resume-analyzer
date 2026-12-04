export type ApplicationStatus =
  | 'SAVED'
  | 'APPLIED'
  | 'ASSESSMENT'
  | 'INTERVIEW'
  | 'HR_INTERVIEW'
  | 'OFFER'
  | 'REJECTED'
  | 'WITHDRAWN';

export type JobType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP';
export type WorkMode = 'REMOTE' | 'HYBRID' | 'ON_SITE';

export interface Job {
  id: number;
  company_name: string;
  job_title: string;
  location: string | null;
  job_url: string | null;
  salary: string | null;
  job_type: JobType | null;
  work_mode: WorkMode | null;
  description: string | null;
  required_skills: string[];
  preferred_skills: string[];
  created_at: string;
  updated_at: string;
}

export interface Application {
  id: number;
  job_id: number;
  status: ApplicationStatus;
  applied_date: string | null;
  notes: string | null;
  next_action: string | null;
  next_action_date: string | null;
  created_at: string;
  updated_at: string;
  job: Job;
  ai_match_score?: number | null;
}

export interface ApplicationPage {
  items: Application[];
  total: number;
  limit: number;
  offset: number;
}

/** Payload for PUT /api/jobs/{id} and the job part of POST /api/applications. */
export interface JobPayload {
  company_name: string;
  job_title: string;
  location: string | null;
  job_url: string | null;
  salary: string | null;
  job_type: JobType | null;
  work_mode: WorkMode | null;
  description: string | null;
  required_skills: string[];
  preferred_skills: string[];
}

export interface ApplicationCreatePayload {
  job: JobPayload;
  status: ApplicationStatus;
  applied_date: string | null;
  notes: string | null;
  next_action: string | null;
  next_action_date: string | null;
}

export interface ApplicationUpdatePayload {
  status?: ApplicationStatus;
  applied_date?: string | null;
  notes?: string | null;
  next_action?: string | null;
  next_action_date?: string | null;
}

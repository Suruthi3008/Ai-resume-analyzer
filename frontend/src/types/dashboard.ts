import type { ApplicationStatus } from './application';

export interface DashboardStats {
  total_active: number;
  in_review: number;
  interviews: number;
  offers: number;
  response_rate: number;
}

export interface PipelineCount {
  status: ApplicationStatus;
  count: number;
}

export interface TimelinePoint {
  week_start: string;
  applications: number;
  interviews: number;
}

export interface UpcomingAction {
  application_id: number;
  company_name: string;
  job_title: string;
  status: ApplicationStatus;
  next_action: string | null;
  next_action_date: string;
  days_until: number;
}

export interface DashboardSummary {
  stats: DashboardStats;
  pipeline: PipelineCount[];
  timeline: TimelinePoint[];
  upcoming_actions: UpcomingAction[];
  funnel: Array<{ stage: string; count: number }>;
}

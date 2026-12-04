import type { ApplicationStatus, JobType, WorkMode } from '../types/application';

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  SAVED: 'Saved',
  APPLIED: 'Applied',
  ASSESSMENT: 'Assessment',
  INTERVIEW: 'Interview',
  HR_INTERVIEW: 'HR interview',
  OFFER: 'Offer received',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

/** Tailwind classes per status. Full class names are listed so Tailwind can detect them. */
export const STATUS_STYLES: Record<ApplicationStatus, { badge: string; dot: string }> = {
  SAVED: { badge: 'bg-slate-100 text-slate-700', dot: 'bg-slate-400' },
  APPLIED: { badge: 'bg-indigo-50 text-indigo-700', dot: 'bg-indigo-500' },
  ASSESSMENT: { badge: 'bg-violet-50 text-violet-700', dot: 'bg-violet-500' },
  INTERVIEW: { badge: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
  HR_INTERVIEW: { badge: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
  OFFER: { badge: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  REJECTED: { badge: 'bg-red-50 text-red-700', dot: 'bg-red-500' },
  WITHDRAWN: { badge: 'bg-slate-100 text-slate-500', dot: 'bg-slate-300' },
};

/** Kanban columns. Two related statuses share a column; dropping a card sets targetStatus. */
export interface KanbanColumnDef {
  id: string;
  title: string;
  statuses: ApplicationStatus[];
  targetStatus: ApplicationStatus;
}

export const KANBAN_COLUMNS: KanbanColumnDef[] = [
  { id: 'SAVED', title: 'Saved', statuses: ['SAVED'], targetStatus: 'SAVED' },
  { id: 'APPLIED', title: 'Applied', statuses: ['APPLIED'], targetStatus: 'APPLIED' },
  { id: 'ASSESSMENT', title: 'Assessment', statuses: ['ASSESSMENT'], targetStatus: 'ASSESSMENT' },
  { id: 'INTERVIEW', title: 'Interview', statuses: ['INTERVIEW', 'HR_INTERVIEW'], targetStatus: 'INTERVIEW' },
  { id: 'OFFER', title: 'Offer', statuses: ['OFFER'], targetStatus: 'OFFER' },
  { id: 'REJECTED', title: 'Rejected', statuses: ['REJECTED', 'WITHDRAWN'], targetStatus: 'REJECTED' },
];

export interface FilterTab {
  id: string;
  label: string;
  statuses: ApplicationStatus[];
}

export const FILTER_TABS: FilterTab[] = [
  { id: 'ALL', label: 'All', statuses: [] },
  { id: 'SAVED', label: 'Saved', statuses: ['SAVED'] },
  { id: 'APPLIED', label: 'Applied', statuses: ['APPLIED'] },
  { id: 'ASSESSMENT', label: 'Assessment', statuses: ['ASSESSMENT'] },
  { id: 'INTERVIEW', label: 'Interview', statuses: ['INTERVIEW', 'HR_INTERVIEW'] },
  { id: 'OFFER', label: 'Offer', statuses: ['OFFER'] },
  { id: 'REJECTED', label: 'Rejected', statuses: ['REJECTED', 'WITHDRAWN'] },
];

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
};

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  REMOTE: 'Remote',
  HYBRID: 'Hybrid',
  ON_SITE: 'On-site',
};

export const SORT_OPTIONS = [
  { value: '-updated_at', label: 'Recently updated' },
  { value: '-applied_date', label: 'Newest applied' },
  { value: 'applied_date', label: 'Oldest applied' },
  { value: 'company', label: 'Company A–Z' },
  { value: 'status', label: 'Status' },
];

import type {
  Application,
  ApplicationCreatePayload,
  ApplicationStatus,
  ApplicationUpdatePayload,
  JobPayload,
  JobType,
  WorkMode,
} from '../types/application';
import { toIsoDate } from './format';

export interface ApplicationFormValues {
  companyName: string;
  jobTitle: string;
  location: string;
  jobUrl: string;
  salary: string;
  jobType: JobType | '';
  workMode: WorkMode | '';
  description: string;
  requiredSkills: string;
  preferredSkills: string;
  status: ApplicationStatus;
  appliedDate: string;
  nextAction: string;
  nextActionDate: string;
  notes: string;
}

export type ApplicationFormErrors = Partial<Record<keyof ApplicationFormValues, string>>;

export const EMPTY_FORM_VALUES: ApplicationFormValues = {
  companyName: '',
  jobTitle: '',
  location: '',
  jobUrl: '',
  salary: '',
  jobType: '',
  workMode: '',
  description: '',
  requiredSkills: '',
  preferredSkills: '',
  status: 'APPLIED',
  appliedDate: '',
  nextAction: '',
  nextActionDate: '',
  notes: '',
};

const MAX_SKILLS = 40;
const MAX_SKILL_LENGTH = 50;

/** Splits "Python, FastAPI, , SQL" into ["Python", "FastAPI", "SQL"]. */
export function parseSkills(text: string): string[] {
  return text
    .split(',')
    .map((skill) => skill.trim())
    .filter(Boolean);
}

function validateSkillList(text: string): string | undefined {
  const skills = parseSkills(text);
  if (skills.length > MAX_SKILLS) return `Use at most ${MAX_SKILLS} skills.`;
  if (skills.some((skill) => skill.length > MAX_SKILL_LENGTH)) {
    return `Each skill must be ${MAX_SKILL_LENGTH} characters or fewer.`;
  }
  return undefined;
}

export function validateApplicationForm(values: ApplicationFormValues, today: Date = new Date()): ApplicationFormErrors {
  const errors: ApplicationFormErrors = {};

  if (!values.companyName.trim()) errors.companyName = 'Enter the company name.';
  else if (values.companyName.trim().length > 150) errors.companyName = 'Keep the company name under 150 characters.';

  if (!values.jobTitle.trim()) errors.jobTitle = 'Enter the job title.';
  else if (values.jobTitle.trim().length > 150) errors.jobTitle = 'Keep the job title under 150 characters.';

  if (values.jobUrl.trim() && !/^https?:\/\//i.test(values.jobUrl.trim())) {
    errors.jobUrl = 'Job URL must start with http:// or https://.';
  }

  if (values.salary.trim().length > 100) errors.salary = 'Keep the salary under 100 characters.';
  if (values.location.trim().length > 150) errors.location = 'Keep the location under 150 characters.';

  const skillError = validateSkillList(values.requiredSkills) ?? undefined;
  if (skillError) errors.requiredSkills = skillError;
  const preferredError = validateSkillList(values.preferredSkills);
  if (preferredError) errors.preferredSkills = preferredError;

  if (values.appliedDate && values.appliedDate > toIsoDate(today)) {
    errors.appliedDate = 'Applied date cannot be in the future.';
  }

  if (values.notes.length > 5000) errors.notes = 'Notes must be 5000 characters or fewer.';
  if (values.nextAction.trim().length > 255) errors.nextAction = 'Keep the next action under 255 characters.';

  return errors;
}

const blankToNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

export function toJobPayload(values: ApplicationFormValues): JobPayload {
  return {
    company_name: values.companyName.trim(),
    job_title: values.jobTitle.trim(),
    location: blankToNull(values.location),
    job_url: blankToNull(values.jobUrl),
    salary: blankToNull(values.salary),
    job_type: values.jobType || null,
    work_mode: values.workMode || null,
    description: blankToNull(values.description),
    required_skills: parseSkills(values.requiredSkills),
    preferred_skills: parseSkills(values.preferredSkills),
  };
}

export function toCreatePayload(values: ApplicationFormValues): ApplicationCreatePayload {
  return {
    job: toJobPayload(values),
    status: values.status,
    applied_date: values.appliedDate || null,
    notes: blankToNull(values.notes),
    next_action: blankToNull(values.nextAction),
    next_action_date: values.nextActionDate || null,
  };
}

export function toUpdatePayload(values: ApplicationFormValues): ApplicationUpdatePayload {
  return {
    status: values.status,
    applied_date: values.appliedDate || null,
    notes: blankToNull(values.notes),
    next_action: blankToNull(values.nextAction),
    next_action_date: values.nextActionDate || null,
  };
}

export function toFormValues(application: Application): ApplicationFormValues {
  const { job } = application;
  return {
    companyName: job.company_name,
    jobTitle: job.job_title,
    location: job.location ?? '',
    jobUrl: job.job_url ?? '',
    salary: job.salary ?? '',
    jobType: job.job_type ?? '',
    workMode: job.work_mode ?? '',
    description: job.description ?? '',
    requiredSkills: job.required_skills.join(', '),
    preferredSkills: job.preferred_skills.join(', '),
    status: application.status,
    appliedDate: application.applied_date ?? '',
    nextAction: application.next_action ?? '',
    nextActionDate: application.next_action_date ?? '',
    notes: application.notes ?? '',
  };
}

import { describe, expect, it } from 'vitest';
import type { Application } from '../types/application';
import {
  EMPTY_FORM_VALUES,
  parseSkills,
  toCreatePayload,
  toFormValues,
  toUpdatePayload,
  validateApplicationForm,
} from './applicationForm';

const today = new Date(2026, 10, 30); // 30 Nov 2026, local time

describe('validateApplicationForm', () => {
  it('requires company and job title', () => {
    const errors = validateApplicationForm({ ...EMPTY_FORM_VALUES, companyName: '  ', jobTitle: '' }, today);
    expect(errors.companyName).toBe('Enter the company name.');
    expect(errors.jobTitle).toBe('Enter the job title.');
  });

  it('only accepts http and https job URLs', () => {
    const errors = validateApplicationForm({ ...EMPTY_FORM_VALUES, companyName: 'A', jobTitle: 'B', jobUrl: 'ftp://x' }, today);
    expect(errors.jobUrl).toBe('Job URL must start with http:// or https://.');
  });

  it('rejects an applied date in the future but allows today', () => {
    const base = { ...EMPTY_FORM_VALUES, companyName: 'A', jobTitle: 'B' };
    expect(validateApplicationForm({ ...base, appliedDate: '2026-12-01' }, today).appliedDate).toBeDefined();
    expect(validateApplicationForm({ ...base, appliedDate: '2026-11-30' }, today).appliedDate).toBeUndefined();
  });

  it('allows a valid form with no errors', () => {
    const errors = validateApplicationForm(
      { ...EMPTY_FORM_VALUES, companyName: 'Stripe', jobTitle: 'Backend Engineer', jobUrl: 'https://stripe.com/jobs' },
      today,
    );
    expect(errors).toEqual({});
  });
});

describe('parseSkills', () => {
  it('splits on commas and drops empty entries', () => {
    expect(parseSkills('Python, FastAPI , , SQL,')).toEqual(['Python', 'FastAPI', 'SQL']);
  });
});

describe('payload builders', () => {
  const values = {
    ...EMPTY_FORM_VALUES,
    companyName: '  Stripe ',
    jobTitle: 'Backend Engineer',
    location: '',
    requiredSkills: 'Go, Kafka',
    appliedDate: '',
    notes: '  Referred by a friend  ',
  };

  it('turns blank optional fields into null and trims text', () => {
    const payload = toCreatePayload(values);
    expect(payload.job.company_name).toBe('Stripe');
    expect(payload.job.location).toBeNull();
    expect(payload.job.required_skills).toEqual(['Go', 'Kafka']);
    expect(payload.applied_date).toBeNull();
    expect(payload.notes).toBe('Referred by a friend');
  });

  it('builds a partial update that always carries a status', () => {
    const update = toUpdatePayload({ ...values, status: 'INTERVIEW' });
    expect(update.status).toBe('INTERVIEW');
    expect(update.next_action).toBeNull();
  });

  it('round-trips an existing application into form values', () => {
    const application = {
      id: 1,
      job_id: 2,
      status: 'OFFER',
      applied_date: '2026-11-20',
      notes: null,
      next_action: 'Sign offer',
      next_action_date: '2026-12-02',
      created_at: '',
      updated_at: '',
      job: {
        id: 2,
        company_name: 'Figma',
        job_title: 'Systems Engineer',
        location: 'New York',
        job_url: null,
        salary: null,
        job_type: 'FULL_TIME',
        work_mode: 'HYBRID',
        description: null,
        required_skills: ['C++'],
        preferred_skills: [],
        created_at: '',
        updated_at: '',
      },
    } as Application;

    const form = toFormValues(application);
    expect(form.companyName).toBe('Figma');
    expect(form.requiredSkills).toBe('C++');
    expect(form.nextAction).toBe('Sign offer');
    expect(form.notes).toBe('');
  });
});

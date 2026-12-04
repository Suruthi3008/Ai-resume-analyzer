import { FormEvent, useState } from 'react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Textarea } from '../ui/Textarea';
import { JOB_TYPE_LABELS, STATUS_LABELS, WORK_MODE_LABELS } from '../../constants/statuses';
import type { ApplicationStatus, JobType, WorkMode } from '../../types/application';
import {
  ApplicationFormErrors,
  ApplicationFormValues,
  validateApplicationForm,
} from '../../utils/applicationForm';

interface ApplicationFormProps {
  initialValues: ApplicationFormValues;
  submitLabel: string;
  onSubmit: (values: ApplicationFormValues) => Promise<void>;
  onCancel?: () => void;
}

const STATUS_OPTIONS = Object.keys(STATUS_LABELS) as ApplicationStatus[];

export function ApplicationForm({ initialValues, submitLabel, onSubmit, onCancel }: ApplicationFormProps) {
  const [values, setValues] = useState<ApplicationFormValues>(initialValues);
  const [errors, setErrors] = useState<ApplicationFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const set = <K extends keyof ApplicationFormValues>(key: K, value: ApplicationFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    const validation = validateApplicationForm(values);
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      document.getElementById(Object.keys(validation)[0])?.focus();
      return;
    }
    setIsSubmitting(true);
    try {
      await onSubmit(values);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8">
      {submitError && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {submitError}
        </p>
      )}

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold text-ink">Job details</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Input id="companyName" label="Company" value={values.companyName} onChange={(e) => set('companyName', e.target.value)} error={errors.companyName} />
          <Input id="jobTitle" label="Job title" value={values.jobTitle} onChange={(e) => set('jobTitle', e.target.value)} error={errors.jobTitle} />
          <Input id="location" label="Location" placeholder="e.g. San Francisco, CA" value={values.location} onChange={(e) => set('location', e.target.value)} error={errors.location} />
          <Input id="jobUrl" label="Job URL" placeholder="https://" value={values.jobUrl} onChange={(e) => set('jobUrl', e.target.value)} error={errors.jobUrl} />
          <Input id="salary" label="Salary" placeholder="e.g. $165k - $198k" value={values.salary} onChange={(e) => set('salary', e.target.value)} error={errors.salary} />
          <Select id="jobType" label="Job type" value={values.jobType} onChange={(e) => set('jobType', e.target.value as JobType | '')}>
            <option value="">Not specified</option>
            {(Object.keys(JOB_TYPE_LABELS) as JobType[]).map((value) => (
              <option key={value} value={value}>{JOB_TYPE_LABELS[value]}</option>
            ))}
          </Select>
          <Select id="workMode" label="Work mode" value={values.workMode} onChange={(e) => set('workMode', e.target.value as WorkMode | '')}>
            <option value="">Not specified</option>
            {(Object.keys(WORK_MODE_LABELS) as WorkMode[]).map((value) => (
              <option key={value} value={value}>{WORK_MODE_LABELS[value]}</option>
            ))}
          </Select>
        </div>
        <Textarea id="description" label="Job description" value={values.description} onChange={(e) => set('description', e.target.value)} error={errors.description} />
        <div className="grid gap-4 md:grid-cols-2">
          <Input
            id="requiredSkills"
            label="Required skills"
            placeholder="Python, FastAPI, PostgreSQL"
            value={values.requiredSkills}
            onChange={(e) => set('requiredSkills', e.target.value)}
            error={errors.requiredSkills}
          />
          <Input
            id="preferredSkills"
            label="Preferred skills"
            placeholder="AWS, Docker"
            value={values.preferredSkills}
            onChange={(e) => set('preferredSkills', e.target.value)}
            error={errors.preferredSkills}
          />
        </div>
        <p className="text-xs text-ink-muted">Separate skills with commas.</p>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold text-ink">Application tracking</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Select id="status" label="Status" value={values.status} onChange={(e) => set('status', e.target.value as ApplicationStatus)}>
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>{STATUS_LABELS[status]}</option>
            ))}
          </Select>
          <Input id="appliedDate" label="Applied date" type="date" value={values.appliedDate} onChange={(e) => set('appliedDate', e.target.value)} error={errors.appliedDate} />
          <Input id="nextAction" label="Next action" placeholder="e.g. Send thank-you email" value={values.nextAction} onChange={(e) => set('nextAction', e.target.value)} error={errors.nextAction} />
          <Input id="nextActionDate" label="Next action date" type="date" value={values.nextActionDate} onChange={(e) => set('nextActionDate', e.target.value)} error={errors.nextActionDate} />
        </div>
        <Textarea id="notes" label="Notes" value={values.notes} onChange={(e) => set('notes', e.target.value)} error={errors.notes} />
      </fieldset>

      <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="dark" isLoading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

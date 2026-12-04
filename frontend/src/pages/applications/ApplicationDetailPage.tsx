import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { applicationsApi, jobsApi } from '../../api/applications';
import { getErrorMessage } from '../../api/client';
import { ApplicationForm } from '../../components/applications/ApplicationForm';
import { CompanyAvatar } from '../../components/applications/CompanyAvatar';
import { SkillChips } from '../../components/applications/SkillChips';
import { StatusBadge } from '../../components/applications/StatusBadge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { EmptyState, LoadingState } from '../../components/ui/StateMessages';
import { JOB_TYPE_LABELS, STATUS_LABELS, WORK_MODE_LABELS } from '../../constants/statuses';
import type { Application, ApplicationStatus } from '../../types/application';
import { toFormValues, toJobPayload, toUpdatePayload } from '../../utils/applicationForm';
import { formatDate, formatDueLabel, daysBetween } from '../../utils/format';

export function ApplicationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const applicationId = Number(id);

  const [application, setApplication] = useState<Application | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!Number.isInteger(applicationId)) {
      setLoadError('Application not found.');
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);
    applicationsApi
      .get(applicationId)
      .then((data) => {
        if (!cancelled) setApplication(data);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getErrorMessage(err, 'Could not load this application.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applicationId]);

  if (isLoading) return <LoadingState message="Loading application..." />;

  if (loadError || !application) {
    return (
      <EmptyState
        title="Application not found"
        description={loadError ?? 'This application may have been deleted.'}
        action={
          <Link to="/applications" className="text-sm font-semibold text-brand-600 hover:underline">
            Back to applications
          </Link>
        }
      />
    );
  }

  const { job } = application;

  const handleStatusChange = async (status: ApplicationStatus) => {
    setActionError(null);
    try {
      setApplication(await applicationsApi.update(application.id, { status }));
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not update the status.'));
    }
  };

  const handleSave = async (values: Parameters<typeof toJobPayload>[0]) => {
    try {
      await jobsApi.update(application.job_id, toJobPayload(values));
      setApplication(await applicationsApi.update(application.id, toUpdatePayload(values)));
      setIsEditing(false);
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Could not save your changes. Please try again.'));
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await applicationsApi.remove(application.id);
      navigate('/applications', { replace: true });
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not delete this application.'));
      setConfirmOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  if (isEditing) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-ink">Edit application</h1>
          <p className="text-sm text-ink-muted">{job.job_title} at {job.company_name}</p>
        </header>
        <div className="rounded-card bg-white p-6 shadow-card sm:p-8">
          <ApplicationForm
            initialValues={toFormValues(application)}
            submitLabel="Save changes"
            onSubmit={handleSave}
            onCancel={() => setIsEditing(false)}
          />
        </div>
      </div>
    );
  }

  const nextActionDays = application.next_action_date ? daysBetween(application.next_action_date) : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link to="/applications" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to applications
      </Link>

      <header className="flex flex-col gap-4 rounded-card bg-white p-6 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <CompanyAvatar name={job.company_name} />
          <div>
            <h1 className="text-xl font-bold text-ink">{job.job_title}</h1>
            <p className="text-sm text-ink-muted">
              {job.company_name}
              {job.location ? ` · ${job.location}` : ''}
            </p>
            <div className="mt-2"><StatusBadge status={application.status} /></div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/ai-analyzer?jobId=${job.id}`}>
            <Button variant="secondary">Analyze match</Button>
          </Link>
          <Link to={`/interview-prep?jobId=${job.id}`}>
            <Button variant="secondary">Prepare for interview</Button>
          </Link>
          <Button variant="secondary" onClick={() => setIsEditing(true)}>
            <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
          </Button>
          <Button variant="secondary" onClick={() => setConfirmOpen(true)} className="text-red-600">
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
          </Button>
        </div>
      </header>

      {actionError && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section aria-labelledby="overview-heading" className="rounded-card bg-white p-6 shadow-card">
            <h2 id="overview-heading" className="text-sm font-semibold text-ink">Job overview</h2>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
              <div><dt className="text-xs text-ink-muted">Job type</dt><dd className="font-medium text-ink">{job.job_type ? JOB_TYPE_LABELS[job.job_type] : '—'}</dd></div>
              <div><dt className="text-xs text-ink-muted">Work mode</dt><dd className="font-medium text-ink">{job.work_mode ? WORK_MODE_LABELS[job.work_mode] : '—'}</dd></div>
              <div><dt className="text-xs text-ink-muted">Salary</dt><dd className="font-medium text-ink">{job.salary || '—'}</dd></div>
            </dl>
            {job.job_url && (
              <a href={job.job_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
                View job posting <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </section>

          <section aria-labelledby="skills-heading" className="rounded-card bg-white p-6 shadow-card">
            <h2 id="skills-heading" className="text-sm font-semibold text-ink">Skills</h2>
            <div className="mt-4 space-y-4">
              <div>
                <p className="mb-2 text-xs text-ink-muted">Required</p>
                {job.required_skills.length ? <SkillChips skills={job.required_skills} /> : <p className="text-sm text-ink-muted">None listed</p>}
              </div>
              <div>
                <p className="mb-2 text-xs text-ink-muted">Preferred</p>
                {job.preferred_skills.length ? <SkillChips skills={job.preferred_skills} tone="muted" /> : <p className="text-sm text-ink-muted">None listed</p>}
              </div>
            </div>
          </section>

          {job.description && (
            <section aria-labelledby="description-heading" className="rounded-card bg-white p-6 shadow-card">
              <h2 id="description-heading" className="text-sm font-semibold text-ink">Job description</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink">{job.description}</p>
            </section>
          )}

          {application.notes && (
            <section aria-labelledby="notes-heading" className="rounded-card bg-white p-6 shadow-card">
              <h2 id="notes-heading" className="text-sm font-semibold text-ink">Notes</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink">{application.notes}</p>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section aria-labelledby="tracking-heading" className="space-y-4 rounded-card bg-white p-6 shadow-card">
            <h2 id="tracking-heading" className="text-sm font-semibold text-ink">Tracking</h2>
            <Select
              label="Status"
              value={application.status}
              onChange={(e) => handleStatusChange(e.target.value as ApplicationStatus)}
            >
              {(Object.keys(STATUS_LABELS) as ApplicationStatus[]).map((status) => (
                <option key={status} value={status}>{STATUS_LABELS[status]}</option>
              ))}
            </Select>
            <dl className="space-y-3 text-sm">
              <div><dt className="text-xs text-ink-muted">Applied</dt><dd className="font-medium text-ink">{formatDate(application.applied_date)}</dd></div>
              <div>
                <dt className="text-xs text-ink-muted">Next action</dt>
                <dd className="font-medium text-ink">{application.next_action || '—'}</dd>
                {application.next_action_date && (
                  <dd className={`text-xs ${nextActionDays !== null && nextActionDays < 0 ? 'text-red-600' : 'text-brand-600'}`}>
                    {formatDate(application.next_action_date)} · {nextActionDays !== null ? formatDueLabel(nextActionDays) : ''}
                  </dd>
                )}
              </div>
            </dl>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete this application?"
        message="This removes the application from your pipeline. The job details are deleted too, so this cannot be undone."
        confirmLabel="Delete application"
        isWorking={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

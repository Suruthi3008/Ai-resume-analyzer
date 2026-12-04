import { useNavigate } from 'react-router-dom';
import { applicationsApi } from '../../api/applications';
import { getErrorMessage } from '../../api/client';
import { ApplicationForm } from '../../components/applications/ApplicationForm';
import { ApplicationFormValues, EMPTY_FORM_VALUES, toCreatePayload } from '../../utils/applicationForm';
import { toIsoDate } from '../../utils/format';

export function AddApplicationPage() {
  const navigate = useNavigate();

  const initialValues: ApplicationFormValues = {
    ...EMPTY_FORM_VALUES,
    status: 'APPLIED',
    appliedDate: toIsoDate(new Date()),
  };

  const handleSubmit = async (values: ApplicationFormValues) => {
    try {
      const created = await applicationsApi.create(toCreatePayload(values));
      navigate(`/applications/${created.id}`);
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Could not save this application. Please try again.'));
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-ink">Add application</h1>
        <p className="text-sm text-ink-muted">Save the job details and where you are in the process.</p>
      </header>
      <div className="rounded-card bg-white p-6 shadow-card sm:p-8">
        <ApplicationForm
          initialValues={initialValues}
          submitLabel="Save application"
          onSubmit={handleSubmit}
          onCancel={() => navigate('/applications')}
        />
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { aiApi } from '../../api/ai';
import { getErrorMessage } from '../../api/client';
import { jobsApi } from '../../api/applications';
import { AIStatusNote } from '../../components/ai/AIStatusNote';
import { MockInterviewPanel } from '../../components/ai/MockInterviewPanel';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateMessages';
import type { PrepResult } from '../../types/ai';
import type { Job } from '../../types/application';

export function InterviewPrepPage() {
  const [searchParams] = useSearchParams();
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [jobId, setJobId] = useState(searchParams.get('jobId') ?? '');
  const [prep, setPrep] = useState<PrepResult | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [mode, setMode] = useState<'prep' | 'mock'>('prep');

  useEffect(() => {
    jobsApi
      .list()
      .then((list) => {
        setJobs(list);
        if (!searchParams.get('jobId') && list.length) setJobId(String(list[0].id));
      })
      .catch((err) => setLoadError(getErrorMessage(err, 'Could not load your jobs.')));
    // Load once. Query parameters only set the initial selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generate = async () => {
    setActionError(null);
    setIsGenerating(true);
    try {
      setPrep(await aiApi.interviewQuestions(Number(jobId), 8));
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not generate questions.'));
    } finally {
      setIsGenerating(false);
    }
  };

  if (loadError) return <ErrorState message={loadError} />;
  if (!jobs) return <LoadingState message="Loading your jobs..." />;
  if (jobs.length === 0) {
    return <EmptyState title="Add a job first" description="Interview prep is built from a job's required skills and details." />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-ink">Interview prep</h1>
        <p className="text-sm text-ink-muted">Practise questions for a specific role, then try a timed mock interview.</p>
      </header>

      <div role="tablist" aria-label="Interview prep mode" className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        {(['prep', 'mock'] as const).map((item) => (
          <button
            key={item}
            role="tab"
            type="button"
            aria-selected={mode === item}
            onClick={() => setMode(item)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium ${mode === item ? 'bg-slate-100 text-ink' : 'text-ink-muted'}`}
          >
            {item === 'prep' ? 'Question bank' : 'Mock interview'}
          </button>
        ))}
      </div>

      <section className="space-y-4 rounded-card bg-white p-6 shadow-card">
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <Select label="Job" value={jobId} onChange={(e) => setJobId(e.target.value)}>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>{job.job_title} · {job.company_name}</option>
            ))}
          </Select>
          {mode === 'prep' && (
            <Button onClick={generate} disabled={!jobId} isLoading={isGenerating}>
              {prep ? 'Regenerate questions' : 'Generate questions'}
            </Button>
          )}
        </div>
        {actionError && <p role="alert" className="text-sm text-red-600">{actionError}</p>}

        {mode === 'mock' && jobId && <MockInterviewPanel key={jobId} jobId={Number(jobId)} />}
      </section>

      {mode === 'prep' && prep && (
        <section aria-label="Generated questions" className="space-y-4">
          <AIStatusNote status={prep.ai_status} />
          <ol className="space-y-4">
            {prep.questions.map((question, index) => (
              <li key={question.id} className="space-y-3 rounded-card bg-white p-6 shadow-card">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700">{question.category}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-ink-muted">{question.difficulty}</span>
                  <span className="text-ink-muted">Question {index + 1}</span>
                </div>
                <p className="text-base font-semibold text-ink">{question.question}</p>
                <div>
                  <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">Key points</h3>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
                    {question.key_points.map((point) => <li key={point}>{point}</li>)}
                  </ul>
                </div>
                {question.suggested_answer ? (
                  <details className="rounded-xl bg-slate-50 p-4 text-sm text-ink">
                    <summary className="cursor-pointer font-medium">Suggested answer</summary>
                    <p className="mt-2 leading-relaxed">{question.suggested_answer}</p>
                    <p className="mt-2 text-xs text-ink-muted">Adapt this to your own experience. Do not memorise it word for word.</p>
                  </details>
                ) : (
                  <p className="text-xs text-ink-muted">Suggested answers need an AI provider. Use the key points to structure your own answer.</p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { aiApi } from '../../api/ai';
import { getErrorMessage } from '../../api/client';
import { jobsApi } from '../../api/applications';
import { resumesApi } from '../../api/resumes';
import { SkillChips } from '../../components/applications/SkillChips';
import { AIStatusNote } from '../../components/ai/AIStatusNote';
import { BreakdownBars } from '../../components/ai/BreakdownBars';
import { BulletReviewCard, ReviewState } from '../../components/ai/BulletReviewCard';
import { ScoreRing } from '../../components/ai/ScoreRing';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateMessages';
import type { Job } from '../../types/application';
import type { BulletSuggestion, JobAnalysis, MatchResult } from '../../types/ai';
import type { Resume } from '../../types/resume';
import { scoreTone, TONE_TEXT } from '../../utils/score';

export function AIAnalyzerPage() {
  const [searchParams] = useSearchParams();
  const [resumes, setResumes] = useState<Resume[] | null>(null);
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resumeId, setResumeId] = useState(searchParams.get('resumeId') ?? '');
  const [jobId, setJobId] = useState(searchParams.get('jobId') ?? '');

  const [match, setMatch] = useState<MatchResult | null>(null);
  const [jobAnalysis, setJobAnalysis] = useState<JobAnalysis | null>(null);
  const [busy, setBusy] = useState<'match' | 'job' | 'improve' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [bulletsText, setBulletsText] = useState('');
  const [suggestions, setSuggestions] = useState<BulletSuggestion[]>([]);
  const [reviews, setReviews] = useState<Record<number, ReviewState>>({});
  const [improveStatus, setImproveStatus] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([resumesApi.list(), jobsApi.list()])
      .then(([resumeList, jobList]) => {
        setResumes(resumeList);
        setJobs(jobList);
        if (!searchParams.get('resumeId') && resumeList.length) setResumeId(String(resumeList[0].id));
      })
      .catch((err) => setLoadError(getErrorMessage(err, 'Could not load your resumes and jobs.')));
    // Load once. The query parameters only set the initial selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canAnalyze = Boolean(resumeId && jobId);

  const runMatch = async () => {
    setActionError(null);
    setBusy('match');
    try {
      setMatch(await aiApi.matchResume(Number(resumeId), Number(jobId)));
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not analyze this match.'));
    } finally {
      setBusy(null);
    }
  };

  const runJobAnalysis = async () => {
    setActionError(null);
    setBusy('job');
    try {
      setJobAnalysis(await aiApi.analyzeJob(Number(jobId)));
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not analyze this job.'));
    } finally {
      setBusy(null);
    }
  };

  const runImprove = async () => {
    const bullets = bulletsText.split('\n').map((line) => line.trim()).filter(Boolean);
    if (!resumeId) return setActionError('Choose a resume first.');
    if (bullets.length === 0) return setActionError('Paste at least one bullet point, one per line.');
    if (bullets.length > 10) return setActionError('Review up to 10 bullets at a time.');
    setActionError(null);
    setBusy('improve');
    try {
      const result = await aiApi.improveResume(Number(resumeId), bullets);
      setSuggestions(result.suggestions);
      setImproveStatus(result.ai_status);
      setReviews(
        Object.fromEntries(
          result.suggestions.map((item, index) => [index, { decision: 'pending', text: item.suggestion ?? item.original }]),
        ),
      );
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not improve these bullets.'));
    } finally {
      setBusy(null);
    }
  };

  const acceptedText = suggestions
    .map((_, index) => reviews[index])
    .filter((review) => review?.decision === 'accepted')
    .map((review) => review.text);

  const copyAccepted = async () => {
    if (!navigator.clipboard) return setActionError('Copying is not available in this browser.');
    await navigator.clipboard.writeText(acceptedText.join('\n'));
  };

  if (loadError) return <ErrorState message={loadError} />;
  if (!resumes || !jobs) return <LoadingState message="Loading your resumes and jobs..." />;
  if (resumes.length === 0 || jobs.length === 0) {
    return (
      <EmptyState
        title={resumes.length === 0 ? 'Upload a resume first' : 'Add a job first'}
        description="Matching needs one resume and one job. Add them, then come back here."
      />
    );
  }

  const tone = match ? scoreTone(match.match_score) : null;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-ink">AI Analyzer</h1>
        <p className="text-sm text-ink-muted">See how well your resume fits a job, what is missing, and how to word your experience.</p>
      </header>

      <section aria-labelledby="match-heading" className="space-y-5 rounded-card bg-white p-6 shadow-card">
        <h2 id="match-heading" className="text-base font-semibold text-ink">Resume match</h2>
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <Select label="Resume" value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
            {resumes.map((resume) => (
              <option key={resume.id} value={resume.id}>{resume.file_name} (v{resume.version})</option>
            ))}
          </Select>
          <Select label="Job" value={jobId} onChange={(e) => setJobId(e.target.value)}>
            <option value="">Choose a job</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>{job.job_title} · {job.company_name}</option>
            ))}
          </Select>
          <Button onClick={runMatch} disabled={!canAnalyze} isLoading={busy === 'match'}>Analyze match</Button>
        </div>

        {actionError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</p>}

        {match && tone && (
          <div className="grid gap-8 pt-4 lg:grid-cols-[auto_1fr]">
            <div className="flex flex-col items-center gap-3">
              <ScoreRing score={match.match_score} />
              <p className={`text-sm font-semibold ${TONE_TEXT[tone]}`}>
                {tone === 'strong' ? 'Strong match' : tone === 'fair' ? 'Fair match' : 'Needs work'}
              </p>
              <AIStatusNote status={match.ai_status} />
            </div>

            <div className="space-y-6">
              {match.ai_summary && <p className="text-sm leading-relaxed text-ink">{match.ai_summary}</p>}
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-muted">How the score is built</h3>
                <BreakdownBars breakdown={match.breakdown} />
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-emerald-700">Matched skills</h3>
                  {match.matched_skills.length ? <SkillChips skills={match.matched_skills} /> : <p className="text-sm text-ink-muted">None yet</p>}
                </div>
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-red-700">Missing required skills</h3>
                  {match.missing_skills.length ? <SkillChips skills={match.missing_skills} tone="muted" /> : <p className="text-sm text-ink-muted">Nothing missing</p>}
                </div>
              </div>
              <div className="grid gap-2 text-sm text-ink-muted">
                <p>{match.experience_match}</p>
                <p>{match.project_match}</p>
              </div>
              {match.recommendations.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Recommendations</h3>
                  <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink">
                    {match.recommendations.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </div>
              )}
              {match.notes.length > 0 && <p className="text-xs text-ink-muted">{match.notes.join(' ')}</p>}
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="job-heading" className="space-y-4 rounded-card bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="job-heading" className="text-base font-semibold text-ink">Job analysis</h2>
            <p className="text-sm text-ink-muted">Skills mentioned in the job description that you have not listed yet.</p>
          </div>
          <Button variant="secondary" onClick={runJobAnalysis} disabled={!jobId} isLoading={busy === 'job'}>Analyze job</Button>
        </div>
        {jobAnalysis && (
          <div className="space-y-3">
            <AIStatusNote status={jobAnalysis.ai_status} />
            {jobAnalysis.summary && <p className="text-sm text-ink">{jobAnalysis.summary}</p>}
            {jobAnalysis.detected_skills.length ? (
              <SkillChips skills={jobAnalysis.detected_skills} />
            ) : (
              <p className="text-sm text-ink-muted">No extra skills detected beyond the ones you listed.</p>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="bullets-heading" className="space-y-5 rounded-card bg-white p-6 shadow-card">
        <div>
          <h2 id="bullets-heading" className="text-base font-semibold text-ink">Improve resume bullets</h2>
          <p className="text-sm text-ink-muted">
            Paste bullets one per line. Suggestions only use facts from your resume. Nothing is added without your approval.
          </p>
        </div>
        <Textarea
          label="Your bullets"
          value={bulletsText}
          onChange={(e) => setBulletsText(e.target.value)}
          rows={5}
          placeholder={'Worked on backend APIs.\nHelped with deployments.'}
        />
        <Button onClick={runImprove} isLoading={busy === 'improve'}>Suggest rewrites</Button>

        {suggestions.length > 0 && (
          <div className="space-y-4 pt-2">
            {improveStatus && <AIStatusNote status={improveStatus as 'ai' | 'fallback'} />}
            {suggestions.map((suggestion, index) => (
              <BulletReviewCard
                key={`${index}-${suggestion.original}`}
                suggestion={suggestion}
                state={reviews[index] ?? { decision: 'pending', text: suggestion.suggestion ?? suggestion.original }}
                onChange={(next) => setReviews((current) => ({ ...current, [index]: next }))}
              />
            ))}
            {acceptedText.length > 0 && (
              <div className="rounded-xl bg-emerald-50 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-emerald-800">Accepted bullets ({acceptedText.length})</h3>
                  <Button variant="secondary" className="h-9 px-3 text-xs" onClick={copyAccepted}>Copy</Button>
                </div>
                <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
                  {acceptedText.map((text) => <li key={text}>{text}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

import { FormEvent, useState } from 'react';
import { aiApi } from '../../api/ai';
import { getErrorMessage } from '../../api/client';
import type { AnswerResult, MockStart, PromptQuestion } from '../../types/ai';
import { Button } from '../ui/Button';
import { Textarea } from '../ui/Textarea';

export function MockInterviewPanel({ jobId }: { jobId: number }) {
  const [session, setSession] = useState<MockStart | null>(null);
  const [current, setCurrent] = useState<PromptQuestion | null>(null);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setError(null);
    setIsStarting(true);
    try {
      const data = await aiApi.startMock(jobId, 5);
      setSession(data);
      setCurrent(data.question);
      setResult(null);
      setAnswer('');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not start the mock interview.'));
    } finally {
      setIsStarting(false);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session || !current) return;
    if (!answer.trim()) {
      setError('Write an answer before submitting.');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      setResult(await aiApi.answerMock(session.interview_id, current.id, answer.trim()));
    } catch (err) {
      setError(getErrorMessage(err, 'Could not submit your answer.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const next = () => {
    if (!result?.next_question) return;
    setCurrent(result.next_question);
    setAnswer('');
    setResult(null);
  };

  if (!session) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-ink-muted">
          Practise with five timed questions. You get feedback after each answer.
        </p>
        <Button onClick={start} isLoading={isStarting}>Start mock interview</Button>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  if (result?.completed) {
    return (
      <div className="space-y-4 rounded-xl bg-emerald-50 p-5">
        <h3 className="text-base font-semibold text-ink">Practice complete</h3>
        <p className="text-sm text-ink">
          Average practice score: <strong>{result.average_score ?? 0} / 10</strong>
        </p>
        <p className="text-xs text-ink-muted">{result.disclaimer}</p>
        <Button variant="secondary" onClick={start} isLoading={isStarting}>Start another round</Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span>
          Question {current ? current.position + 1 : ''} of {session.total_questions}
        </span>
        <span>{current?.category} · {current?.difficulty}</span>
      </div>
      <p className="text-base font-semibold text-ink">{current?.question}</p>

      {!result ? (
        <form onSubmit={submit} className="space-y-3">
          <Textarea
            label="Your answer"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            hint="Use a concrete example from your own experience where you can."
            rows={6}
          />
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <Button type="submit" variant="dark" isLoading={isSubmitting}>Submit answer</Button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-ink-muted">Practice score</p>
            <p className="text-3xl font-bold text-ink">{result.evaluation.score}<span className="text-base text-ink-muted"> / 10</span></p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <h4 className="text-xs font-semibold text-emerald-700">Strengths</h4>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink">
                  {result.evaluation.strengths.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-red-700">To improve</h4>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink">
                  {result.evaluation.weaknesses.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            </div>
            <p className="mt-4 text-sm text-ink"><strong>Next time:</strong> {result.evaluation.improvement}</p>
            <p className="mt-3 text-xs text-ink-muted">{result.disclaimer}</p>
          </div>
          {result.next_question && <Button onClick={next}>Next question</Button>}
        </div>
      )}
    </div>
  );
}

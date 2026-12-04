import { useState } from 'react';
import { Button } from '../ui/Button';
import type { BulletSuggestion } from '../../types/ai';

export type Decision = 'pending' | 'accepted' | 'rejected';

export interface ReviewState {
  decision: Decision;
  text: string; // the text that will be kept if accepted
}

interface BulletReviewCardProps {
  suggestion: BulletSuggestion;
  state: ReviewState;
  onChange: (next: ReviewState) => void;
}

const SOURCE_LABEL: Record<string, string> = {
  ai: 'AI rewrite',
  rule_based: 'Rule-based rewrite',
  unchanged: 'Already strong',
  rejected: 'No safe rewrite',
};

export function BulletReviewCard({ suggestion, state, onChange }: BulletReviewCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const canRewrite = suggestion.suggestion !== null;

  return (
    <article className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{SOURCE_LABEL[suggestion.source]}</span>
        {state.decision !== 'pending' && (
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${state.decision === 'accepted' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-ink-muted'}`}>
            {state.decision === 'accepted' ? 'Accepted' : 'Rejected'}
          </span>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <p className="mb-1 text-xs text-ink-muted">Original</p>
          <p className="rounded-lg bg-slate-50 p-3 text-sm text-ink">{suggestion.original}</p>
        </div>
        <div>
          <p className="mb-1 text-xs text-ink-muted">Suggested</p>
          {isEditing ? (
            <textarea
              aria-label="Edit suggested bullet"
              value={state.text}
              onChange={(e) => onChange({ ...state, text: e.target.value })}
              rows={3}
              className="w-full rounded-lg border border-brand-500 bg-white p-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          ) : (
            <p className="rounded-lg bg-brand-50 p-3 text-sm text-ink">{canRewrite ? state.text : 'No rewrite was produced.'}</p>
          )}
        </div>
      </div>

      {suggestion.warnings.length > 0 && (
        <ul className="space-y-1 text-xs text-amber-700">
          {suggestion.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {canRewrite && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="dark"
            className="h-9 px-3 text-xs"
            onClick={() => onChange({ decision: 'accepted', text: state.text })}
          >
            Accept
          </Button>
          <Button
            variant="secondary"
            className="h-9 px-3 text-xs"
            onClick={() => {
              setIsEditing((value) => !value);
              onChange({ ...state, text: state.text || (suggestion.suggestion ?? '') });
            }}
          >
            {isEditing ? 'Done editing' : 'Edit'}
          </Button>
          <Button
            variant="ghost"
            className="h-9 px-3 text-xs"
            onClick={() => onChange({ decision: 'rejected', text: suggestion.original })}
          >
            Reject
          </Button>
        </div>
      )}
    </article>
  );
}

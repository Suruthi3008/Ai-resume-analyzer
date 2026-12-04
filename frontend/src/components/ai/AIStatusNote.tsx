import { Sparkles } from 'lucide-react';
import type { AIStatus } from '../../types/ai';

/** Tells the user whether the text came from AI or from the built-in rules. */
export function AIStatusNote({ status }: { status: AIStatus }) {
  if (status === 'ai') {
    return (
      <p className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
        <Sparkles className="h-3 w-3" aria-hidden="true" /> AI-assisted
      </p>
    );
  }
  return (
    <p className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-ink-muted">
      Rule-based result (AI is not available)
    </p>
  );
}

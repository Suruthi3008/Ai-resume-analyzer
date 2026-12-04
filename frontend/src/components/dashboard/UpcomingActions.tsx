import { Link } from 'react-router-dom';
import { Calendar } from 'lucide-react';
import { formatDueLabel, formatDate } from '../../utils/format';
import type { UpcomingAction } from '../../types/dashboard';

export function UpcomingActions({ actions }: { actions: UpcomingAction[] }) {
  return (
    <section aria-labelledby="upcoming-heading" className="rounded-card bg-white p-5 shadow-card">
      <h2 id="upcoming-heading" className="flex items-center gap-2 text-sm font-semibold text-ink">
        <Calendar className="h-4 w-4 text-brand-600" aria-hidden="true" />
        Upcoming actions
      </h2>
      {actions.length === 0 ? (
        <p className="mt-6 pb-4 text-center text-sm text-ink-muted">No actions due in the next two weeks.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {actions.map((action) => (
            <li key={`${action.application_id}-${action.next_action_date}`}>
              <Link
                to={`/applications/${action.application_id}`}
                className="block rounded-xl border border-slate-100 p-3 hover:border-brand-100 hover:bg-brand-50/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <p className="text-sm font-semibold text-ink">{action.company_name}</p>
                <p className="text-xs text-ink-muted">{action.job_title}</p>
                <p className="mt-2 text-xs text-ink">{action.next_action || 'Follow up'}</p>
                <p className={`mt-1 text-xs font-medium ${action.days_until < 0 ? 'text-red-600' : 'text-brand-600'}`}>
                  {formatDueLabel(action.days_until)} · {formatDate(action.next_action_date)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

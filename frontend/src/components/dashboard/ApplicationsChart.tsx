import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDate } from '../../utils/format';
import type { TimelinePoint } from '../../types/dashboard';

export function ApplicationsChart({ timeline }: { timeline: TimelinePoint[] }) {
  const data = timeline.map((point) => ({
    week: formatDate(point.week_start, { month: 'short', day: 'numeric', year: undefined }),
    Applications: point.applications,
    Interviews: point.interviews,
  }));
  const hasData = timeline.some((point) => point.applications > 0 || point.interviews > 0);

  return (
    <section aria-labelledby="timeline-heading" className="rounded-card bg-white p-5 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="timeline-heading" className="text-sm font-semibold text-ink">
            Applications and interviews
          </h2>
          <p className="text-xs text-ink-muted">Weekly, last 8 weeks</p>
        </div>
      </div>
      {hasData ? (
        <div className="mt-4 h-64" data-testid="timeline-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
              <Tooltip />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="Applications" stroke="#4f46e5" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="Interviews" stroke="#f59e0b" strokeWidth={2} strokeDasharray="4 4" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="mt-6 pb-6 text-center text-sm text-ink-muted">Your weekly activity will appear here once you apply to a role.</p>
      )}
    </section>
  );
}

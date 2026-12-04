import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import { insightsApi } from '../../api/insights';
import { getErrorMessage } from '../../api/client';
import { SkillChips } from '../../components/applications/SkillChips';
import { AIStatusNote } from '../../components/ai/AIStatusNote';
import { InsightCard } from '../../components/insights/InsightCard';
import { StatCard } from '../../components/dashboard/StatCard';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateMessages';
import type { CareerInsights } from '../../types/insights';
import { TrendingUp } from 'lucide-react';

const AXIS = { fontSize: 11, fill: '#64748b' };

export function CareerInsightsPage() {
  const [data, setData] = useState<CareerInsights | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setIsLoading(true);
    setError(null);
    insightsApi
      .get()
      .then(setData)
      .catch((err) => setError(getErrorMessage(err, 'Could not load your career insights.')))
      .finally(() => setIsLoading(false));
  };

  useEffect(load, []);

  if (isLoading && !data) return <LoadingState message="Reading your application history..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  if (data.total_applications === 0) {
    return (
      <EmptyState
        title="Insights appear after your first applications"
        description="Add a few applications with their required skills. JobPilot will then show which skills keep appearing in the roles you target."
        action={<Link to="/applications/new"><Button variant="secondary">Add an application</Button></Link>}
      />
    );
  }

  const trendDelta = data.trend.last_4_weeks - data.trend.previous_4_weeks;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Career insights</h1>
          <p className="text-sm text-ink-muted">
            Based on {data.total_applications} applications across {data.total_jobs} jobs.
          </p>
        </div>
        <AIStatusNote status={data.ai_status} />
      </header>

      {!data.has_resume && (
        <div className="flex flex-col gap-3 rounded-card bg-amber-50 p-5 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <span>Upload a resume to see which in-demand skills are missing from it.</span>
          <Link to="/resume"><Button variant="secondary" className="h-9 px-3 text-xs">Upload resume</Button></Link>
        </div>
      )}

      {data.ai_summary && (
        <section aria-labelledby="summary-heading" className="rounded-card bg-gradient-to-br from-indigo-600 to-brand-700 p-6 text-white shadow-card">
          <h2 id="summary-heading" className="text-sm font-semibold text-indigo-100">Summary</h2>
          <p className="mt-2 leading-relaxed">{data.ai_summary}</p>
        </section>
      )}

      <section aria-label="Insights">
        <ul className="grid gap-4 md:grid-cols-2">
          {data.insights.map((insight) => (
            <InsightCard key={insight.text} insight={insight} />
          ))}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="skills-heading" className="rounded-card bg-white p-5 shadow-card lg:col-span-2">
          <h2 id="skills-heading" className="text-sm font-semibold text-ink">Skills in your target jobs</h2>
          <p className="text-xs text-ink-muted">
            Share of jobs asking for each skill. <span className="text-indigo-600">Indigo</span> is on your latest resume; <span className="text-amber-600">amber</span> is missing.
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.skill_frequency} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={AXIS} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="skill" width={120} tick={AXIS} tickLine={false} axisLine={false} />
                <Tooltip formatter={(value: number) => `${value}% of jobs`} />
                <Bar dataKey="percent" radius={[0, 6, 6, 0]}>
                  {data.skill_frequency.map((skill) => (
                    <Cell key={skill.skill} fill={skill.in_resume === false ? '#d97706' : '#4f46e5'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <div className="space-y-6">
          <section aria-labelledby="recommended-heading" className="rounded-card bg-white p-5 shadow-card">
            <h2 id="recommended-heading" className="text-sm font-semibold text-ink">Skills to build</h2>
            <p className="mb-3 text-xs text-ink-muted">Frequently requested and missing from your resume. Only add those you have real evidence for.</p>
            {data.recommended_skills.length ? (
              <SkillChips skills={data.recommended_skills} tone="muted" />
            ) : (
              <p className="text-sm text-ink-muted">No major gaps found right now.</p>
            )}
          </section>

          <section aria-labelledby="trend-heading" className="grid gap-4">
            <StatCard
              label="Applications, last 4 weeks"
              value={data.trend.last_4_weeks}
              hint={`${trendDelta > 0 ? '+' : ''}${trendDelta} vs the 4 weeks before (${data.trend.previous_4_weeks})`}
              icon={TrendingUp}
            />
          </section>
        </div>
      </div>

      {data.role_recommendations.length > 0 && (
        <section aria-labelledby="roles-heading" className="rounded-card bg-white p-5 shadow-card">
          <h2 id="roles-heading" className="text-sm font-semibold text-ink">Where you are focusing</h2>
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-[11px] uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="py-2 font-semibold">Role family</th>
                <th scope="col" className="py-2 font-semibold">Applications</th>
                <th scope="col" className="py-2 font-semibold">Average match</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.role_recommendations.map((row) => (
                <tr key={row.family}>
                  <td className="py-3 font-medium text-ink">{row.family}</td>
                  <td className="py-3 text-ink">{row.applications}</td>
                  <td className="py-3 text-ink-muted">{row.average_match === null ? 'Run a match to see this' : `${Math.round(row.average_match)}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

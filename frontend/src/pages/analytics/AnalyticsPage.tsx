import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { analyticsApi } from '../../api/analytics';
import { getErrorMessage } from '../../api/client';
import { FunnelCard } from '../../components/dashboard/FunnelCard';
import { StatCard } from '../../components/dashboard/StatCard';
import { ChartCard } from '../../components/analytics/ChartCard';
import { Select } from '../../components/ui/Select';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateMessages';
import { STATUS_LABELS } from '../../constants/statuses';
import type { AnalyticsData } from '../../types/analytics';
import { granularityForRange, periodLabel, RANGE_OPTIONS } from '../../utils/analytics';
import { formatPercent } from '../../utils/format';
import { Briefcase, CheckCircle2, Percent, Timer, XCircle } from 'lucide-react';
import type { ApplicationStatus } from '../../types/application';

const AXIS = { fontSize: 11, fill: '#64748b' };

export function AnalyticsPage() {
  const [range, setRange] = useState('90');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const days = range ? Number(range) : null;

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    analyticsApi
      .get(days, granularityForRange(days))
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load analytics.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [days, version]);

  if (error) return <ErrorState message={error} onRetry={() => setVersion((v) => v + 1)} />;
  if (isLoading && !data) return <LoadingState message="Crunching your application data..." />;
  if (!data) return null;

  const { kpis } = data;
  const empty = kpis.applications === 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Analytics</h1>
          <p className="text-sm text-ink-muted">How your applications are performing, calculated from your own data.</p>
        </div>
        <div className="w-full sm:w-56">
          <Select label="Date range" value={range} onChange={(e) => setRange(e.target.value)}>
            {RANGE_OPTIONS.map((option) => (
              <option key={option.label} value={option.value}>{option.label}</option>
            ))}
          </Select>
        </div>
      </header>

      {empty ? (
        <EmptyState title="No applications in this range" description="Widen the date range, or add applications to see your metrics." />
      ) : (
        <>
          <section aria-label="Key metrics" className="grid grid-cols-2 gap-4 xl:grid-cols-5">
            <StatCard label="Applications" value={kpis.applications} icon={Briefcase} />
            <StatCard label="Response rate" value={formatPercent(kpis.response_rate)} icon={Percent} />
            <StatCard label="Interview rate" value={formatPercent(kpis.interview_rate)} icon={CheckCircle2} />
            <StatCard label="Offer rate" value={formatPercent(kpis.offer_rate)} hint={`Rejection rate ${formatPercent(kpis.rejection_rate)}`} icon={XCircle} />
            <StatCard
              label="Avg. response"
              value={kpis.average_response_days === null ? '—' : `${kpis.average_response_days} days`}
              hint="From applied to first response"
              icon={Timer}
            />
          </section>

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <ChartCard id="over-time" title="Applications over time" subtitle={granularityForRange(days) === 'week' ? 'Per week' : 'Per month'}>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.over_time.map((p) => ({ period: periodLabel(p.period), Applications: p.count }))} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="period" tick={AXIS} tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
                      <Tooltip />
                      <Line type="monotone" dataKey="Applications" stroke="#4f46e5" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>
            </div>
            <FunnelCard stages={data.funnel} title="Conversion" subtitle="Share of applications reaching each stage" />
          </div>

          <section aria-label="Stage conversion" className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-card bg-white p-5 shadow-card">
              <p className="text-xs text-ink-muted">Interview conversion</p>
              <p className="text-2xl font-bold text-ink">{formatPercent(data.conversion.interview_from_response)}</p>
              <p className="text-xs text-ink-muted">of responses led to an interview</p>
            </div>
            <div className="rounded-card bg-white p-5 shadow-card">
              <p className="text-xs text-ink-muted">Offer conversion</p>
              <p className="text-2xl font-bold text-ink">{formatPercent(data.conversion.offer_from_interview)}</p>
              <p className="text-xs text-ink-muted">of interviews led to an offer</p>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <ChartCard id="by-status" title="Applications by status" subtitle="Current status of every saved application">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.by_status.map((s) => ({ name: STATUS_LABELS[s.status as ApplicationStatus], count: s.count }))} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={false} interval={0} angle={-20} textAnchor="end" height={60} />
                    <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard id="by-role" title="Applications by role" subtitle="Most common job titles you applied to">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.by_role} layout="vertical" margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
                    <YAxis type="category" dataKey="label" width={140} tick={AXIS} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#4f46e5" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard id="by-location" title="Applications by location" subtitle="City or region of each job">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.by_location} layout="vertical" margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
                    <YAxis type="category" dataKey="label" width={140} tick={AXIS} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0ea5e9" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}

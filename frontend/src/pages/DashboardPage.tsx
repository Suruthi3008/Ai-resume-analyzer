import { Layers, Hourglass, Video, Trophy, TrendingUp, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ApplicationsChart } from '../components/dashboard/ApplicationsChart';
import { FunnelCard } from '../components/dashboard/FunnelCard';
import { PipelineBar } from '../components/dashboard/PipelineBar';
import { StatCard } from '../components/dashboard/StatCard';
import { UpcomingActions } from '../components/dashboard/UpcomingActions';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateMessages';
import { useAuth } from '../context/AuthContext';
import { useDashboardSummary } from '../hooks/useDashboardSummary';
import { formatPercent } from '../utils/format';

function getGreeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, error, reload } = useDashboardSummary();
  const firstName = user?.name.split(' ')[0] ?? '';

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">
            {getGreeting(new Date())}, {firstName}
          </h1>
          <p className="text-sm text-ink-muted">
            {data ? `You have ${data.stats.total_active} active applications.` : 'Here is your job search at a glance.'}
          </p>
        </div>
        <Link to="/applications/new">
          <Button>
            <Plus className="h-4 w-4" aria-hidden="true" /> Add application
          </Button>
        </Link>
      </header>

      {isLoading && <LoadingState message="Loading your dashboard..." />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && data.pipeline.every((item) => item.count === 0) && (
        <EmptyState
          title="Start with your first application"
          description="Add a job you are interested in or applied to. Your stats, pipeline, and reminders will appear here."
          action={
            <Link to="/applications/new">
              <Button variant="secondary">Add your first application</Button>
            </Link>
          }
        />
      )}

      {data && (
        <>
          <section aria-label="Key metrics" className="grid grid-cols-2 gap-4 xl:grid-cols-5">
            <StatCard label="Total active" value={data.stats.total_active} hint="Excludes rejected and withdrawn" icon={Layers} />
            <StatCard label="In review" value={data.stats.in_review} hint="Applied or in assessment" icon={Hourglass} />
            <StatCard label="Interviews" value={data.stats.interviews} hint="Including HR rounds" icon={Video} />
            <StatCard label="Offers" value={data.stats.offers} icon={Trophy} />
            <StatCard
              label="Response rate"
              value={formatPercent(data.stats.response_rate)}
              hint="Of applications that left Saved"
              icon={TrendingUp}
            />
          </section>

          <PipelineBar pipeline={data.pipeline} />

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <ApplicationsChart timeline={data.timeline} />
            </div>
            <UpcomingActions actions={data.upcoming_actions} />
          </div>

          <FunnelCard stages={data.funnel} />
        </>
      )}
    </div>
  );
}

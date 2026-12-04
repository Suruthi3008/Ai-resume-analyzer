import { stageConversions } from '../../utils/analytics';

interface FunnelCardProps {
  stages: Array<{ stage: string; count: number }>;
  title?: string;
  subtitle?: string;
}

/** Cumulative funnel: each bar is the number of applications that reached that stage or later. */
export function FunnelCard({ stages, title = 'Conversion funnel', subtitle = 'How far applications have progressed' }: FunnelCardProps) {
  const top = stages[0]?.count ?? 0;
  const conversions = stageConversions(stages);
  const total = stages.reduce((sum, stage) => sum + stage.count, 0);

  return (
    <section aria-labelledby="funnel-heading" className="rounded-card bg-white p-5 shadow-card">
      <h2 id="funnel-heading" className="text-sm font-semibold text-ink">{title}</h2>
      <p className="text-xs text-ink-muted">{subtitle}</p>
      {total === 0 ? (
        <p className="mt-6 pb-4 text-center text-sm text-ink-muted">The funnel fills in as you apply to roles.</p>
      ) : (
        <ol className="mt-5 space-y-2">
          {stages.map((stage, index) => (
            <li key={stage.stage}>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-ink-muted">{stage.stage}</span>
                <span className="font-semibold text-ink">{stage.count}</span>
              </div>
              <div className="h-7 overflow-hidden rounded-lg bg-slate-100">
                <div
                  className="flex h-full items-center rounded-lg bg-brand-600 px-2 text-xs font-medium text-white transition-all"
                  style={{ width: `${top ? Math.max(4, (stage.count / top) * 100) : 0}%`, opacity: 1 - index * 0.12 }}
                  aria-label={`${stage.stage}: ${stage.count}`}
                />
              </div>
              {index > 0 && (
                <p className="mt-1 text-[11px] text-ink-muted">↓ {conversions[index - 1]}% moved on from the previous stage</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

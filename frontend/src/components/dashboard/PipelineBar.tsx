import { STATUS_LABELS, STATUS_STYLES } from '../../constants/statuses';
import type { PipelineCount } from '../../types/dashboard';

export function PipelineBar({ pipeline }: { pipeline: PipelineCount[] }) {
  const total = pipeline.reduce((sum, item) => sum + item.count, 0);
  const visible = pipeline.filter((item) => item.count > 0 || item.status !== 'WITHDRAWN');

  return (
    <section aria-labelledby="pipeline-heading" className="rounded-card bg-white p-5 shadow-card">
      <h2 id="pipeline-heading" className="text-sm font-semibold text-ink">
        Application pipeline
      </h2>
      <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${total} applications in total`}>
        {total > 0 &&
          pipeline.map((item) =>
            item.count > 0 ? (
              <span
                key={item.status}
                className={STATUS_STYLES[item.status].dot}
                style={{ width: `${(item.count / total) * 100}%` }}
              />
            ) : null,
          )}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {visible.map((item) => (
          <li key={item.status} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2">
            <span className="flex items-center gap-2 text-xs text-ink-muted">
              <span className={`h-2 w-2 rounded-full ${STATUS_STYLES[item.status].dot}`} aria-hidden="true" />
              {STATUS_LABELS[item.status]}
            </span>
            <span className="text-sm font-semibold text-ink">{item.count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const LABELS: Record<string, { label: string; max: number }> = {
  skills: { label: 'Skills', max: 50 },
  keywords: { label: 'Keywords', max: 15 },
  experience: { label: 'Experience', max: 20 },
  projects: { label: 'Projects', max: 15 },
};

/** Shows how each part of the score contributed, so the number can be explained. */
export function BreakdownBars({ breakdown }: { breakdown: Record<string, number> }) {
  return (
    <ul className="space-y-3">
      {Object.entries(LABELS).map(([key, { label, max }]) => {
        const value = breakdown[key] ?? 0;
        return (
          <li key={key}>
            <div className="mb-1 flex justify-between text-xs text-ink-muted">
              <span>{label}</span>
              <span className="font-medium text-ink">
                {value} / {max}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${(value / max) * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

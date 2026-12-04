import { ReactNode } from 'react';

export function ChartCard({ title, subtitle, children, id }: { title: string; subtitle?: string; children: ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="rounded-card bg-white p-5 shadow-card">
      <h2 id={id} className="text-sm font-semibold text-ink">{title}</h2>
      {subtitle && <p className="text-xs text-ink-muted">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

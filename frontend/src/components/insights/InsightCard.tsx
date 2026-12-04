import { BarChart3, CalendarRange, Star, Target, TrendingUp, AlertTriangle } from 'lucide-react';
import type { Insight } from '../../types/insights';

const ICONS: Record<string, { icon: typeof Target; tone: string }> = {
  ROLE_FOCUS: { icon: Target, tone: 'bg-indigo-50 text-indigo-600' },
  SKILL_DEMAND: { icon: BarChart3, tone: 'bg-sky-50 text-sky-600' },
  SKILL_GAP: { icon: AlertTriangle, tone: 'bg-amber-50 text-amber-600' },
  TREND: { icon: TrendingUp, tone: 'bg-emerald-50 text-emerald-600' },
  RESPONSE: { icon: CalendarRange, tone: 'bg-violet-50 text-violet-600' },
  MATCH: { icon: Star, tone: 'bg-rose-50 text-rose-600' },
};

export function InsightCard({ insight }: { insight: Insight }) {
  const { icon: Icon, tone } = ICONS[insight.type] ?? { icon: Target, tone: 'bg-slate-100 text-slate-600' };
  return (
    <li className="flex gap-3 rounded-card bg-white p-5 shadow-card">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <p className="text-sm leading-relaxed text-ink">{insight.text}</p>
    </li>
  );
}

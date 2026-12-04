/** Longer ranges group by month so the chart stays readable. */
export function granularityForRange(days: number | null): 'week' | 'month' {
  return days !== null && days <= 90 ? 'week' : 'month';
}

/** Conversion from each stage to the next, as a percentage. Index i is stage i+1 relative to stage i. */
export function stageConversions(stages: Array<{ count: number }>): number[] {
  return stages.slice(1).map((stage, index) => {
    const previous = stages[index].count;
    return previous ? Math.round((stage.count / previous) * 1000) / 10 : 0;
  });
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Turns "2026-11-23" (week) or "2026-11" (month) into a readable axis label. */
export function periodLabel(period: string): string {
  const [year, month, day] = period.split('-');
  if (day) return `${MONTHS[Number(month) - 1]} ${Number(day)}`;
  return `${MONTHS[Number(month) - 1]} ${year}`;
}

export const RANGE_OPTIONS = [
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: '365', label: 'Last 12 months' },
  { value: '', label: 'All time' },
];

export const NOTIFICATION_ICON_LABEL: Record<string, string> = {
  INTERVIEW_REMINDER: 'Interview',
  TASK_DUE: 'Task',
  FOLLOW_UP: 'Follow-up',
  STATUS_CHANGE: 'Status',
  AI_INSIGHT: 'Insight',
};

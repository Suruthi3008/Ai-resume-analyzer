/** Parses a YYYY-MM-DD string as a local date, avoiding the UTC shift that new Date(iso) causes. */
export function parseLocalDate(value: string): Date {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatDate(value: string | null | undefined, options: Intl.DateTimeFormatOptions = {}): string {
  if (!value) return '—';
  return parseLocalDate(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...options,
  });
}

/** Local calendar date as YYYY-MM-DD, used for date inputs and "today" comparisons. */
export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function daysBetween(value: string, today: Date = new Date()): number {
  return Math.round((parseLocalDate(value).getTime() - startOfDay(today).getTime()) / 86_400_000);
}

/** "Today", "Yesterday", "3 days ago", or "in 2 days". Used for applied dates on cards. */
export function formatRelativeDay(value: string | null | undefined, today: Date = new Date()): string {
  if (!value) return '';
  const diff = daysBetween(value, today);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff < 0) return `${-diff} days ago`;
  if (diff === 1) return 'Tomorrow';
  return `in ${diff} days`;
}

export function formatDueLabel(days: number): string {
  if (days < -1) return `Overdue by ${-days} days`;
  if (days === -1) return 'Overdue by 1 day';
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}

export function formatPercent(value: number): string {
  return `${value.toFixed(value % 1 === 0 ? 0 : 1)}%`;
}

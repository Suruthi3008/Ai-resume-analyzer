import { describe, expect, it } from 'vitest';
import { formatDueLabel, formatRelativeDay, parseLocalDate, toIsoDate } from './format';

const today = new Date(2026, 10, 30);

describe('date formatting', () => {
  it('parses YYYY-MM-DD as a local date, not UTC', () => {
    const parsed = parseLocalDate('2026-11-30');
    expect(parsed.getDate()).toBe(30);
    expect(parsed.getMonth()).toBe(10);
  });

  it('describes applied dates relative to today', () => {
    expect(formatRelativeDay('2026-11-30', today)).toBe('Today');
    expect(formatRelativeDay('2026-11-29', today)).toBe('Yesterday');
    expect(formatRelativeDay('2026-11-25', today)).toBe('5 days ago');
    expect(formatRelativeDay(null, today)).toBe('');
  });

  it('labels due dates including overdue items', () => {
    expect(formatDueLabel(-3)).toBe('Overdue by 3 days');
    expect(formatDueLabel(0)).toBe('Due today');
    expect(formatDueLabel(1)).toBe('Due tomorrow');
    expect(formatDueLabel(4)).toBe('Due in 4 days');
  });

  it('formats a Date as a local ISO date', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

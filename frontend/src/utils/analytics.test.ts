import { describe, expect, it } from 'vitest';
import { granularityForRange, periodLabel, stageConversions } from './analytics';

describe('analytics helpers', () => {
  it('groups short ranges by week and long ones by month', () => {
    expect(granularityForRange(30)).toBe('week');
    expect(granularityForRange(90)).toBe('week');
    expect(granularityForRange(365)).toBe('month');
    expect(granularityForRange(null)).toBe('month');
  });

  it('computes conversion between consecutive funnel stages', () => {
    expect(stageConversions([{ count: 10 }, { count: 4 }, { count: 2 }])).toEqual([40, 50]);
  });

  it('avoids dividing by zero when an earlier stage is empty', () => {
    expect(stageConversions([{ count: 0 }, { count: 3 }])).toEqual([0]);
  });

  it('formats week and month periods for chart axes', () => {
    expect(periodLabel('2026-11-23')).toBe('Nov 23');
    expect(periodLabel('2026-03')).toBe('Mar 2026');
  });
});

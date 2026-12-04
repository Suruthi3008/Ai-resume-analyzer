import { describe, expect, it } from 'vitest';
import type { Application, ApplicationStatus } from '../types/application';
import { columnIdForStatus, groupByColumn, targetStatusForColumn } from './kanban';

const make = (id: number, status: ApplicationStatus): Application =>
  ({
    id,
    job_id: id,
    status,
    applied_date: null,
    notes: null,
    next_action: null,
    next_action_date: null,
    created_at: '',
    updated_at: '',
    job: {} as Application['job'],
  }) as Application;

describe('kanban grouping', () => {
  it('places HR interview in the Interview column and withdrawn in Rejected', () => {
    expect(columnIdForStatus('HR_INTERVIEW')).toBe('INTERVIEW');
    expect(columnIdForStatus('WITHDRAWN')).toBe('REJECTED');
  });

  it('groups applications into their columns in order', () => {
    const groups = groupByColumn([make(1, 'SAVED'), make(2, 'HR_INTERVIEW'), make(3, 'INTERVIEW'), make(4, 'OFFER')]);
    expect(groups.SAVED.map((a) => a.id)).toEqual([1]);
    expect(groups.INTERVIEW.map((a) => a.id)).toEqual([2, 3]);
    expect(groups.OFFER.map((a) => a.id)).toEqual([4]);
    expect(groups.REJECTED).toEqual([]);
  });

  it('maps a dropped column to the status it should save', () => {
    expect(targetStatusForColumn('INTERVIEW')).toBe('INTERVIEW');
    expect(targetStatusForColumn('REJECTED')).toBe('REJECTED');
    expect(targetStatusForColumn('UNKNOWN')).toBeUndefined();
  });
});

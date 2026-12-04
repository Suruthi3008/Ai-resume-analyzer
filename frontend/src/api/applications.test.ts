import { describe, expect, it } from 'vitest';
import { buildApplicationQuery } from './applications';

describe('buildApplicationQuery', () => {
  it('repeats the status parameter for multiple statuses', () => {
    const query = buildApplicationQuery({ statuses: ['INTERVIEW', 'HR_INTERVIEW'], limit: 10, offset: 0 });
    expect(query).toContain('status=INTERVIEW&status=HR_INTERVIEW');
  });

  it('omits empty filters and trims the search text', () => {
    const query = buildApplicationQuery({ q: '  stripe  ', jobType: '', workMode: '', sort: '-updated_at' });
    const params = new URLSearchParams(query);
    expect(params.get('q')).toBe('stripe');
    expect(params.has('job_type')).toBe(false);
    expect(params.get('sort')).toBe('-updated_at');
    expect(params.get('limit')).toBe('10');
  });

  it('sends the minimum match threshold as min_match', () => {
    const params = new URLSearchParams(buildApplicationQuery({ minMatch: 80, limit: 10, offset: 0 }));
    expect(params.get('min_match')).toBe('80');
  });
});

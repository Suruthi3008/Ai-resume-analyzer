import { describe, expect, it } from 'vitest';
import { validatePasswordChange, validateProfile } from './settings';

describe('validateProfile', () => {
  it('requires a name of at least two characters', () => {
    expect(validateProfile({ name: ' A ', targetRole: '', location: '' }).name).toBeDefined();
    expect(validateProfile({ name: 'Alex', targetRole: '', location: '' })).toEqual({});
  });
});

describe('validatePasswordChange', () => {
  const base = { currentPassword: 'OldPass123', newPassword: 'NewPass456', confirmPassword: 'NewPass456' };

  it('accepts a valid change', () => {
    expect(validatePasswordChange(base)).toEqual({});
  });

  it('rejects weak, mismatched, and unchanged passwords', () => {
    expect(validatePasswordChange({ ...base, newPassword: 'onlyletters', confirmPassword: 'onlyletters' }).newPassword)
      .toBe('Include at least one letter and one number.');
    expect(validatePasswordChange({ ...base, confirmPassword: 'Other1234' }).confirmPassword).toBe('The passwords do not match.');
    expect(validatePasswordChange({ ...base, newPassword: 'OldPass123', confirmPassword: 'OldPass123' }).newPassword)
      .toBe('Choose a password different from your current one.');
  });

  it('requires the current password', () => {
    expect(validatePasswordChange({ ...base, currentPassword: '' }).currentPassword).toBeDefined();
  });
});

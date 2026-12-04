import { describe, expect, it } from 'vitest';
import { formatFileSize, scoreTone } from './score';

describe('scoreTone', () => {
  it('maps scores to the three bands', () => {
    expect(scoreTone(92)).toBe('strong');
    expect(scoreTone(80)).toBe('strong');
    expect(scoreTone(65)).toBe('fair');
    expect(scoreTone(42)).toBe('weak');
  });
});

describe('formatFileSize', () => {
  it('uses the most readable unit', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2 KB');
    expect(formatFileSize(3 * 1024 * 1024)).toBe('3.0 MB');
  });
});

/** Colour tone for a 0-100 match score. Thresholds match the bands shown in the design. */
export function scoreTone(score: number): 'strong' | 'fair' | 'weak' {
  if (score >= 80) return 'strong';
  if (score >= 60) return 'fair';
  return 'weak';
}

export const TONE_TEXT: Record<'strong' | 'fair' | 'weak', string> = {
  strong: 'text-emerald-600',
  fair: 'text-amber-600',
  weak: 'text-red-600',
};

export const TONE_STROKE: Record<'strong' | 'fair' | 'weak', string> = {
  strong: '#059669',
  fair: '#d97706',
  weak: '#dc2626',
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

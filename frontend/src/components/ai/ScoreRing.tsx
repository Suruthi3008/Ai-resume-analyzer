import { scoreTone, TONE_STROKE, TONE_TEXT } from '../../utils/score';

export function ScoreRing({ score, size = 128 }: { score: number; size?: number }) {
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(100, Math.max(0, score)) / 100);
  const tone = scoreTone(score);

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`Match score ${score} out of 100`}>
      <circle cx="50" cy="50" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="8" />
      <circle
        cx="50"
        cy="50"
        r={radius}
        fill="none"
        stroke={TONE_STROKE[tone]}
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90 50 50)"
      />
      <text x="50" y="54" textAnchor="middle" fontSize="22" fontWeight="700" fill="#0f172a" className={TONE_TEXT[tone]}>
        {score}
      </text>
    </svg>
  );
}

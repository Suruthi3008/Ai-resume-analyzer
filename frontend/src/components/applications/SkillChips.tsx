export function SkillChips({ skills, tone = 'default' }: { skills: string[]; tone?: 'default' | 'muted' }) {
  if (skills.length === 0) return null;
  const classes =
    tone === 'muted'
      ? 'border-slate-200 bg-white text-ink-muted'
      : 'border-indigo-100 bg-indigo-50 text-indigo-700';
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Skills">
      {skills.map((skill) => (
        <li key={skill} className={`rounded-md border px-2 py-0.5 text-xs font-medium ${classes}`}>
          {skill}
        </li>
      ))}
    </ul>
  );
}

import { useDraggable } from '@dnd-kit/core';
import { Link } from 'react-router-dom';
import { GripVertical, MapPin } from 'lucide-react';
import { formatDate } from '../../utils/format';
import type { Application } from '../../types/application';
import { CompanyAvatar } from './CompanyAvatar';
import { SkillChips } from './SkillChips';

export function KanbanCard({ application }: { application: Application }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `application-${application.id}`,
  });
  const { job } = application;
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${isDragging ? 'z-10 opacity-70 shadow-card' : ''}`}
    >
      <div className="flex items-start gap-3">
        <CompanyAvatar name={job.company_name} size="sm" />
        <div className="min-w-0 flex-1">
          <Link to={`/applications/${application.id}`} className="block rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <p className="truncate text-sm font-semibold text-ink">{job.job_title}</p>
            <p className="truncate text-xs text-ink-muted">{job.company_name}</p>
          </Link>
        </div>
        <button
          type="button"
          aria-label={`Move ${job.job_title} at ${job.company_name}`}
          className="cursor-grab touch-none rounded p-1 text-slate-400 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 active:cursor-grabbing"
          {...listeners}
          {...attributes}
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
        {job.location && (
          <span className="flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" />{job.location}</span>
        )}
        {application.applied_date && <span>{formatDate(application.applied_date)}</span>}
      </div>
      {job.required_skills.length > 0 && (
        <div className="mt-3">
          <SkillChips skills={job.required_skills.slice(0, 3)} />
        </div>
      )}
    </article>
  );
}

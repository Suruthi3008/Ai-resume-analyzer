import { Link } from 'react-router-dom';
import { formatDate, formatRelativeDay } from '../../utils/format';
import type { Application } from '../../types/application';
import { CompanyAvatar } from './CompanyAvatar';
import { StatusBadge } from './StatusBadge';
import { JOB_TYPE_LABELS, WORK_MODE_LABELS } from '../../constants/statuses';
import { scoreTone, TONE_TEXT } from '../../utils/score';

export function ApplicationsTable({ items }: { items: Application[] }) {
  return (
    <div className="overflow-x-auto rounded-card bg-white shadow-card">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-ink-muted">
          <tr>
            <th scope="col" className="px-5 py-3 font-semibold">Company</th>
            <th scope="col" className="px-5 py-3 font-semibold">Job title</th>
            <th scope="col" className="px-5 py-3 font-semibold">Location</th>
            <th scope="col" className="px-5 py-3 font-semibold">Applied</th>
            <th scope="col" className="px-5 py-3 font-semibold">Status</th>
            <th scope="col" className="px-5 py-3 font-semibold">Next action</th>
            <th scope="col" className="px-5 py-3 font-semibold">AI match</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((application) => {
            const { job } = application;
            return (
              <tr key={application.id} className="hover:bg-slate-50">
                <td className="px-5 py-4">
                  <Link to={`/applications/${application.id}`} className="flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-lg">
                    <CompanyAvatar name={job.company_name} size="sm" />
                    <span className="font-semibold text-ink">{job.company_name}</span>
                  </Link>
                </td>
                <td className="px-5 py-4">
                  <p className="font-medium text-ink">{job.job_title}</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {[job.job_type && JOB_TYPE_LABELS[job.job_type], job.work_mode && WORK_MODE_LABELS[job.work_mode], job.salary]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </td>
                <td className="px-5 py-4 text-ink-muted">{job.location || '—'}</td>
                <td className="px-5 py-4">
                  <p className="text-ink">{formatDate(application.applied_date)}</p>
                  <p className="text-xs text-ink-muted">{formatRelativeDay(application.applied_date)}</p>
                </td>
                <td className="px-5 py-4"><StatusBadge status={application.status} /></td>
                <td className="px-5 py-4 text-ink-muted">
                  {application.next_action ? (
                    <>
                      <p className="text-ink">{application.next_action}</p>
                      <p className="text-xs">{formatDate(application.next_action_date)}</p>
                    </>
                  ) : '—'}
                </td>
                <td className="px-5 py-4">
                  {application.ai_match_score == null ? (
                    <span className="text-xs text-ink-muted">Not analysed</span>
                  ) : (
                    <Link to={`/ai-analyzer?jobId=${job.id}`} className={`font-semibold hover:underline ${TONE_TEXT[scoreTone(application.ai_match_score)]}`}>
                      {application.ai_match_score}%
                    </Link>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

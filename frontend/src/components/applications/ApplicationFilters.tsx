import { Search, X } from 'lucide-react';
import { FILTER_TABS, JOB_TYPE_LABELS, SORT_OPTIONS, WORK_MODE_LABELS } from '../../constants/statuses';
import type { JobType, WorkMode } from '../../types/application';
import type { ApplicationQuery } from '../../api/applications';

export interface FilterState {
  q: string;
  tab: string;
  jobType: JobType | '';
  workMode: WorkMode | '';
  appliedFrom: string;
  appliedTo: string;
  minMatch: string;
  sort: string;
}

export const DEFAULT_FILTERS: FilterState = {
  q: '',
  tab: 'ALL',
  jobType: '',
  workMode: '',
  appliedFrom: '',
  appliedTo: '',
  minMatch: '',
  sort: '-updated_at',
};

/** Converts UI filter state into the API query. The status tab becomes the statuses list. */
export function toApiQuery(filters: FilterState, overrides: Partial<ApplicationQuery> = {}): ApplicationQuery {
  const tab = FILTER_TABS.find((item) => item.id === filters.tab);
  return {
    q: filters.q,
    statuses: tab?.statuses.length ? tab.statuses : undefined,
    jobType: filters.jobType,
    workMode: filters.workMode,
    appliedFrom: filters.appliedFrom || undefined,
    appliedTo: filters.appliedTo || undefined,
    minMatch: filters.minMatch ? Number(filters.minMatch) : undefined,
    sort: filters.sort,
    ...overrides,
  };
}

interface ApplicationFiltersProps {
  filters: FilterState;
  counts: Record<string, number>;
  onChange: (next: FilterState) => void;
  showStatusTabs: boolean;
}

const selectClass =
  'h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100';

export function ApplicationFilters({ filters, counts, onChange, showStatusTabs }: ApplicationFiltersProps) {
  const update = (patch: Partial<FilterState>) => onChange({ ...filters, ...patch });
  const hasActiveFilters = Boolean(filters.q || filters.jobType || filters.workMode || filters.appliedFrom || filters.appliedTo || filters.minMatch);

  return (
    <div className="space-y-4 rounded-card bg-white p-4 shadow-card">
      {showStatusTabs && (
        <div role="tablist" aria-label="Filter by status" className="flex flex-wrap gap-2">
          {FILTER_TABS.map((tab) => {
            const selected = filters.tab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => update({ tab: tab.id })}
                className={[
                  'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                  selected ? 'bg-ink text-white' : 'bg-slate-100 text-ink-muted hover:bg-slate-200',
                ].join(' ')}
              >
                {tab.label}
                {counts[tab.id] !== undefined && (
                  <span className={`rounded-full px-1.5 text-xs ${selected ? 'bg-white/20' : 'bg-white text-ink'}`}>
                    {counts[tab.id]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search by company, role, location or skill</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={filters.q}
            onChange={(e) => update({ q: e.target.value })}
            placeholder="Filter by company, role, location or skill"
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Job type" value={filters.jobType} onChange={(e) => update({ jobType: e.target.value as JobType | '' })} className={selectClass}>
            <option value="">All job types</option>
            {(Object.keys(JOB_TYPE_LABELS) as JobType[]).map((value) => (
              <option key={value} value={value}>{JOB_TYPE_LABELS[value]}</option>
            ))}
          </select>
          <select aria-label="Work mode" value={filters.workMode} onChange={(e) => update({ workMode: e.target.value as WorkMode | '' })} className={selectClass}>
            <option value="">All work modes</option>
            {(Object.keys(WORK_MODE_LABELS) as WorkMode[]).map((value) => (
              <option key={value} value={value}>{WORK_MODE_LABELS[value]}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            From
            <input type="date" aria-label="Applied from" value={filters.appliedFrom} onChange={(e) => update({ appliedFrom: e.target.value })} className={selectClass} />
          </label>
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            To
            <input type="date" aria-label="Applied to" value={filters.appliedTo} onChange={(e) => update({ appliedTo: e.target.value })} className={selectClass} />
          </label>
          <select aria-label="Minimum AI match" value={filters.minMatch} onChange={(e) => update({ minMatch: e.target.value })} className={selectClass}>
            <option value="">Any match</option>
            <option value="60">Match 60% or higher</option>
            <option value="70">Match 70% or higher</option>
            <option value="80">Match 80% or higher</option>
          </select>
          <select aria-label="Sort by" value={filters.sort} onChange={(e) => update({ sort: e.target.value })} className={selectClass}>
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => onChange({ ...filters, q: '', jobType: '', workMode: '', appliedFrom: '', appliedTo: '', minMatch: '' })}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-brand-600 hover:bg-brand-50"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" /> Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

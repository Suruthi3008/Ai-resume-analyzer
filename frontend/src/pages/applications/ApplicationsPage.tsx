import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Briefcase, Download, LayoutGrid, List, Plus, Trophy, Layers, Calendar } from 'lucide-react';
import { applicationsApi } from '../../api/applications';
import { getErrorMessage } from '../../api/client';
import { ApplicationFilters, DEFAULT_FILTERS, FilterState, toApiQuery } from '../../components/applications/ApplicationFilters';
import { ApplicationsTable } from '../../components/applications/ApplicationsTable';
import { KanbanBoard } from '../../components/applications/KanbanBoard';
import { StatCard } from '../../components/dashboard/StatCard';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateMessages';
import { useApplications } from '../../hooks/useApplications';
import { useDashboardSummary } from '../../hooks/useDashboardSummary';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import type { ApplicationStatus } from '../../types/application';

const PAGE_SIZE = 10;

export function ApplicationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get('view') === 'kanban' ? 'kanban' : 'list';

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [page, setPage] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const debouncedQ = useDebouncedValue(filters.q, 300);

  const summary = useDashboardSummary();
  const effective = { ...filters, q: debouncedQ };
  const query =
    view === 'kanban'
      ? toApiQuery(effective, { statuses: undefined, limit: 500, offset: 0 })
      : toApiQuery(effective, { limit: PAGE_SIZE, offset: page * PAGE_SIZE });

  const { items, total, isLoading, error, setItems, reload } = useApplications(query);

  // Reset to the first page whenever the filters change.
  useEffect(() => {
    setPage(0);
  }, [filters.tab, filters.jobType, filters.workMode, filters.appliedFrom, filters.appliedTo, filters.minMatch, filters.sort, debouncedQ]);

  const changeFilters = (next: FilterState) => setFilters(next);

  const setView = (next: 'list' | 'kanban') => {
    const params = new URLSearchParams(searchParams);
    if (next === 'kanban') params.set('view', 'kanban');
    else params.delete('view');
    setSearchParams(params, { replace: true });
  };

  // Optimistic status change: the card moves immediately and rolls back if the server rejects it.
  const handleMove = async (applicationId: number, status: ApplicationStatus) => {
    const previous = items;
    setActionError(null);
    setItems((current) => current.map((item) => (item.id === applicationId ? { ...item, status } : item)));
    try {
      const updated = await applicationsApi.update(applicationId, { status });
      setItems((current) => current.map((item) => (item.id === applicationId ? updated : item)));
    } catch (err) {
      setItems(previous);
      setActionError(getErrorMessage(err, 'Could not move that application. Please try again.'));
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    setActionError(null);
    try {
      const blob = await applicationsApi.exportCsv();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'applications.csv';
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(getErrorMessage(err, 'Export failed. Please try again.'));
    } finally {
      setIsExporting(false);
    }
  };

  const pipeline = summary.data?.pipeline ?? [];
  const countFor = (statuses: ApplicationStatus[]) =>
    pipeline.filter((item) => statuses.includes(item.status)).reduce((sum, item) => sum + item.count, 0);
  const tabCounts: Record<string, number> = {
    ALL: pipeline.reduce((sum, item) => sum + item.count, 0),
    SAVED: countFor(['SAVED']),
    APPLIED: countFor(['APPLIED']),
    ASSESSMENT: countFor(['ASSESSMENT']),
    INTERVIEW: countFor(['INTERVIEW', 'HR_INTERVIEW']),
    OFFER: countFor(['OFFER']),
    REJECTED: countFor(['REJECTED', 'WITHDRAWN']),
  };

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasAnyFilter = Boolean(filters.q || filters.tab !== 'ALL' || filters.jobType || filters.workMode || filters.appliedFrom || filters.appliedTo || filters.minMatch);
  const stats = summary.data?.stats;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Applications</h1>
          <p className="text-sm text-ink-muted">Track, filter, and move every opportunity through your pipeline.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="View" className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${view === 'list' ? 'bg-slate-100 text-ink' : 'text-ink-muted'}`}
            >
              <List className="h-4 w-4" aria-hidden="true" /> List
            </button>
            <button
              type="button"
              aria-pressed={view === 'kanban'}
              onClick={() => setView('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${view === 'kanban' ? 'bg-slate-100 text-ink' : 'text-ink-muted'}`}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" /> Kanban
            </button>
          </div>
          <Button variant="secondary" onClick={handleExport} isLoading={isExporting}>
            <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
          </Button>
          <Link to="/applications/new">
            <Button>
              <Plus className="h-4 w-4" aria-hidden="true" /> Add application
            </Button>
          </Link>
        </div>
      </header>

      {stats && (
        <section aria-label="Pipeline summary" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatCard label="Total active" value={stats.total_active} icon={Layers} />
          <StatCard label="Interviews" value={stats.interviews} icon={Briefcase} />
          <StatCard label="Offers" value={stats.offers} icon={Trophy} />
          <StatCard label="Upcoming actions" value={summary.data?.upcoming_actions.length ?? 0} hint="Next 14 days" icon={Calendar} />
        </section>
      )}

      <ApplicationFilters filters={filters} counts={tabCounts} onChange={changeFilters} showStatusTabs={view === 'list'} />

      {actionError && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </p>
      )}

      {isLoading && items.length === 0 && <LoadingState message="Loading applications..." />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {!error && !isLoading && items.length === 0 && (
        <EmptyState
          title={hasAnyFilter ? 'No applications match these filters' : 'No applications yet'}
          description={hasAnyFilter ? 'Try clearing a filter or searching for something else.' : 'Add your first application to start tracking your pipeline.'}
          action={
            !hasAnyFilter ? (
              <Link to="/applications/new">
                <Button variant="secondary">Add application</Button>
              </Link>
            ) : undefined
          }
        />
      )}

      {!error && view === 'list' && items.length > 0 && (
        <>
          <ApplicationsTable items={items} />
          <nav aria-label="Pagination" className="flex items-center justify-between text-sm text-ink-muted">
            <span>
              Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total} applications
            </span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
                Previous
              </Button>
              <span className="px-2 text-ink">
                {page + 1} / {pageCount}
              </span>
              <Button variant="secondary" onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))} disabled={page + 1 >= pageCount}>
                Next
              </Button>
            </div>
          </nav>
        </>
      )}

      {!error && view === 'kanban' && items.length > 0 && <KanbanBoard items={items} onMove={handleMove} />}
    </div>
  );
}

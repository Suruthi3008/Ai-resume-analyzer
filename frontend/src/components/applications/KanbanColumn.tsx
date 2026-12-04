import { useDroppable } from '@dnd-kit/core';
import type { Application } from '../../types/application';
import type { KanbanColumnDef } from '../../constants/statuses';
import { KanbanCard } from './KanbanCard';

interface KanbanColumnProps {
  column: KanbanColumnDef;
  items: Application[];
}

export function KanbanColumn({ column, items }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `column-${column.id}` });

  return (
    <section
      ref={setNodeRef}
      aria-label={`${column.title}, ${items.length} applications`}
      className={`flex w-72 shrink-0 flex-col rounded-card p-3 transition ${isOver ? 'bg-brand-50 ring-2 ring-brand-200' : 'bg-slate-100/70'}`}
    >
      <header className="mb-3 flex items-center justify-between px-1">
        <h2 className="text-sm font-semibold text-ink">{column.title}</h2>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-ink-muted">{items.length}</span>
      </header>
      <div className="flex min-h-[120px] flex-col gap-3">
        {items.map((application) => (
          <KanbanCard key={application.id} application={application} />
        ))}
        {items.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-ink-muted">
            Drop an application here
          </p>
        )}
      </div>
    </section>
  );
}

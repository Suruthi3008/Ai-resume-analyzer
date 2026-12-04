import { DndContext, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { KANBAN_COLUMNS } from '../../constants/statuses';
import type { Application, ApplicationStatus } from '../../types/application';
import { groupByColumn, targetStatusForColumn } from '../../utils/kanban';
import { KanbanColumn } from './KanbanColumn';

interface KanbanBoardProps {
  items: Application[];
  onMove: (applicationId: number, status: ApplicationStatus) => void;
}

export function KanbanBoard({ items, onMove }: KanbanBoardProps) {
  const groups = groupByColumn(items);
  // A small activation distance lets clicks on links work without starting a drag.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const applicationId = Number(String(active.id).replace('application-', ''));
    const columnId = String(over.id).replace('column-', '');
    const target = targetStatusForColumn(columnId);
    const application = items.find((item) => item.id === applicationId);
    if (!application || !target || application.status === target) return;

    onMove(applicationId, target);
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0" data-testid="kanban-board">
        {KANBAN_COLUMNS.map((column) => (
          <KanbanColumn key={column.id} column={column} items={groups[column.id] ?? []} />
        ))}
      </div>
    </DndContext>
  );
}

import { KANBAN_COLUMNS } from '../constants/statuses';
import type { Application, ApplicationStatus } from '../types/application';

export function columnIdForStatus(status: ApplicationStatus): string {
  const column = KANBAN_COLUMNS.find((col) => col.statuses.includes(status));
  return column ? column.id : KANBAN_COLUMNS[0].id;
}

export function groupByColumn(items: Application[]): Record<string, Application[]> {
  const groups: Record<string, Application[]> = {};
  for (const column of KANBAN_COLUMNS) groups[column.id] = [];
  for (const application of items) {
    groups[columnIdForStatus(application.status)].push(application);
  }
  return groups;
}

export function targetStatusForColumn(columnId: string): ApplicationStatus | undefined {
  return KANBAN_COLUMNS.find((col) => col.id === columnId)?.targetStatus;
}

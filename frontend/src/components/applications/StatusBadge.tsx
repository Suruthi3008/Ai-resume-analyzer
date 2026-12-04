import { STATUS_LABELS, STATUS_STYLES } from '../../constants/statuses';
import type { ApplicationStatus } from '../../types/application';

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[status].badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_STYLES[status].dot}`} aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}

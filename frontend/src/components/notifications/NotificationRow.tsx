import { Link } from 'react-router-dom';
import { formatRelativeDay } from '../../utils/format';
import { NOTIFICATION_ICON_LABEL } from '../../utils/analytics';
import type { NotificationItem } from '../../types/notification';

interface NotificationRowProps {
  item: NotificationItem;
  onOpen: (item: NotificationItem) => void;
}

export function NotificationRow({ item, onOpen }: NotificationRowProps) {
  const content = (
    <>
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.is_read ? 'bg-transparent' : 'bg-brand-600'}`}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-ink-muted">
              {NOTIFICATION_ICON_LABEL[item.type] ?? 'Update'}
            </span>
            <span className="text-xs text-ink-muted">{formatRelativeDay(item.created_at.slice(0, 10))}</span>
          </div>
          <p className={`mt-1 text-sm ${item.is_read ? 'text-ink-muted' : 'font-semibold text-ink'}`}>{item.title}</p>
          <p className="mt-0.5 text-sm text-ink-muted">{item.message}</p>
        </div>
      </div>
    </>
  );

  const classes = `block rounded-card bg-white p-5 shadow-card transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500`;

  if (item.link) {
    return (
      <li>
        <Link to={item.link} onClick={() => onOpen(item)} className={classes}>
          {content}
        </Link>
      </li>
    );
  }
  return (
    <li>
      <button type="button" onClick={() => onOpen(item)} className={`w-full text-left ${classes}`}>
        {content}
      </button>
    </li>
  );
}

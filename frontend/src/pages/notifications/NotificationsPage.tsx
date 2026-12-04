import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { notificationsApi } from '../../api/notifications';
import { getErrorMessage } from '../../api/client';
import { NotificationRow } from '../../components/notifications/NotificationRow';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateMessages';
import type { NotificationItem } from '../../types/notification';

export function NotificationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const unreadOnly = searchParams.get('filter') === 'unread';
  const navigate = useNavigate();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    notificationsApi
      .list({ unreadOnly })
      .then((page) => {
        if (cancelled) return;
        setItems(page.items);
        setUnread(page.unread_count);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load notifications.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [unreadOnly, version]);

  const open = async (item: NotificationItem) => {
    if (!item.is_read) {
      try {
        await notificationsApi.markRead(item.id);
        setItems((current) => current.map((row) => (row.id === item.id ? { ...row, is_read: true } : row)));
        setUnread((count) => Math.max(0, count - 1));
      } catch {
        // Opening the item still works even if marking it read fails.
      }
    }
    if (item.link) navigate(item.link);
  };

  const markAll = async () => {
    await notificationsApi.markAllRead();
    setVersion((v) => v + 1);
  };

  const setFilter = (value: 'all' | 'unread') => {
    const params = new URLSearchParams(searchParams);
    if (value === 'unread') params.set('filter', 'unread');
    else params.delete('filter');
    setSearchParams(params, { replace: true });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Notifications</h1>
          <p className="text-sm text-ink-muted">{unread === 0 ? 'You are all caught up.' : `${unread} unread`}</p>
        </div>
        <div className="flex items-center gap-2">
          <div role="group" aria-label="Filter notifications" className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {(['all', 'unread'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={(value === 'unread') === unreadOnly}
                onClick={() => setFilter(value)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium capitalize ${(value === 'unread') === unreadOnly ? 'bg-slate-100 text-ink' : 'text-ink-muted'}`}
              >
                {value}
              </button>
            ))}
          </div>
          <Button variant="secondary" onClick={markAll} disabled={unread === 0}>Mark all read</Button>
        </div>
      </header>

      {isLoading && <LoadingState message="Checking what needs your attention..." />}
      {error && <ErrorState message={error} onRetry={() => setVersion((v) => v + 1)} />}
      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          title={unreadOnly ? 'Nothing unread' : 'No notifications yet'}
          description="Interview reminders, follow-ups, and status changes appear here."
        />
      )}
      {items.length > 0 && (
        <ul className="space-y-3">
          {items.map((item) => (
            <NotificationRow key={item.id} item={item} onOpen={open} />
          ))}
        </ul>
      )}
    </div>
  );
}

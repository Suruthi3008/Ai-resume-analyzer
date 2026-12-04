import { Bell, Menu, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { notificationsApi } from '../../api/notifications';
import { useAuth } from '../../context/AuthContext';

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const { user } = useAuth();
  const location = useLocation();
  const [unread, setUnread] = useState(0);

  // Refresh the unread count whenever the user changes page.
  useEffect(() => {
    let cancelled = false;
    notificationsApi
      .list({ limit: 1 })
      .then((page) => {
        if (!cancelled) setUnread(page.unread_count);
      })
      .catch(() => {
        // The bell is informational. A failed count should not break the page.
      });
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-8">
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open navigation"
        className="rounded-lg p-2 text-ink-muted hover:bg-slate-100 lg:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Search is a visual placeholder until the applications API exists (Milestone 2). */}
      <label className="relative flex max-w-md flex-1 items-center">
        <span className="sr-only">Search applications</span>
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          placeholder="Search applications, companies, or skills..."
          className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
        />
      </label>

      <div className="ml-auto flex items-center gap-2">
        <Link
          to="/notifications"
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
          className="relative rounded-lg p-2 text-ink-muted hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Link>
        <span
          aria-label={user ? `Signed in as ${user.name}` : undefined}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700"
        >
          {user?.name.slice(0, 2).toUpperCase()}
        </span>
      </div>
    </header>
  );
}

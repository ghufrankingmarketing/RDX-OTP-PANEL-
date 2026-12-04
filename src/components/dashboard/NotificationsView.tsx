import {useMemo, useState} from 'react';
import {Bell, CheckCheck} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {apiRequest, formatDateTime} from '../../lib/api';
import type {AppNotification} from '../../types';

export function NotificationsView({
  notifications,
  loading,
  onUpdated,
}: {
  notifications: AppNotification[];
  loading: boolean;
  onUpdated: () => void;
}) {
  const {token, pushToast} = useApp();
  const [filter, setFilter] = useState<'all' | AppNotification['category']>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return notifications;
    return notifications.filter((n) => n.category === filter);
  }, [notifications, filter]);

  const markRead = async (id: number) => {
    if (!token) return;
    await apiRequest(`/api/notifications/${id}/read`, {method: 'POST', token});
    onUpdated();
  };

  const markAllRead = async () => {
    if (!token) return;
    await apiRequest('/api/notifications/read-all', {method: 'POST', token});
    onUpdated();
    pushToast('info', 'All notifications marked as read.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
          {(['all', 'order', 'payment', 'announcement', 'support', 'security'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                filter === cat ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
        >
          <CheckCheck className="h-4 w-4 text-blue-700" />
          <span>Mark All Read</span>
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-6">
            <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Bell className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">No notifications in this category</p>
            <p className="mt-1 text-xs text-slate-500">Order, payment, security, and support alerts appear here.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-4 px-5 py-4 ${
                  n.is_read === 0 ? 'bg-blue-50/40' : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold capitalize text-blue-700">{n.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatDateTime(n.created_at)}</span>
                    {n.is_read === 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-slate-900">Unread</span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 font-display text-sm font-bold text-slate-900">{n.title}</p>
                  <p className="mt-0.5 text-sm text-slate-600">{n.message}</p>
                </div>

                {n.is_read === 0 && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

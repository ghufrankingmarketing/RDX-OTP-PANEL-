import {ArrowRight, CheckCircle2, Clock, CreditCard, ListOrdered, Mail, Smartphone, Wallet} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {formatDateTime} from '../../lib/api';
import type {OrderRecord, TransactionRecord} from '../../types';

export interface OverviewData {
  stats: {
    totalOrders: number;
    activeOrders: number;
    completedOrders: number;
    pendingOrders: number;
    unreadNotifications: number;
  };
  recentOrders: OrderRecord[];
  recentTransactions: TransactionRecord[];
}

export function OverviewView({
  data,
  loading,
}: {
  data: OverviewData | null;
  loading: boolean;
}) {
  const {user, setDashboardTab, formatMoney} = useApp();

  const kpis = [
    {
      label: 'Wallet Balance',
      value: formatMoney(user?.wallet_balance_cents || 0),
      icon: Wallet,
      accent: 'text-blue-700 bg-blue-50',
      action: () => setDashboardTab('deposit'),
    },
    {
      label: 'Total Orders',
      value: String(data?.stats.totalOrders ?? 0),
      icon: ListOrdered,
      accent: 'text-slate-700 bg-slate-100',
      action: () => setDashboardTab('orders'),
    },
    {
      label: 'Active Orders',
      value: String(data?.stats.activeOrders ?? 0),
      icon: Smartphone,
      accent: 'text-blue-700 bg-blue-50',
      action: () => setDashboardTab('orders'),
    },
    {
      label: 'Completed Orders',
      value: String(data?.stats.completedOrders ?? 0),
      icon: CheckCircle2,
      accent: 'text-emerald-700 bg-emerald-50',
      action: () => setDashboardTab('orders'),
    },
    {
      label: 'Pending Orders',
      value: String(data?.stats.pendingOrders ?? 0),
      icon: Clock,
      accent: 'text-amber-700 bg-amber-50',
      action: () => setDashboardTab('orders'),
    },
  ];

  return (
    <div className="space-y-8">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.action}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition-all duration-150 hover:border-blue-300"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.accent}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 font-mono text-2xl font-bold text-slate-950 tabular-nums">
                {loading ? '—' : kpi.value}
              </p>
            </button>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setDashboardTab('buy')}
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-blue-300"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-slate-900">Order Virtual Number</p>
              <p className="text-xs text-slate-500">Browse countries & supported apps</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => setDashboardTab('tempmail')}
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-blue-300"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-slate-900">Temporary Email</p>
              <p className="text-xs text-slate-500">Create & manage disposable inboxes</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => setDashboardTab('deposit')}
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-blue-300"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-slate-900">Add Wallet Funds</p>
              <p className="text-xs text-slate-500">Submit deposit with payment proof</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </button>
      </div>

      {/* Recent Orders & Recent Transactions */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="font-display text-base font-bold text-slate-900">Recent Orders</h2>
            <button
              type="button"
              onClick={() => setDashboardTab('orders')}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              View All
            </button>
          </div>
          {loading ? (
            <div className="space-y-3 p-5">
              {Array.from({length: 3}).map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : !data || data.recentOrders.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">No orders placed yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Select a supported service in Buy Numbers to start your first verification order.
              </p>
              <button
                type="button"
                onClick={() => setDashboardTab('buy')}
                className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Explore Available Numbers
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentOrders.map((order) => (
                <div key={order.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      <span className="mr-1.5" aria-hidden="true">
                        {order.country_flag}
                      </span>
                      {order.service_name} · {order.country_name}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                      {order.id} · {formatDateTime(order.created_at)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {formatMoney(order.price_cents)}
                    </p>
                    <p className="text-xs font-medium text-blue-700">{order.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="font-display text-base font-bold text-slate-900">Recent Transactions</h2>
            <button
              type="button"
              onClick={() => setDashboardTab('transactions')}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              View Ledger
            </button>
          </div>
          {loading ? (
            <div className="space-y-3 p-5">
              {Array.from({length: 3}).map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : !data || data.recentTransactions.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">No wallet activity yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Deposits, order purchases, and refunds will appear here with full balance tracking.
              </p>
              <button
                type="button"
                onClick={() => setDashboardTab('deposit')}
                className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Add Funds
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentTransactions.map((txn) => (
                <div key={txn.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{txn.description}</p>
                    <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                      {txn.id} · {formatDateTime(txn.created_at)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        txn.amount_cents >= 0 ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {txn.amount_cents >= 0 ? `+${formatMoney(txn.amount_cents)}` : formatMoney(txn.amount_cents)}
                    </p>
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      Bal {formatMoney(txn.balance_after_cents)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

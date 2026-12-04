import {useMemo, useState} from 'react';
import {Eye, ListOrdered, RefreshCw, Search, XCircle} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {apiRequest, formatDateTime, formatTimeRemaining} from '../../lib/api';
import type {OrderRecord} from '../../types';

export function MyOrdersView({
  orders,
  loading,
  onOrdersUpdated,
}: {
  orders: OrderRecord[];
  loading: boolean;
  onOrdersUpdated: () => void;
}) {
  const {token, refreshUser, pushToast, setDashboardTab, formatMoney} = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (
        q &&
        !o.id.toLowerCase().includes(q) &&
        !o.service_name.toLowerCase().includes(q) &&
        !o.country_name.toLowerCase().includes(q) &&
        !(o.phone_number || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, search, statusFilter]);

  const handleRefreshOrder = async (orderId: string) => {
    if (!token) return;
    setBusyId(orderId);
    try {
      await apiRequest(`/api/orders/${encodeURIComponent(orderId)}/refresh`, {
        method: 'POST',
        token,
      });
      onOrdersUpdated();
      pushToast('info', 'Order status checked.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to refresh order.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    if (!token) return;
    setBusyId(orderId);
    try {
      await apiRequest(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'POST',
        token,
      });
      await refreshUser();
      onOrdersUpdated();
      setSelectedOrder(null);
      pushToast('success', `Order ${orderId} cancelled and refunded to your wallet.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to cancel order.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Search & Status Filters */}
      <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Order ID, service, or number..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:border-blue-600 focus:bg-white focus:outline-none sm:pl-10 sm:text-sm"
          />
        </div>
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
          {['ALL', 'Active', 'Pending', 'Completed', 'Refunded'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3 ${
                statusFilter === status ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status === 'ALL' ? 'All' : status}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Compact Cards */}
      <div className="space-y-2.5 md:hidden">
        {loading ? (
          Array.from({length: 3}).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-12 text-center">
            <ListOrdered className="mx-auto h-9 w-9 text-slate-300" />
            <p className="mt-2.5 text-sm font-semibold text-slate-700">No orders match your view</p>
            <button
              type="button"
              onClick={() => setDashboardTab('buy')}
              className="mt-4 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
            >
              Buy Virtual Number
            </button>
          </div>
        ) : (
          filtered.map((o) => {
            const eligibleCancel = (o.status === 'Active' || o.status === 'Pending') && !o.otp_code;
            return (
              <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold text-blue-700">{o.id}</p>
                    <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
                      <span className="mr-1.5" aria-hidden="true">
                        {o.country_flag}
                      </span>
                      {o.service_name} · {o.country_name}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                      {formatMoney(o.price_cents)}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-600">{o.status}</p>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-mono font-semibold text-slate-800">
                    {o.phone_number || 'Awaiting Number'}
                  </span>
                  <span className="font-mono font-bold text-blue-700">
                    {o.otp_code ? `OTP: ${o.otp_code}` : formatTimeRemaining(o.expires_at)}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(o)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <Eye className="h-3.5 w-3.5" /> Details
                  </button>
                  {o.status === 'Active' && (
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() => handleRefreshOrder(o.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${busyId === o.id ? 'animate-spin' : ''}`} /> Check OTP
                    </button>
                  )}
                  {eligibleCancel && (
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() => handleCancelOrder(o.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Cancel
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Orders Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3.5">Order ID</th>
                <th className="px-4 py-3.5">Service</th>
                <th className="px-4 py-3.5">Country</th>
                <th className="px-4 py-3.5">Number</th>
                <th className="px-4 py-3.5 text-right">Price</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Purchase Date</th>
                <th className="px-4 py-3.5">Expiry</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({length: 4}).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={9} className="px-4 py-4">
                      <div className="h-4 w-full rounded bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-14 text-center">
                    <ListOrdered className="mx-auto h-10 w-10 text-slate-300" />
                    <p className="mt-3 text-sm font-semibold text-slate-700">No orders match your view</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Orders purchased from Buy Numbers appear here with live verification updates.
                    </p>
                    <button
                      type="button"
                      onClick={() => setDashboardTab('buy')}
                      className="mt-4 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      Buy Virtual Number
                    </button>
                  </td>
                </tr>
              ) : (
                filtered.map((o) => {
                  const eligibleCancel = (o.status === 'Active' || o.status === 'Pending') && !o.otp_code;
                  return (
                    <tr key={o.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {o.id}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-900 whitespace-nowrap">{o.service_name}</td>
                      <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                        <span className="mr-1.5" aria-hidden="true">
                          {o.country_flag}
                        </span>
                        {o.country_name}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-800 whitespace-nowrap">
                        {o.phone_number || 'Awaiting Number'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatMoney(o.price_cents)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="text-xs font-semibold text-slate-800">{o.status}</span>
                        {o.refund_status === 'Refunded' && (
                          <span className="ml-1.5 text-xs text-emerald-700">(Refunded)</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatDateTime(o.created_at)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatTimeRemaining(o.expires_at)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(o)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            title="Order Details"
                            aria-label="Order Details"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {o.status === 'Active' && (
                            <button
                              type="button"
                              disabled={busyId === o.id}
                              onClick={() => handleRefreshOrder(o.id)}
                              className="rounded-lg border border-slate-200 p-1.5 text-blue-700 hover:bg-blue-50"
                              title="Check for SMS"
                              aria-label="Check for SMS"
                            >
                              <RefreshCw className={`h-4 w-4 ${busyId === o.id ? 'animate-spin' : ''}`} />
                            </button>
                          )}
                          {eligibleCancel && (
                            <button
                              type="button"
                              disabled={busyId === o.id}
                              onClick={() => handleCancelOrder(o.id)}
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                              title="Cancel & Refund"
                              aria-label="Cancel and Refund"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-700">{selectedOrder.id}</p>
                <h3 className="mt-1 font-display text-lg font-bold text-slate-950">Order Details</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:mt-5 sm:space-y-3 sm:p-4 sm:text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Service</span>
                <span className="font-semibold text-slate-900">{selectedOrder.service_name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Country</span>
                <span className="font-semibold text-slate-900">
                  {selectedOrder.country_flag} {selectedOrder.country_name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Assigned Number</span>
                <span className="font-mono font-semibold text-slate-900">
                  {selectedOrder.phone_number || 'Not Assigned'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Verification Code</span>
                <span className="font-mono font-bold text-blue-700">
                  {selectedOrder.otp_code || 'Waiting for SMS...'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Price</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatMoney(selectedOrder.price_cents)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Status / Refund</span>
                <span className="font-semibold text-slate-900">
                  {selectedOrder.status} · Refund: {selectedOrder.refund_status}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Purchased</span>
                <span className="font-mono text-xs text-slate-700">{formatDateTime(selectedOrder.created_at)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Expiry</span>
                <span className="font-mono text-xs text-slate-700">{formatDateTime(selectedOrder.expires_at)}</span>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-3">
              {(selectedOrder.status === 'Active' || selectedOrder.status === 'Pending') && !selectedOrder.otp_code && (
                <button
                  type="button"
                  onClick={() => handleCancelOrder(selectedOrder.id)}
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  Cancel & Refund
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-xl bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

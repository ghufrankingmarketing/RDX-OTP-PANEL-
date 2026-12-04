import {useEffect, useMemo, useState} from 'react';
import {AlertCircle, Info, Loader2, Search, Smartphone} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {apiRequest} from '../../lib/api';
import type {InventoryItem, OrderRecord} from '../../types';

export function BuyNumbersView({onOrderCreated}: {onOrderCreated: () => void}) {
  const {bootstrap, preselectedInventoryId, token, user, refreshUser, setDashboardTab, pushToast, formatMoney} = useApp();
  const [countrySearch, setCountrySearch] = useState('');
  const [selectedCountryId, setSelectedCountryId] = useState<number | 'ALL'>('ALL');
  const [serviceSearch, setServiceSearch] = useState('');
  const [confirmItem, setConfirmItem] = useState<InventoryItem | null>(null);
  const [purchasing, setPurchasing] = useState(false);

  const countries = bootstrap?.countries || [];
  const inventory = bootstrap?.inventory || [];
  const smsConnected = bootstrap?.providersConfigured.sms ?? false;

  useEffect(() => {
    if (preselectedInventoryId && inventory.length > 0) {
      const found = inventory.find((i) => i.id === preselectedInventoryId);
      if (found && found.stock > 0) {
        setSelectedCountryId(found.country_id);
        setConfirmItem(found);
      }
    }
  }, [preselectedInventoryId, inventory]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q));
  }, [countries, countrySearch]);

  const filteredInventory = useMemo(() => {
    const sq = serviceSearch.trim().toLowerCase();
    return inventory.filter((item) => {
      if (selectedCountryId !== 'ALL' && item.country_id !== selectedCountryId) return false;
      if (sq && !item.service_name.toLowerCase().includes(sq) && !item.country_name.toLowerCase().includes(sq)) {
        return false;
      }
      return true;
    });
  }, [inventory, selectedCountryId, serviceSearch]);

  const handleConfirmPurchase = async () => {
    if (!confirmItem || !token) return;
    setPurchasing(true);
    try {
      const res = await apiRequest<{order: OrderRecord}>('/api/orders', {
        method: 'POST',
        token,
        body: {inventoryId: confirmItem.id},
      });
      await refreshUser();
      onOrderCreated();
      setConfirmItem(null);
      pushToast('success', `Order ${res.order.id} created! Number: ${res.order.phone_number || 'Pending'}`);
      setDashboardTab('orders');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to complete purchase.');
    } finally {
      setPurchasing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Provider Connectivity Transparency Notice */}
      {!smsConnected && (
        <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-950">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
          <div>
            <p className="font-semibold">Authorized SMS Provider Connection</p>
            <p className="mt-0.5 text-xs leading-relaxed text-blue-900">
              Live virtual numbers are provisioned exclusively through authorized SMS provider APIs. Connect{' '}
              <code className="font-mono font-semibold">SMS_PROVIDER_BASE_URL</code> and{' '}
              <code className="font-mono font-semibold">SMS_PROVIDER_API_KEY</code> in server environment variables to
              activate live number issuance. We never generate fake numbers or mock OTPs.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Step 1: Country List */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-4">
          <h2 className="font-display text-sm font-bold text-slate-900">1. Select Country</h2>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={countrySearch}
              onChange={(e) => setCountrySearch(e.target.value)}
              placeholder="Search country..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="mt-3 max-h-[420px] space-y-1 overflow-y-auto pr-1">
            <button
              type="button"
              onClick={() => setSelectedCountryId('ALL')}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                selectedCountryId === 'ALL' ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>All Countries</span>
              <span className="font-mono text-xs tabular-nums">{countries.length}</span>
            </button>

            {filteredCountries.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCountryId(c.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  selectedCountryId === c.id ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <span aria-hidden="true">{c.flag}</span>
                  <span className="truncate">{c.name}</span>
                </span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    selectedCountryId === c.id ? 'text-blue-100' : 'text-slate-400'
                  }`}
                >
                  {c.dial_code}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Step 2: Services & Inventory */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="font-display text-sm font-bold text-slate-900">2. Select Platform & Inventory</h2>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
                placeholder="Search service..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {filteredInventory.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Smartphone className="h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">No services found</p>
              <p className="mt-1 text-xs text-slate-500">Try clearing your search or selecting another country.</p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {filteredInventory.map((item) => {
                const available = item.stock > 0 && item.provider_supported === 1;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xl" aria-hidden="true">
                        {item.country_flag}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {item.service_name} · {item.country_name}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {available ? `${item.stock} numbers in stock` : 'Currently Unavailable'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <span className="font-mono text-sm font-bold text-slate-950 tabular-nums">
                        {formatMoney(item.price_cents)}
                      </span>
                      <button
                        type="button"
                        disabled={!available}
                        onClick={() => setConfirmItem(item)}
                        className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                      >
                        {available ? 'Purchase' : 'Unavailable'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Purchase Confirmation Modal */}
      {confirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-slate-950">Confirm Number Order</h3>
            <p className="mt-1 text-xs text-slate-500">Review service details and wallet balance before confirming.</p>

            <div className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Country</span>
                <span className="font-semibold text-slate-900">
                  {confirmItem.country_flag} {confirmItem.country_name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Service</span>
                <span className="font-semibold text-slate-900">{confirmItem.service_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Order Price</span>
                <span className="font-mono font-bold text-slate-950 tabular-nums">
                  {formatMoney(confirmItem.price_cents)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2.5">
                <span className="text-slate-500">Your Wallet Balance</span>
                <span className="font-mono font-semibold text-blue-700 tabular-nums">
                  {formatMoney(user?.wallet_balance_cents || 0)}
                </span>
              </div>
            </div>

            {(user?.wallet_balance_cents || 0) < confirmItem.price_cents && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-semibold">Insufficient Wallet Balance</p>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmItem(null);
                      setDashboardTab('deposit');
                    }}
                    className="mt-1 font-semibold text-blue-700 underline"
                  >
                    Go to Deposit →
                  </button>
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={purchasing || (user?.wallet_balance_cents || 0) < confirmItem.price_cents}
                onClick={handleConfirmPurchase}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {purchasing && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{purchasing ? 'Provisioning...' : 'Confirm Purchase'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

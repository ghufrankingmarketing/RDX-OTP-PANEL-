import {useMemo, useState} from 'react';
import {Search, ArrowRight, Mail} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {formatUsd} from '../../lib/api';

export function PricingPage() {
  const {bootstrap, bootstrapLoading, navigate, user} = useApp();
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available'>('all');

  const countries = bootstrap?.countries || [];
  const inventory = bootstrap?.inventory || [];
  const domains = bootstrap?.tempmailDomains || [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((row) => {
      if (countryFilter !== 'ALL' && row.country_code !== countryFilter) return false;
      if (availabilityFilter === 'available' && (row.stock <= 0 || !row.provider_supported)) return false;
      if (
        q &&
        !row.service_name.toLowerCase().includes(q) &&
        !row.country_name.toLowerCase().includes(q) &&
        !row.country_code.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [inventory, search, countryFilter, availabilityFilter]);

  const handlePurchase = (inventoryId: number) => {
    if (user) {
      navigate('/dashboard', {tab: 'buy', inventoryId});
    } else {
      navigate('/register');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold text-blue-700">Transparent Pricing</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          Live Service & Country Pricing
        </h1>
        <p className="mt-3 text-base text-slate-600">
          All rates synchronize automatically with admin-managed catalog settings. Pay only for active verification
          orders from your wallet balance.
        </p>
      </div>

      {/* Filters */}
      <div className="mt-8 grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search service or country..."
            aria-label="Search pricing catalog"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            aria-label="Filter by country"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          >
            <option value="ALL">All Countries ({countries.length})</option>
            {countries.map((c) => (
              <option key={c.id} value={c.code}>
                {c.flag} {c.name} ({c.dial_code})
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 sm:col-span-3">
          <button
            type="button"
            onClick={() => setAvailabilityFilter('all')}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
              availabilityFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            All Routes
          </button>
          <button
            type="button"
            onClick={() => setAvailabilityFilter('available')}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
              availabilityFilter === 'available' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            In Stock
          </button>
        </div>
      </div>

      {/* Virtual Numbers Pricing Table */}
      <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3.5">Service</th>
                <th className="px-5 py-3.5">Country</th>
                <th className="px-5 py-3.5">Availability</th>
                <th className="px-5 py-3.5 text-right">Stock</th>
                <th className="px-5 py-3.5 text-right">Price</th>
                <th className="px-5 py-3.5 text-right">Purchase</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bootstrapLoading ? (
                Array.from({length: 6}).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-5 py-4"><div className="h-4 w-28 rounded bg-slate-200" /></td>
                    <td className="px-5 py-4"><div className="h-4 w-32 rounded bg-slate-200" /></td>
                    <td className="px-5 py-4"><div className="h-4 w-20 rounded bg-slate-200" /></td>
                    <td className="px-5 py-4 text-right"><div className="ml-auto h-4 w-10 rounded bg-slate-200" /></td>
                    <td className="px-5 py-4 text-right"><div className="ml-auto h-4 w-14 rounded bg-slate-200" /></td>
                    <td className="px-5 py-4 text-right"><div className="ml-auto h-8 w-20 rounded bg-slate-200" /></td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                    No pricing entries match your selected filters.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => {
                  const available = row.stock > 0 && row.provider_supported === 1;
                  return (
                    <tr key={row.id} className="transition-colors hover:bg-blue-50/30">
                      <td className="px-5 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                        {row.service_name}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 whitespace-nowrap">
                        <span className="mr-2" aria-hidden="true">
                          {row.country_flag}
                        </span>
                        {row.country_name}
                        <span className="ml-1.5 font-mono text-xs text-slate-400">{row.dial_code}</span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {available ? (
                          <span className="text-xs font-semibold text-emerald-700">Available</span>
                        ) : (
                          <span className="text-xs font-semibold text-slate-500">Currently Unavailable</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {available ? row.stock : 0}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatUsd(row.price_cents)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!available}
                          onClick={() => handlePurchase(row.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                        >
                          <span>{available ? 'Purchase' : 'Unavailable'}</span>
                          {available && <ArrowRight className="h-3.5 w-3.5" />}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Temp Mail Domains Pricing */}
      {domains.length > 0 && (
        <div className="mt-14">
          <div className="flex items-center gap-2.5">
            <Mail className="h-5 w-5 text-blue-700" />
            <h2 className="font-display text-2xl font-bold text-slate-950">Temporary Email Domains</h2>
          </div>
          <p className="mt-1.5 text-sm text-slate-600">
            Admin-approved disposable email domains with automatic expiry controls.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {domains.map((d) => (
              <div
                key={d.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <p className="font-mono text-base font-semibold text-slate-900">@{d.domain}</p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    Active Window: {d.ttl_minutes} minutes
                  </p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="font-mono text-lg font-bold text-blue-700 tabular-nums">
                    {d.price_cents === 0 ? 'Free' : formatUsd(d.price_cents)}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(user ? '/dashboard' : '/register', {tab: 'tempmail'})}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-700 hover:text-white"
                  >
                    Create Inbox
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

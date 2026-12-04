import {useMemo, useState} from 'react';
import {Search, ArrowRight, Mail} from 'lucide-react';
import {useApp} from '../../context/AppContext';

export function PricingPage() {
  const {bootstrap, bootstrapLoading, navigate, user, formatMoney} = useApp();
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
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold text-blue-700 sm:text-sm">Transparent Pricing</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          Live Service & Country Pricing
        </h1>
        <p className="mt-2 text-xs text-slate-600 sm:text-base">
          All rates synchronize automatically with live catalog settings.
        </p>
      </div>

      {/* Filters */}
      <div className="mt-5 grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 sm:mt-8 sm:grid-cols-12 sm:gap-4 sm:p-4">
        <div className="relative sm:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search service or country..."
            aria-label="Search pricing catalog"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none sm:py-2.5 sm:pl-10 sm:text-sm"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            aria-label="Filter by country"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none sm:px-3.5 sm:py-2.5 sm:text-sm"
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
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors sm:py-2 ${
              availabilityFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            All Routes
          </button>
          <button
            type="button"
            onClick={() => setAvailabilityFilter('available')}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors sm:py-2 ${
              availabilityFilter === 'available' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            In Stock
          </button>
        </div>
      </div>

      {/* Mobile Compact Cards */}
      <div className="mt-4 space-y-2.5 md:hidden">
        {bootstrapLoading ? (
          Array.from({length: 5}).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            No pricing entries match your selected filters.
          </div>
        ) : (
          filtered.map((row) => {
            const available = row.stock > 0 && row.provider_supported === 1;
            return (
              <div
                key={row.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    <span className="mr-1.5" aria-hidden="true">
                      {row.country_flag}
                    </span>
                    {row.service_name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {row.country_name} ·{' '}
                    <span className={available ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
                      {available ? `${row.stock} in stock` : 'Unavailable'}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                    {formatMoney(row.price_cents)}
                  </span>
                  <button
                    type="button"
                    disabled={!available}
                    onClick={() => handlePurchase(row.id)}
                    className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    {available ? 'Buy' : 'N/A'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Pricing Table */}
      <div className="mt-6 hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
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
                        {formatMoney(row.price_cents)}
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
        <div className="mt-10 sm:mt-14">
          <div className="flex items-center gap-2">
            <Mail className="h-4.5 w-4.5 text-blue-700 sm:h-5 sm:w-5" />
            <h2 className="font-display text-lg font-bold text-slate-950 sm:text-2xl">Temporary Email Domains</h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Disposable email domains with automatic expiry controls.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {domains.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:flex-col sm:items-stretch sm:justify-between sm:p-5"
              >
                <div>
                  <p className="font-mono text-sm font-semibold text-slate-900 sm:text-base">@{d.domain}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums sm:text-xs">
                    Active Window: {d.ttl_minutes} min
                  </p>
                </div>
                <div className="flex items-center gap-3 sm:mt-5 sm:justify-between sm:border-t sm:border-slate-100 sm:pt-4">
                  <span className="font-mono text-sm font-bold text-blue-700 tabular-nums sm:text-lg">
                    {d.price_cents === 0 ? 'Free' : formatMoney(d.price_cents)}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(user ? '/dashboard' : '/register', {tab: 'tempmail'})}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-700 hover:text-white"
                  >
                    Create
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

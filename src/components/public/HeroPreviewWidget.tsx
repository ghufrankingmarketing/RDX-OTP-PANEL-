import {useState} from 'react';
import {Smartphone, Mail, Wallet, ShieldCheck, ArrowUpRight} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {formatUsd} from '../../lib/api';

export function HeroPreviewWidget() {
  const {bootstrap, navigate, user} = useApp();
  const [activeTab, setActiveTab] = useState<'numbers' | 'tempmail' | 'wallet'>('numbers');

  const previewRoutes = (bootstrap?.inventory || []).slice(0, 4);
  const domains = (bootstrap?.tempmailDomains || []).slice(0, 3);
  const methods = (bootstrap?.paymentMethods || []).slice(0, 3);

  return (
    <div className="relative w-full rounded-2xl border border-slate-800/80 bg-[#0A1628] p-4 text-white shadow-2xl sm:p-5">
      {/* Subtle architectural top bar */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600/20 text-blue-400">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span className="font-display text-sm font-semibold tracking-tight text-white">
            RDX Customer Console
          </span>
        </div>
        <span className="text-xs font-medium text-blue-300">Live Inventory Sync</span>
      </div>

      {/* Interactive Module Switcher */}
      <div className="mt-3.5 flex items-center gap-1 rounded-lg bg-slate-900/90 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('numbers')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap ${
            activeTab === 'numbers'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
          <span>Virtual Numbers</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tempmail')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap ${
            activeTab === 'tempmail'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Mail className="h-3.5 w-3.5 shrink-0" />
          <span>Temp Mail</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('wallet')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap ${
            activeTab === 'wallet'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Wallet className="h-3.5 w-3.5 shrink-0" />
          <span>Wallet</span>
        </button>
      </div>

      {/* Panel Content — Real Database Data */}
      <div className="mt-4 min-h-[240px]">
        {activeTab === 'numbers' && (
          <div className="divide-y divide-slate-800/80">
            {previewRoutes.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">Loading active routes...</p>
            ) : (
              previewRoutes.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="text-xl leading-none" aria-hidden="true">
                      {item.country_flag}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">
                        {item.service_name} · {item.country_name}
                      </p>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {item.stock > 0 ? `${item.stock} available` : 'Currently Unavailable'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-semibold text-blue-300 tabular-nums">
                      {formatUsd(item.price_cents)}
                    </span>
                    <button
                      type="button"
                      disabled={item.stock <= 0}
                      onClick={() =>
                        user
                          ? navigate('/dashboard', {tab: 'buy', inventoryId: item.id})
                          : navigate('/register')
                      }
                      className="rounded-md bg-blue-600/20 px-2.5 py-1.5 text-xs font-semibold text-blue-300 transition-colors hover:bg-blue-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Select
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'tempmail' && (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-400">
              Admin-enabled disposable domains synced from platform inventory:
            </p>
            {domains.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3.5 py-2.5"
              >
                <div>
                  <p className="font-mono text-sm font-medium text-white">@{d.domain}</p>
                  <p className="text-xs text-slate-400 tabular-nums">TTL {d.ttl_minutes} min</p>
                </div>
                <span className="font-mono text-xs font-semibold text-blue-300 tabular-nums">
                  {d.price_cents === 0 ? 'Free' : formatUsd(d.price_cents)}
                </span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'wallet' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs text-slate-400">Supported Deposit Methods</p>
              <p className="mt-1 font-display text-lg font-bold text-white tabular-nums">
                {methods.length} Verified Channels
              </p>
            </div>
            <div className="space-y-2">
              {methods.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800/80 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-slate-200">{m.name}</span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    Min {formatUsd(m.min_amount_cents)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Console Action Footer */}
      <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3.5 text-xs">
        <span className="text-slate-400">
          {bootstrap?.countries.length || 0} countries · {bootstrap?.services.length || 0} services
        </span>
        <button
          type="button"
          onClick={() => navigate(user ? '/dashboard' : '/register')}
          className="inline-flex items-center gap-1 font-semibold text-blue-400 transition-colors hover:text-blue-300"
        >
          <span>{user ? 'Go to Dashboard' : 'Create Account'}</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

import React, {useState} from 'react';
import {
  ArrowLeftRight,
  Bell,
  CreditCard,
  Headphones,
  Home,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Mail,
  Menu,
  Shield,
  Smartphone,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {useApp, type DashboardTab} from '../../context/AppContext';
import {BrandMark} from '../common/BrandMark';
import {LocaleCurrencySelector} from '../common/LocaleCurrencySelector';

const SIDEBAR_ITEMS: Array<{id: DashboardTab; label: string; icon: React.ComponentType<{className?: string}>}> = [
  {id: 'overview', label: 'Overview', icon: LayoutDashboard},
  {id: 'buy', label: 'Buy Numbers', icon: Smartphone},
  {id: 'tempmail', label: 'Temp Mail', icon: Mail},
  {id: 'orders', label: 'My Orders', icon: ListOrdered},
  {id: 'wallet', label: 'Wallet', icon: Wallet},
  {id: 'deposit', label: 'Deposit', icon: CreditCard},
  {id: 'transactions', label: 'Transactions', icon: ArrowLeftRight},
  {id: 'tickets', label: 'Support Tickets', icon: Headphones},
  {id: 'notifications', label: 'Notifications', icon: Bell},
  {id: 'profile', label: 'Profile', icon: User},
  {id: 'security', label: 'Security', icon: Shield},
];

const MOBILE_BOTTOM_TABS: Array<{id: DashboardTab; label: string; icon: React.ComponentType<{className?: string}>}> = [
  {id: 'overview', label: 'Home', icon: LayoutDashboard},
  {id: 'buy', label: 'Buy', icon: Smartphone},
  {id: 'tempmail', label: 'Mail', icon: Mail},
  {id: 'orders', label: 'Orders', icon: ListOrdered},
  {id: 'deposit', label: 'Deposit', icon: CreditCard},
];

export function DashboardShell({
  unreadCount,
  children,
}: {
  unreadCount: number;
  children: React.ReactNode;
}) {
  const {user, dashboardTab, setDashboardTab, navigate, logout, bootstrap, formatMoney} = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeItem = SIDEBAR_ITEMS.find((i) => i.id === dashboardTab) || SIDEBAR_ITEMS[0];
  const brandName = bootstrap?.settings.brand_name || 'RDX OTP PANEL';
  const tagline = bootstrap?.settings.tagline || 'Your Digital Growth Partner.';

  const handleSelect = (tab: DashboardTab) => {
    setDashboardTab(tab);
    setSidebarOpen(false);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#081224] text-slate-300">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4 sm:px-5">
        <button type="button" onClick={() => navigate('/')} className="min-w-0 text-left focus:outline-none">
          <BrandMark name={brandName} tagline={tagline} logoUrl={bootstrap?.settings.logo_url} lightText />
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-slate-800/80 px-4 py-3.5 sm:px-5 sm:py-4">
        <p className="truncate text-sm font-semibold text-white">{user?.full_name}</p>
        <p className="truncate text-xs text-slate-400">@{user?.username}</p>
        <div className="mt-2.5 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2">
          <span className="text-xs text-slate-400">Wallet</span>
          <span className="font-mono text-sm font-bold text-blue-300 tabular-nums">
            {formatMoney(user?.wallet_balance_cents || 0)}
          </span>
        </div>
        <div className="mt-2.5 flex justify-end lg:hidden">
          <LocaleCurrencySelector dark />
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="Dashboard Navigation">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = dashboardTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                active
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span className="whitespace-nowrap">{item.label}</span>
              </span>
              {item.id === 'notifications' && unreadCount > 0 && (
                <span className="font-mono text-xs font-semibold text-blue-200 tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-slate-800 p-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white"
        >
          <Home className="h-4.5 w-4.5 shrink-0" />
          <span>Public Website</span>
        </button>
        <button
          type="button"
          onClick={logout}
          className="flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-red-300 transition-colors hover:bg-red-950/50 hover:text-red-200"
        >
          <LogOut className="h-4.5 w-4.5 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:block">{SidebarContent}</aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw]">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:h-16 sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="Open dashboard menu"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="min-w-0">
              <p className="hidden text-[11px] text-slate-500 sm:block">
                {brandName} · {tagline}
              </p>
              <h1 className="truncate font-display text-sm font-bold text-slate-900 sm:text-lg">
                {activeItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="hidden md:block">
              <LocaleCurrencySelector />
            </div>
            <button
              type="button"
              onClick={() => setDashboardTab('deposit')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-800 transition-colors hover:bg-blue-100 sm:px-3 sm:text-xs whitespace-nowrap"
            >
              <span className="hidden sm:inline">Balance:</span>
              <span className="font-mono tabular-nums">{formatMoney(user?.wallet_balance_cents || 0)}</span>
            </button>
            <button
              type="button"
              onClick={() => setDashboardTab('notifications')}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-700 px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setDashboardTab('buy')}
              className="hidden rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 sm:inline-block whitespace-nowrap"
            >
              Buy Number
            </button>
          </div>
        </header>

        <main className="flex-1 p-3.5 pb-20 sm:p-6 lg:p-8 lg:pb-8">{children}</main>
      </div>

      {/* Mobile Bottom Dashboard Quick Navigation */}
      <nav
        aria-label="Mobile dashboard navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
      >
        {MOBILE_BOTTOM_TABS.map((item) => {
          const Icon = item.icon;
          const active = dashboardTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold ${
                active ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

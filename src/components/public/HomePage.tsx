import {useMemo, useState} from 'react';
import {motion} from 'motion/react';
import {
  ArrowRight,
  ChevronDown,
  Headphones,
  KeyRound,
  ListChecks,
  Mail,
  MessageCircle,
  Search,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {HeroPreviewWidget} from './HeroPreviewWidget';

const FAQ_PREVIEW_ITEMS = [
  {
    q: 'What is RDX OTP PANEL?',
    a: 'RDX OTP PANEL, built by GHUFRAN KING DIGITAL, is a unified verification platform for virtual SMS numbers, temporary email inboxes, and secure wallet management.',
  },
  {
    q: 'How do I add funds to my wallet?',
    a: 'Open Deposit in your dashboard, choose an enabled payment method or Instant Auto-Pay, and complete your transfer to fund your wallet balance.',
  },
  {
    q: 'How do I purchase & track a service?',
    a: 'Pick any supported country and app with available stock in Buy Numbers or Pricing. Your assigned number and incoming OTP code appear in My Orders.',
  },
  {
    q: 'How do refunds & support work?',
    a: 'Eligible orders without a received SMS code can be cancelled before expiry for an automatic wallet refund. Support tickets and WhatsApp (+92 311 3106280) are open daily.',
  },
];

export function HomePage() {
  const {bootstrap, bootstrapLoading, navigate, user, t, formatMoney} = useApp();
  const [countrySearch, setCountrySearch] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>('ALL');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [diagramError, setDiagramError] = useState(false);

  const countries = bootstrap?.countries || [];
  const services = bootstrap?.services || [];
  const inventory = bootstrap?.inventory || [];
  const settings = bootstrap?.settings;
  const brandName = settings?.brand_name || 'RDX OTP PANEL';
  const agencyName = settings?.agency_name || 'GHUFRAN KING DIGITAL';
  const tagline = settings?.tagline || 'Your Digital Growth Partner.';
  const hasEnabledServices = services.length > 0;
  const hasTempMail = (bootstrap?.tempmailDomains || []).length > 0;
  const hasPayments = (bootstrap?.paymentMethods || []).length > 0;

  const serviceCards = useMemo(() => {
    const cards = [
      {
        id: 'virtual-sms',
        title: 'Virtual SMS Numbers',
        description: 'International numbers by country & app with live stock and clear pricing.',
        icon: Smartphone,
        enabled: hasEnabledServices,
        action: () => navigate(user ? '/dashboard' : '/#explorer', {tab: 'buy'}),
      },
      {
        id: 'temp-email',
        title: 'Temporary Email',
        description: 'Private disposable inboxes on verified domains with expiry control.',
        icon: Mail,
        enabled: hasTempMail,
        action: () => navigate(user ? '/dashboard' : '/register', {tab: 'tempmail'}),
      },
      {
        id: 'otp-verification',
        title: 'OTP Verification',
        description: 'Receive verification codes in your protected order workspace cleanly.',
        icon: KeyRound,
        enabled: hasEnabledServices,
        action: () => navigate(user ? '/dashboard' : '/pricing', {tab: 'orders'}),
      },
      {
        id: 'order-management',
        title: 'Order Management',
        description: 'Track active timers, completed codes, and instant eligible refunds.',
        icon: ListChecks,
        enabled: true,
        action: () => navigate(user ? '/dashboard' : '/login', {tab: 'orders'}),
      },
      {
        id: 'account-wallet',
        title: 'Account Wallet',
        description: 'Top up via verified local/crypto channels with full transaction logs.',
        icon: Wallet,
        enabled: hasPayments,
        action: () => navigate(user ? '/dashboard' : '/register', {tab: 'wallet'}),
      },
      {
        id: 'customer-support',
        title: 'Customer Support',
        description: 'In-app support tickets and direct WhatsApp assistance anytime.',
        icon: Headphones,
        enabled: true,
        action: () => navigate(user ? '/dashboard' : '/contact', {tab: 'tickets'}),
      },
    ];
    return cards.filter((c) => c.enabled);
  }, [hasEnabledServices, hasTempMail, hasPayments, navigate, user]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.dial_code.toLowerCase().includes(q),
    );
  }, [countries, countrySearch]);

  const filteredInventory = useMemo(() => {
    const cQuery = countrySearch.trim().toLowerCase();
    const sQuery = serviceSearch.trim().toLowerCase();
    return inventory.filter((item) => {
      if (selectedCountryCode !== 'ALL' && item.country_code !== selectedCountryCode) return false;
      if (
        cQuery &&
        !item.country_name.toLowerCase().includes(cQuery) &&
        !item.country_code.toLowerCase().includes(cQuery)
      ) {
        return false;
      }
      if (sQuery && !item.service_name.toLowerCase().includes(sQuery)) return false;
      return true;
    });
  }, [inventory, selectedCountryCode, countrySearch, serviceSearch]);

  const handleBuyClick = (inventoryId: number) => {
    if (user) {
      navigate('/dashboard', {tab: 'buy', inventoryId});
    } else {
      navigate('/register');
    }
  };

  return (
    <div>
      {/* 1. COMPACT MOBILE / DESKTOP HERO SECTION */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-blue-50/80 via-white to-slate-50">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top_right,_rgba(37,99,235,0.12),_transparent_55%)]" />
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-7 px-4 py-7 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-16">
          <motion.div
            initial={{opacity: 0, y: 10}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.3}}
            className="lg:col-span-6"
          >
            <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-blue-200 bg-blue-50/80 px-2.5 py-1 text-[11px] font-semibold text-blue-800 sm:text-xs">
              <span>{brandName}</span>
              <span aria-hidden="true">·</span>
              <span>{tagline}</span>
            </div>

            <h1 className="mt-3 font-display text-2xl font-extrabold leading-tight tracking-tight text-slate-950 sm:mt-4 sm:text-4xl lg:text-5xl lg:leading-[1.08]">
              {t.heroTitle}
            </h1>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-600 sm:mt-4 sm:text-base lg:text-lg">
              {t.heroSubtitle}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-7 sm:flex sm:flex-wrap sm:items-center sm:gap-3.5">
              <button
                type="button"
                onClick={() => navigate(user ? '/dashboard' : '/register')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-150 hover:bg-blue-800 sm:px-6 sm:py-3 sm:text-sm whitespace-nowrap"
              >
                <span>{user ? t.openDashboard : t.getStarted}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/#services')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors duration-150 hover:border-blue-300 hover:bg-blue-50/50 sm:px-6 sm:py-3 sm:text-sm whitespace-nowrap"
              >
                <span>{t.exploreServices}</span>
              </button>
            </div>

            {/* Quiet factual summary row */}
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200/80 pt-4 text-[11px] font-medium text-slate-500 sm:mt-7 sm:gap-x-6 sm:pt-5 sm:text-xs">
              <span className="tabular-nums">{countries.length} Countries</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{services.length} Platforms</span>
              <span aria-hidden="true">·</span>
              <span>{agencyName}</span>
            </div>
          </motion.div>

          <motion.div
            initial={{opacity: 0, y: 12}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.35, delay: 0.05}}
            className="lg:col-span-6"
          >
            <HeroPreviewWidget />
          </motion.div>
        </div>
      </section>

      {/* 2. SERVICES SECTION (Compact 2-column grid on mobile, 3-column on desktop) */}
      <section id="services" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-blue-700 sm:text-sm">Platform Capabilities</p>
          <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            {t.servicesHeading}
          </h2>
          <p className="mt-1.5 text-xs text-slate-600 sm:mt-2 sm:text-base">
            Connected directly to your account wallet, order ledger, and live inventory.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-3 lg:gap-6">
          {serviceCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 transition-all duration-150 hover:border-blue-300 sm:p-6"
              >
                <div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700 transition-colors group-hover:bg-blue-700 group-hover:text-white sm:h-11 sm:w-11">
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <h3 className="mt-3 font-display text-sm font-bold text-slate-900 sm:mt-4 sm:text-lg">
                    {card.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-600 sm:mt-2 sm:line-clamp-none sm:text-sm">
                    {card.description}
                  </p>
                </div>

                <div className="mt-3 border-t border-slate-100 pt-2.5 sm:mt-5 sm:pt-4">
                  <button
                    type="button"
                    onClick={card.action}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 transition-colors hover:text-blue-900 sm:text-sm"
                  >
                    <span>Explore</span>
                    <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. COUNTRY & SERVICE EXPLORER (Mobile Card List + Desktop Table) */}
      <section id="explorer" className="border-y border-slate-200 bg-white py-8 sm:py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-2 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold text-blue-700 sm:text-sm">Live Catalog Explorer</p>
              <h2 className="mt-0.5 font-display text-xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                {t.explorerHeading}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/pricing')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 sm:text-sm whitespace-nowrap shrink-0"
            >
              <span>View Full Pricing</span>
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>

          {/* Search Inputs */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:mt-6 sm:grid-cols-2 sm:gap-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder="Search countries..."
                aria-label="Search countries"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none sm:py-2.5 sm:pl-10 sm:text-sm"
              />
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
                placeholder="Search services (WhatsApp, Telegram...)"
                aria-label="Search services"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none sm:py-2.5 sm:pl-10 sm:text-sm"
              />
            </div>
          </div>

          {/* Horizontal Swipeable Country Strip on Mobile, Wrapped on Desktop */}
          <div className="no-scrollbar mt-3 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:mt-4 sm:flex-wrap sm:gap-2">
            <button
              type="button"
              onClick={() => setSelectedCountryCode('ALL')}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedCountryCode === 'ALL'
                  ? 'bg-blue-700 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              All ({countries.length})
            </button>
            {filteredCountries.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCountryCode(c.code)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedCountryCode === c.code
                    ? 'bg-blue-700 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span aria-hidden="true">{c.flag}</span>
                <span>{c.name}</span>
              </button>
            ))}
          </div>

          {/* Mobile Compact Cards (no horizontal table scrolling) */}
          <div className="mt-4 space-y-2.5 md:hidden">
            {bootstrapLoading ? (
              Array.from({length: 4}).map((_, i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
              ))
            ) : filteredInventory.length === 0 ? (
              <div className="rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                No matching countries or services found.
              </div>
            ) : (
              filteredInventory.slice(0, 6).map((row) => {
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
                          {available ? `${row.stock} in stock` : 'Currently Unavailable'}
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
                        onClick={() => handleBuyClick(row.id)}
                        className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white disabled:bg-slate-200 disabled:text-slate-500"
                      >
                        {available ? 'Buy' : 'N/A'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
            {filteredInventory.length > 6 && (
              <button
                type="button"
                onClick={() => navigate('/pricing')}
                className="flex w-full items-center justify-center gap-1 rounded-xl border border-blue-200 bg-blue-50/70 py-2.5 text-xs font-semibold text-blue-700"
              >
                <span>View All {filteredInventory.length} Routes in Pricing</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Desktop Inventory Table */}
          <div className="mt-6 hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3.5">Country</th>
                    <th className="px-4 py-3.5">Service</th>
                    <th className="px-4 py-3.5">Availability</th>
                    <th className="px-4 py-3.5 text-right">Stock</th>
                    <th className="px-4 py-3.5 text-right">Price</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bootstrapLoading ? (
                    Array.from({length: 5}).map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td className="px-4 py-3.5"><div className="h-4 w-28 rounded bg-slate-200" /></td>
                        <td className="px-4 py-3.5"><div className="h-4 w-24 rounded bg-slate-200" /></td>
                        <td className="px-4 py-3.5"><div className="h-4 w-20 rounded bg-slate-200" /></td>
                        <td className="px-4 py-3.5 text-right"><div className="ml-auto h-4 w-10 rounded bg-slate-200" /></td>
                        <td className="px-4 py-3.5 text-right"><div className="ml-auto h-4 w-14 rounded bg-slate-200" /></td>
                        <td className="px-4 py-3.5 text-right"><div className="ml-auto h-8 w-16 rounded bg-slate-200" /></td>
                      </tr>
                    ))
                  ) : filteredInventory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                        No matching countries or services found. Clear your search filters to view all routes.
                      </td>
                    </tr>
                  ) : (
                    filteredInventory.slice(0, 12).map((row) => {
                      const available = row.stock > 0 && row.provider_supported === 1;
                      return (
                        <tr key={row.id} className="transition-colors hover:bg-blue-50/30">
                          <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                            <span className="mr-2" aria-hidden="true">
                              {row.country_flag}
                            </span>
                            <span>{row.country_name}</span>
                            <span className="ml-2 font-mono text-xs text-slate-400">{row.dial_code}</span>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap">
                            {row.service_name}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {available ? (
                              <span className="text-xs font-semibold text-emerald-700">Available</span>
                            ) : (
                              <span className="text-xs font-semibold text-slate-500">Currently Unavailable</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                            {available ? row.stock : 0}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {formatMoney(row.price_cents)}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={!available}
                              onClick={() => handleBuyClick(row.id)}
                              className="rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                            >
                              {available ? 'Buy' : 'Unavailable'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {filteredInventory.length > 12 && (
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                <span className="tabular-nums">Showing 12 of {filteredInventory.length} matching routes</span>
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  className="font-semibold text-blue-700 hover:text-blue-900"
                >
                  Open Full Pricing Catalog →
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. HOW IT WORKS (Compact 2x2 on Mobile, Split Visual on Desktop) */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold text-blue-700 sm:text-sm">Simple Workflow</p>
            <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              {t.howItWorksHeading}
            </h2>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-1 sm:gap-0 sm:space-y-4">
              {[
                {
                  num: '01.',
                  title: 'Create Account',
                  desc: 'Sign up with Google or Email in seconds.',
                },
                {
                  num: '02.',
                  title: 'Add Funds',
                  desc: 'Deposit via EasyPaisa, USDT, Bank, or Auto-Pay.',
                },
                {
                  num: '03.',
                  title: 'Select Service',
                  desc: 'Pick country & app or Temp Mail domain.',
                },
                {
                  num: '04.',
                  title: 'Receive OTP',
                  desc: 'Read verification code or cancel for refund.',
                },
              ].map((step) => (
                <div
                  key={step.num}
                  className="rounded-xl border border-slate-200 bg-white p-3 sm:flex sm:items-start sm:gap-4 sm:rounded-none sm:border-0 sm:border-b sm:border-slate-200/80 sm:bg-transparent sm:p-0 sm:pb-4 sm:last:border-b-0 sm:last:pb-0"
                >
                  <span className="font-mono text-xs font-bold text-blue-700 tabular-nums sm:pt-0.5 sm:text-sm">
                    {step.num}
                  </span>
                  <div className="mt-1 sm:mt-0">
                    <h3 className="font-display text-xs font-bold text-slate-900 sm:text-base">{step.title}</h3>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-600 sm:mt-1 sm:text-sm">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="hidden lg:col-span-6 lg:block">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3">
              {!diagramError ? (
                <img
                  src="/src/assets/images/privacy_network_visual_1796361309134.jpg"
                  alt="RDX OTP PANEL verification routing and private email vault architecture"
                  referrerPolicy="no-referrer"
                  onError={() => setDiagramError(true)}
                  className="aspect-video w-full rounded-xl object-cover"
                />
              ) : (
                <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 to-slate-100 p-8 text-center">
                  <ShieldCheck className="h-12 w-12 text-blue-700" />
                  <p className="mt-3 font-display text-base font-bold text-slate-900">
                    Protected Verification Architecture
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Virtual SMS routing · Disposable Temp Mail Vaults · Wallet Ledger
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. FAQ PREVIEW SECTION (Top 4 on Homepage + Link to Full FAQ) */}
      <section className="border-t border-slate-200 bg-white py-8 sm:py-14">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              {t.faqHeading}
            </h2>
            <button
              type="button"
              onClick={() => navigate('/faq')}
              className="text-xs font-semibold text-blue-700 hover:underline sm:text-sm whitespace-nowrap"
            >
              All FAQs →
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-slate-50/50 sm:mt-6">
            {FAQ_PREVIEW_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="px-4 py-3 sm:px-6 sm:py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-3 py-0.5 text-left font-display text-xs font-semibold text-slate-900 focus:outline-none sm:text-base"
                    aria-expanded={isOpen}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 sm:h-5 sm:w-5 ${
                        isOpen ? 'rotate-180 text-blue-700' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. SUPPORT & CONVERSION CALLOUT */}
      <section className="bg-[#09152B] py-8 text-white sm:py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-5 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
              {brandName} · {tagline}
            </h2>
            <p className="mt-1.5 text-xs text-blue-100/80 sm:mt-2 sm:text-sm">
              Start managing verifications or contact support via WhatsApp ({settings?.support_whatsapp || '+92 311 3106280'}).
            </p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:items-center sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate(user ? '/dashboard' : '/register')}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 sm:px-5 sm:text-sm whitespace-nowrap"
            >
              <span>{user ? 'Dashboard' : 'Get Started'}</span>
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <a
              href={`https://wa.me/${(settings?.support_whatsapp || '+92 311 3106280').replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:border-blue-400 sm:px-5 sm:text-sm whitespace-nowrap"
            >
              <MessageCircle className="h-3.5 w-3.5 text-blue-400 sm:h-4 sm:w-4" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

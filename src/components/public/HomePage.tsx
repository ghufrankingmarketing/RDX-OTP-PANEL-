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
import {formatUsd} from '../../lib/api';
import {HeroPreviewWidget} from './HeroPreviewWidget';

const FAQ_ITEMS = [
  {
    q: 'What is RDX OTP PANEL?',
    a: 'RDX OTP PANEL, built by GHUFRAN KING DIGITAL, is a unified digital verification platform providing access to virtual SMS numbers, temporary email inboxes, order management, and secure wallet funding in one dashboard.',
  },
  {
    q: 'How do I create an account?',
    a: 'Click Get Started in the top navigation bar, enter your full name, username, email, and a strong password, accept our Terms of Service, and your customer dashboard is ready immediately.',
  },
  {
    q: 'How do I add wallet balance?',
    a: 'Open the Deposit section inside your dashboard, select an enabled payment method, follow the account transfer instructions, enter your transaction reference ID, and upload your payment proof screenshot for review.',
  },
  {
    q: 'How do I purchase a service?',
    a: 'Once your wallet has sufficient balance, open Buy Numbers or the Country & Service Explorer, pick a supported country and platform with available stock, confirm the price, and place your order.',
  },
  {
    q: 'How do I track orders?',
    a: 'Every purchase appears under My Orders with its Order ID, country, service, price, expiry timer, and live verification status. You can refresh active orders anytime from your dashboard.',
  },
  {
    q: 'How do refunds work?',
    a: 'If an eligible active or pending order has not received a verification message and is cancelled before expiry, the exact purchase amount is automatically refunded to your wallet balance.',
  },
  {
    q: 'How can I contact support?',
    a: 'You can open a Support Ticket inside your customer dashboard, submit a message on our Contact page, or reach our team directly via WhatsApp at +92 311 3106280.',
  },
];

export function HomePage() {
  const {bootstrap, bootstrapLoading, navigate, user} = useApp();
  const [countrySearch, setCountrySearch] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>('ALL');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [diagramError, setDiagramError] = useState(false);

  const countries = bootstrap?.countries || [];
  const services = bootstrap?.services || [];
  const inventory = bootstrap?.inventory || [];
  const settings = bootstrap?.settings;
  const hasEnabledServices = services.length > 0;
  const hasTempMail = (bootstrap?.tempmailDomains || []).length > 0;
  const hasPayments = (bootstrap?.paymentMethods || []).length > 0;

  const serviceCards = useMemo(() => {
    const cards = [
      {
        id: 'virtual-sms',
        title: 'Virtual SMS Numbers',
        description:
          'Select supported international numbers by country and platform with live stock visibility and clear per-activation pricing.',
        icon: Smartphone,
        enabled: hasEnabledServices,
        action: () => navigate(user ? '/dashboard' : '/#explorer', {tab: 'buy'}),
      },
      {
        id: 'temp-email',
        title: 'Temporary Email',
        description:
          'Generate private disposable inboxes on admin-approved domains with timed expiry and full inbox controls.',
        icon: Mail,
        enabled: hasTempMail,
        action: () => navigate(user ? '/dashboard' : '/register', {tab: 'tempmail'}),
      },
      {
        id: 'otp-verification',
        title: 'OTP Verification',
        description:
          'Receive incoming verification messages inside your protected customer order workspace with one-click refresh.',
        icon: KeyRound,
        enabled: hasEnabledServices,
        action: () => navigate(user ? '/dashboard' : '/pricing', {tab: 'orders'}),
      },
      {
        id: 'order-management',
        title: 'Order Management',
        description:
          'Track active, completed, and refunded orders with full expiry timers, search filters, and eligible auto-refunds.',
        icon: ListChecks,
        enabled: true,
        action: () => navigate(user ? '/dashboard' : '/login', {tab: 'orders'}),
      },
      {
        id: 'account-wallet',
        title: 'Account Wallet',
        description:
          'Fund your balance through verified payment methods, upload deposit proofs, and audit every transaction.',
        icon: Wallet,
        enabled: hasPayments,
        action: () => navigate(user ? '/dashboard' : '/register', {tab: 'wallet'}),
      },
      {
        id: 'customer-support',
        title: 'Customer Support',
        description:
          'Open tracked support tickets, chat with specialists, or connect on WhatsApp whenever you need assistance.',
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
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-blue-50/80 via-white to-slate-50">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-[radial-gradient(ellipse_at_top_right,_rgba(37,99,235,0.12),_transparent_55%)]" />
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8">
          <motion.div
            initial={{opacity: 0, y: 12}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.35}}
            className="lg:col-span-6"
          >
            <p className="text-xs font-semibold tracking-wide text-blue-700 sm:text-sm">
              {settings?.agency_name || 'GHUFRAN KING DIGITAL'} · {settings?.tagline || 'Your Digital Growth Partner.'}
            </p>
            <h1
              className="mt-4 font-display font-extrabold tracking-tight text-slate-950"
              style={{fontSize: 'clamp(2.25rem, 4vw, 3.6rem)', lineHeight: 1.08, textWrap: 'balance'}}
            >
              Your Privacy. Your Numbers. Your Control.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Access virtual numbers and temporary email services for supported platforms. Receive verification
              messages, manage your orders, and enjoy a simple, secure verification experience — all in one place.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => navigate(user ? '/dashboard' : '/register')}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-blue-800 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <span>{user ? 'Go to Dashboard' : 'Get Started'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/#services')}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:border-blue-300 hover:bg-blue-50/50 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <span>Explore Services</span>
              </button>
            </div>

            {/* Quiet factual summary row */}
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-200/80 pt-6 text-xs font-medium text-slate-500 sm:text-sm">
              <span className="tabular-nums">{countries.length} Supported Countries</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{services.length} Active Platforms</span>
              <span aria-hidden="true">·</span>
              <span>Server-Verified Wallet Security</span>
            </div>
          </motion.div>

          <motion.div
            initial={{opacity: 0, y: 14}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.4, delay: 0.08}}
            className="lg:col-span-6"
          >
            <HeroPreviewWidget />
          </motion.div>
        </div>
      </section>

      {/* 2. SERVICES SECTION */}
      <section id="services" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-blue-700">Platform Capabilities</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            Everything needed for streamlined digital verification
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Every module connects directly to your account wallet, live order ledger, and admin-synchronized inventory.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {serviceCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300"
              >
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 transition-colors group-hover:bg-blue-700 group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-slate-900">{card.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{card.description}</p>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={card.action}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 transition-colors hover:text-blue-900"
                  >
                    <span>Explore</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. COUNTRY & SERVICE EXPLORER */}
      <section id="explorer" className="border-y border-slate-200 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-sm font-semibold text-blue-700">Live Catalog Explorer</p>
              <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-950">
                Country & Service Availability
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Real-time inventory synchronized with platform pricing. Out-of-stock routes show as Currently Unavailable.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/pricing')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0"
            >
              <span>View Full Pricing Directory</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Search & Country Filter Bar */}
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder="Search countries (e.g. United States, UK, Pakistan)..."
                aria-label="Search countries"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
                placeholder="Search services (e.g. WhatsApp, Telegram, Google)..."
                aria-label="Search services"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          {/* Country Filter Buttons */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCountryCode('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedCountryCode === 'ALL'
                  ? 'bg-blue-700 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              All Countries ({countries.length})
            </button>
            {filteredCountries.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCountryCode(c.code)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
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

          {/* Inventory Table */}
          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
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
                    filteredInventory.slice(0, 14).map((row) => {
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
                            {formatUsd(row.price_cents)}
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
            {filteredInventory.length > 14 && (
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                <span className="tabular-nums">Showing 14 of {filteredInventory.length} matching routes</span>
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

      {/* 4. HOW IT WORKS (4 Steps + Isometric Architecture Illustration) */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-sm font-semibold text-blue-700">Simple Workflow</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              How It Works
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Start receiving verifications in four transparent steps backed by server-side balance checks.
            </p>

            <div className="mt-8 space-y-6">
              {[
                {
                  num: '01.',
                  title: 'Create Your Account.',
                  desc: 'Register with your name, username, and email to unlock your personal customer dashboard.',
                },
                {
                  num: '02.',
                  title: 'Add Funds to Your Wallet.',
                  desc: 'Submit a deposit request using supported payment channels and track approval status in real time.',
                },
                {
                  num: '03.',
                  title: 'Select an Available Service.',
                  desc: 'Choose a supported country and platform or temporary email domain from live inventory.',
                },
                {
                  num: '04.',
                  title: 'Manage Your Verification Order.',
                  desc: 'Monitor your active order timer, refresh incoming verification messages, or cancel eligible orders for an automatic refund.',
                },
              ].map((step) => (
                <div key={step.num} className="flex items-start gap-4 border-b border-slate-200/80 pb-5 last:border-b-0 last:pb-0">
                  <span className="font-mono text-sm font-bold text-blue-700 tabular-nums pt-0.5">
                    {step.num}
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">{step.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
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

      {/* 5. FAQ PREVIEW SECTION */}
      <section className="border-t border-slate-200 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-sm font-semibold text-blue-700">Frequently Asked Questions</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950">
              Clear answers before you begin
            </h2>
          </div>

          <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-slate-50/50">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-1 text-left font-display text-base font-semibold text-slate-900 focus:outline-none"
                    aria-expanded={isOpen}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-slate-500 transition-transform duration-150 ${
                        isOpen ? 'rotate-180 text-blue-700' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 pb-1 text-sm leading-relaxed text-slate-600">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. SUPPORT & CONVERSION CALLOUT */}
      <section className="bg-[#09152B] py-16 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-white">
              Need Help? We&apos;re Here for You!
            </h2>
            <p className="mt-3 text-base text-blue-100/80">
              Create your RDX OTP PANEL account to start managing verifications, or reach our support team directly on
              WhatsApp ({settings?.support_whatsapp || '+92 311 3106280'}).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate(user ? '/dashboard' : '/register')}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
            >
              <span>{user ? 'Open Dashboard' : 'Get Started'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <a
              href={`https://wa.me/${(settings?.support_whatsapp || '+92 311 3106280').replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-blue-400 whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4 text-blue-400" />
              <span>WhatsApp Support</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

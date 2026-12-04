import React, {useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Home,
  LayoutDashboard,
  Layers,
  LogIn,
  Mail,
  Menu,
  MessageCircle,
  Tag,
  X,
} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {BrandMark} from '../common/BrandMark';
import {LocaleCurrencySelector} from '../common/LocaleCurrencySelector';

export function PublicLayout({children}: {children: React.ReactNode}) {
  const {route, navigate, bootstrap, user, t} = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const settings = bootstrap?.settings;
  const brandName = settings?.brand_name || 'RDX OTP PANEL';
  const agencyName = settings?.agency_name || 'GHUFRAN KING DIGITAL';
  const tagline = settings?.tagline || 'Your Digital Growth Partner.';
  const announcementEnabled = settings?.announcement_enabled === 'true';
  const announcementText =
    settings?.announcement_text ||
    '🚀 RDX OTP PANEL IS LIVE! | Virtual Numbers | Temp Mail | Secure & Simple';
  const supportWhatsapp = settings?.support_whatsapp || '+92 311 3106280';
  const supportEmail = settings?.support_email || 'support@rdxotppanel.com';
  const isMaintenance = settings?.maintenance_mode === 'true';

  const navItems = [
    {label: t.navHome, to: '/'},
    {label: t.navServices, to: '/#services'},
    {label: t.navHowItWorks, to: '/#how-it-works'},
    {label: t.navPricing, to: '/pricing'},
    {label: t.navFaq, to: '/faq'},
    {label: t.navContact, to: '/contact'},
  ];

  const handleNav = (to: string) => {
    setMobileMenuOpen(false);
    navigate(to);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Top Announcement Bar */}
      {announcementEnabled && announcementText && (
        <div className="bg-[#09152B] px-3 py-1.5 text-center text-[11px] font-medium text-blue-100 sm:px-4 sm:py-2 sm:text-xs">
          <p className="mx-auto max-w-6xl truncate">{announcementText}</p>
        </div>
      )}

      {/* Maintenance Notice Banner */}
      {isMaintenance && (
        <div className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-amber-900 sm:px-4">
          <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 text-xs font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>{settings?.maintenance_message || 'Scheduled platform maintenance is active.'}</span>
          </div>
        </div>
      )}

      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-6 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="min-w-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <BrandMark name={brandName} tagline={tagline} logoUrl={settings?.logo_url} />
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-5 lg:flex" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const active = route === item.to;
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => handleNav(item.to)}
                  className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Desktop Action Zone */}
          <div className="hidden items-center gap-2.5 shrink-0 lg:flex">
            <LocaleCurrencySelector />
            {user ? (
              <button
                type="button"
                onClick={() => handleNav('/dashboard')}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <span>{t.openDashboard}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('/login')}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
                >
                  {t.login}
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('/register')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-blue-800 whitespace-nowrap shrink-0"
                >
                  <span>{t.getStarted}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {/* Mobile Currency/Language + Menu Button */}
          <div className="flex items-center gap-1.5 shrink-0 lg:hidden">
            <LocaleCurrencySelector />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 shadow-lg lg:hidden">
            <nav className="grid grid-cols-2 gap-1.5">
              {navItems.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => handleNav(item.to)}
                  className="flex min-h-[40px] items-center rounded-lg px-3 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-blue-700"
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
              {user ? (
                <button
                  type="button"
                  onClick={() => handleNav('/dashboard')}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white"
                >
                  <span>{t.openDashboard}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleNav('/login')}
                    className="flex min-h-[42px] flex-1 items-center justify-center rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700"
                  >
                    {t.login}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/register')}
                    className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 text-xs font-semibold text-white"
                  >
                    <span>{t.getStarted}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Responsive Dark Navy Footer (compact on mobile, extra bottom padding for mobile nav bar) */}
      <footer className="border-t border-slate-800 bg-[#071122] text-slate-300 pb-20 lg:pb-0">
        <div className="mx-auto max-w-7xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
          <div className="grid grid-cols-2 gap-7 md:grid-cols-4 lg:gap-10">
            <div className="col-span-2 md:col-span-1">
              <BrandMark name={brandName} tagline={tagline} logoUrl={settings?.logo_url} lightText />
              <p className="mt-3 text-xs leading-relaxed text-slate-400 sm:text-sm">
                Virtual SMS numbers, temporary email inboxes, and secure wallet management built for speed.
              </p>
              <p className="mt-2.5 text-xs font-semibold text-blue-300">{agencyName}</p>
            </div>

            <div>
              <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-white sm:text-sm sm:normal-case sm:tracking-normal">
                Platform
              </h3>
              <ul className="mt-3 space-y-2 text-xs sm:text-sm">
                <li>
                  <button type="button" onClick={() => handleNav('/')} className="hover:text-white transition-colors">
                    {t.navHome}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('/#services')}
                    className="hover:text-white transition-colors"
                  >
                    {t.navServices}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('/pricing')}
                    className="hover:text-white transition-colors"
                  >
                    {t.navPricing}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('/faq')}
                    className="hover:text-white transition-colors"
                  >
                    {t.navFaq}
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-white sm:text-sm sm:normal-case sm:tracking-normal">
                Policies
              </h3>
              <ul className="mt-3 space-y-2 text-xs sm:text-sm">
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('/legal/terms')}
                    className="hover:text-white transition-colors"
                  >
                    Terms of Service
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('/legal/privacy')}
                    className="hover:text-white transition-colors"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('/legal/refund')}
                    className="hover:text-white transition-colors"
                  >
                    Refund Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('/contact')}
                    className="hover:text-white transition-colors"
                  >
                    {t.navContact}
                  </button>
                </li>
              </ul>
            </div>

            <div className="col-span-2 md:col-span-1">
              <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-white sm:text-sm sm:normal-case sm:tracking-normal">
                Direct Support
              </h3>
              <div className="mt-3 flex flex-wrap gap-3 md:flex-col md:space-y-1">
                <a
                  href={`https://wa.me/${supportWhatsapp.replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-xs text-slate-300 transition-colors hover:text-white sm:text-sm"
                >
                  <MessageCircle className="h-4 w-4 text-blue-400 shrink-0" />
                  <span className="tabular-nums">{supportWhatsapp}</span>
                </a>
                <a
                  href={`mailto:${supportEmail}`}
                  className="flex items-center gap-2 text-xs text-slate-300 transition-colors hover:text-white sm:text-sm"
                >
                  <Mail className="h-4 w-4 text-blue-400 shrink-0" />
                  <span className="truncate">{supportEmail}</span>
                </a>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-800/80 pt-5 text-[11px] text-slate-400 sm:flex-row sm:text-xs">
            <p>
              © 2026 {brandName} · {tagline}
            </p>
            <p className="font-medium text-slate-300">Powered by {agencyName}</p>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom App Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
      >
        <button
          type="button"
          onClick={() => handleNav('/')}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold ${
            route === '/' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <Home className="h-4.5 w-4.5" />
          <span>{t.navHome}</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('/#services')}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold ${
            route === '/#services' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <Layers className="h-4.5 w-4.5" />
          <span>{t.navServices}</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('/pricing')}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold ${
            route === '/pricing' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <Tag className="h-4.5 w-4.5" />
          <span>{t.navPricing}</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav(user ? '/dashboard' : '/login')}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold ${
            route === '/login' || route === '/register' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          {user ? <LayoutDashboard className="h-4.5 w-4.5" /> : <LogIn className="h-4.5 w-4.5" />}
          <span>{user ? 'Panel' : t.login}</span>
        </button>
      </nav>
    </div>
  );
}

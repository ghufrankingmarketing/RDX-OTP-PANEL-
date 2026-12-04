import React, {useState} from 'react';
import {Menu, X, ArrowRight, MessageCircle, Mail, AlertTriangle} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {BrandMark} from '../common/BrandMark';

export function PublicLayout({children}: {children: React.ReactNode}) {
  const {route, navigate, bootstrap, user} = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const settings = bootstrap?.settings;
  const brandName = settings?.brand_name || 'RDX OTP PANEL';
  const agencyName = settings?.agency_name || 'GHUFRAN KING DIGITAL';
  const announcementEnabled = settings?.announcement_enabled === 'true';
  const announcementText =
    settings?.announcement_text ||
    '🚀 RDX OTP PANEL IS LIVE! | Virtual Numbers | Temp Mail | Secure & Simple';
  const supportWhatsapp = settings?.support_whatsapp || '+92 311 3106280';
  const supportEmail = settings?.support_email || 'support@rdxotppanel.com';
  const isMaintenance = settings?.maintenance_mode === 'true';

  const navItems = [
    {label: 'Home', to: '/'},
    {label: 'Services', to: '/#services'},
    {label: 'How It Works', to: '/#how-it-works'},
    {label: 'Pricing', to: '/pricing'},
    {label: 'FAQ', to: '/faq'},
    {label: 'Contact', to: '/contact'},
  ];

  const handleNav = (to: string) => {
    setMobileMenuOpen(false);
    navigate(to);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Top Announcement Bar (Admin-managed, non-sticky) */}
      {announcementEnabled && announcementText && (
        <div className="bg-[#09152B] px-4 py-2 text-center text-xs font-medium text-blue-100 sm:text-sm">
          <p className="mx-auto max-w-6xl truncate">{announcementText}</p>
        </div>
      )}

      {/* Maintenance Notice Banner if Admin toggled Maintenance Mode */}
      {isMaintenance && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-amber-900">
          <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 text-xs font-medium sm:text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>{settings?.maintenance_message || 'Scheduled platform maintenance is active.'}</span>
          </div>
        </div>
      )}

      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <BrandMark name={brandName} logoUrl={settings?.logo_url} />
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const active = route === item.to;
              return (
                <button
                  key={item.label}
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

          {/* Right Action Zone */}
          <div className="hidden items-center gap-3 shrink-0 lg:flex">
            {user ? (
              <button
                type="button"
                onClick={() => handleNav('/dashboard')}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-blue-800 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('/login')}
                  className="rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('/register')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-blue-800 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 lg:hidden"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 shadow-lg lg:hidden">
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNav(item.to)}
                  className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-blue-700"
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
              {user ? (
                <button
                  type="button"
                  onClick={() => handleNav('/dashboard')}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white"
                >
                  <span>Open Dashboard</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleNav('/login')}
                    className="flex min-h-[44px] items-center justify-center rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/register')}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white"
                  >
                    <span>Get Started</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Multi-Column Dark Navy Footer */}
      <footer className="border-t border-slate-800 bg-[#071122] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-1">
              <BrandMark name={brandName} logoUrl={settings?.logo_url} lightText />
              <p className="mt-4 text-sm leading-relaxed text-slate-400">
                Smart digital verification management with a simple, secure and user-friendly experience.
              </p>
              <p className="mt-3 text-xs font-medium text-blue-300">
                {agencyName} · {settings?.tagline || 'Your Digital Growth Partner.'}
              </p>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-white">Platform</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <button type="button" onClick={() => handleNav('/')} className="hover:text-white transition-colors">
                    Home
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('/#services')}
                    className="hover:text-white transition-colors"
                  >
                    Services
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('/pricing')}
                    className="hover:text-white transition-colors"
                  >
                    Pricing
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('/faq')}
                    className="hover:text-white transition-colors"
                  >
                    FAQ
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-white">Legal & Policies</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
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
                    Contact
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-white">Direct Support</h3>
              <div className="mt-4 space-y-3 text-sm">
                <a
                  href={`https://wa.me/${supportWhatsapp.replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 text-slate-300 transition-colors hover:text-white"
                >
                  <MessageCircle className="h-4 w-4 text-blue-400 shrink-0" />
                  <span className="tabular-nums">{supportWhatsapp}</span>
                </a>
                <a
                  href={`mailto:${supportEmail}`}
                  className="flex items-center gap-2.5 text-slate-300 transition-colors hover:text-white"
                >
                  <Mail className="h-4 w-4 text-blue-400 shrink-0" />
                  <span className="truncate">{supportEmail}</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleNav('/contact')}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/60 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-blue-500 hover:bg-slate-800"
                >
                  <span>Visit Support Center</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-slate-800/80 pt-7 text-xs text-slate-400 sm:flex-row">
            <p>© 2026 {brandName}. All Rights Reserved.</p>
            <p className="font-medium text-slate-300">Powered by {agencyName}.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

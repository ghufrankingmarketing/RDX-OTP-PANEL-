import React, {useState} from 'react';
import {ChevronDown, Mail, MessageCircle, Send, ShieldCheck, CheckCircle2} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {apiRequest} from '../../lib/api';

const FAQS = [
  {
    q: 'What is RDX OTP PANEL?',
    a: 'RDX OTP PANEL by GHUFRAN KING DIGITAL is a digital verification platform offering virtual SMS numbers, temporary email inboxes, order management, and wallet billing in one unified customer workspace.',
  },
  {
    q: 'How do I create an account?',
    a: 'Use the Get Started button in the navigation bar to fill out your Full Name, Username, Email, and Password. Once submitted, your customer dashboard is active immediately.',
  },
  {
    q: 'How do I add wallet balance?',
    a: 'Inside your dashboard, open Deposit, choose an available payment method, complete the transfer according to the instructions, enter your Transaction Reference, and attach your payment receipt screenshot.',
  },
  {
    q: 'How do I purchase a service?',
    a: 'Navigate to Buy Numbers or the Pricing directory, select an available country and supported platform, review the price and stock count, and confirm the order using your wallet balance.',
  },
  {
    q: 'How do I track orders?',
    a: 'Open My Orders to inspect Order ID, service, country, assigned number, price, expiry timer, and status. You can filter orders by status or refresh an active order anytime.',
  },
  {
    q: 'How do refunds work?',
    a: 'Eligible active or pending orders that have not received a verification message can be cancelled directly from My Orders, returning the full order amount back to your wallet.',
  },
  {
    q: 'How can I contact support?',
    a: 'Registered users can open and track Support Tickets inside the dashboard. You can also reach our support team directly via WhatsApp at +92 311 3106280 or through the Contact page form.',
  },
];

export function FaqPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const {navigate} = useApp();

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="text-center">
        <p className="text-sm font-semibold text-blue-700">Help Center</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          Frequently Asked Questions
        </h1>
        <p className="mt-3 text-base text-slate-600">
          Everything you need to know about accounts, wallet deposits, order tracking, and refunds.
        </p>
      </div>

      <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        {FAQS.map((item, idx) => {
          const open = openIndex === idx;
          return (
            <div key={item.q} className="px-6 py-5">
              <button
                type="button"
                onClick={() => setOpenIndex(open ? null : idx)}
                aria-expanded={open}
                className="flex w-full items-center justify-between gap-4 text-left font-display text-base font-semibold text-slate-900"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-slate-500 transition-transform duration-150 ${
                    open ? 'rotate-180 text-blue-700' : ''
                  }`}
                />
              </button>
              {open && <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.a}</p>}
            </div>
          );
        })}
      </div>

      <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-6 sm:flex-row">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">Still have questions?</h2>
          <p className="mt-1 text-sm text-slate-600">Our support team is available via ticket, email, and WhatsApp.</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/contact')}
          className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
        >
          Contact Support
        </button>
      </div>
    </div>
  );
}

export function ContactPage() {
  const {bootstrap, pushToast, navigate, user} = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const whatsapp = bootstrap?.settings.support_whatsapp || '+92 311 3106280';
  const supportEmail = bootstrap?.settings.support_email || 'support@rdxotppanel.com';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest('/api/public/contact', {
        method: 'POST',
        body: {name, email, subject, message},
      });
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      pushToast('success', 'Your support message has been submitted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold text-blue-700">Support Center</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          Need Help? We&apos;re Here for You!
        </h1>
        <p className="mt-3 text-base text-slate-600">
          Reach our support specialists directly on WhatsApp, email, or your customer ticket desk.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <a
            href={`https://wa.me/${whatsapp.replace(/[^0-9]/g, '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">WhatsApp Support</h2>
              <p className="mt-1 font-mono text-sm font-semibold text-blue-700 tabular-nums">{whatsapp}</p>
              <p className="mt-1 text-xs text-slate-500">Direct chat for payment and order inquiries</p>
            </div>
          </a>

          <a
            href={`mailto:${supportEmail}`}
            className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">Email Support</h2>
              <p className="mt-1 text-sm font-semibold text-blue-700">{supportEmail}</p>
              <p className="mt-1 text-xs text-slate-500">Account assistance and compliance requests</p>
            </div>
          </a>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">Customer Support Tickets</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Already registered? Open a tracked support ticket inside your dashboard for faster order-linked replies.
            </p>
            <button
              type="button"
              onClick={() => navigate(user ? '/dashboard' : '/login', {tab: 'tickets'})}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
            >
              <span>{user ? 'Open Support Tickets' : 'Sign In to Open Ticket'}</span>
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7">
          {sent ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-600" />
              <h3 className="mt-4 font-display text-xl font-bold text-slate-900">Message Received</h3>
              <p className="mt-2 max-w-md text-sm text-slate-600">
                Thank you for contacting RDX OTP PANEL. Our team will respond to your email address shortly.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-6 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-display text-xl font-bold text-slate-900">Send a Message</h2>
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Subject</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="How can we help?"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Message</label>
                <textarea
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your question or order details..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span>{submitting ? 'Sending...' : 'Submit Message'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function LegalPage({doc}: {doc: 'terms' | 'privacy' | 'refund'}) {
  const {navigate} = useApp();
  const titles = {
    terms: 'Terms of Service',
    privacy: 'Privacy Policy',
    refund: 'Refund Policy',
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10">
        <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
          <ShieldCheck className="h-4 w-4" />
          <span>RDX OTP PANEL · GHUFRAN KING DIGITAL</span>
        </div>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-slate-950">{titles[doc]}</h1>
        <p className="mt-2 text-xs text-slate-500">Effective Date: January 1, 2026</p>

        <div className="mt-8 space-y-5 text-sm leading-relaxed text-slate-700">
          {doc === 'terms' && (
            <>
              <p>
                By registering an account or purchasing services on RDX OTP PANEL, operated by GHUFRAN KING DIGITAL, you
                agree to use all virtual numbers and temporary email services strictly for lawful digital verification
                and privacy protection.
              </p>
              <p>
                Customers are responsible for maintaining the confidentiality of their account credentials and active
                sessions. Automated abuse, spam transmission, or unauthorized interference with third-party platforms is
                strictly prohibited.
              </p>
              <p>
                Service availability and per-activation pricing are dynamically synchronized with authorized provider
                inventory. Zero-stock routes appear as Currently Unavailable until restocked.
              </p>
            </>
          )}
          {doc === 'privacy' && (
            <>
              <p>
                RDX OTP PANEL collects only the account information necessary to authenticate you, process wallet
                transactions, and deliver active verification orders (Full Name, Username, Email, and encrypted security
                metadata).
              </p>
              <p>
                Passwords are stored exclusively using salted cryptographic hashing. Access to orders, deposits,
                inboxes, support tickets, and notifications is strictly isolated per authenticated user account.
              </p>
              <p>
                Temporary email inboxes expire automatically according to their domain TTL and may be deleted at any
                time from your dashboard.
              </p>
            </>
          )}
          {doc === 'refund' && (
            <>
              <p>
                Wallet deposits approved into your RDX OTP PANEL balance are intended for platform service orders.
                Pending deposit requests that are rejected do not affect your wallet balance.
              </p>
              <p>
                When you purchase a virtual number order and cancel it while active/pending before any verification code
                is received, the full purchase amount is automatically refunded to your RDX OTP PANEL wallet balance.
              </p>
              <p>
                Completed orders where a verification message was delivered are non-refundable. If you encounter a
                billing discrepancy, open a Support Ticket with your Order ID or Transaction Reference.
              </p>
            </>
          )}
        </div>

        <div className="mt-8 border-t border-slate-100 pt-6">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-sm font-semibold text-blue-700 hover:text-blue-900"
          >
            ← Back to Home
          </button>
        </div>
      </div>
    </div>
  );
}

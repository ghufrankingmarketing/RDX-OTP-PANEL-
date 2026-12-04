import React, {useState} from 'react';
import {Headphones, Loader2, Mail, MessageCircle, Plus, Send} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {apiRequest, formatDateTime} from '../../lib/api';
import type {SupportTicket} from '../../types';

export function SupportTicketsView({
  tickets,
  loading,
  onTicketsUpdated,
}: {
  tickets: SupportTicket[];
  loading: boolean;
  onTicketsUpdated: () => void;
}) {
  const {bootstrap, token, pushToast} = useApp();
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Orders & Numbers');
  const [priority, setPriority] = useState('Normal');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);

  const whatsapp = bootstrap?.settings.support_whatsapp || '+92 311 3106280';
  const supportEmail = bootstrap?.settings.support_email || 'support@rdxotppanel.com';
  const activeTicket = tickets.find((t) => t.id === activeTicketId) || tickets[0] || null;

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setCreating(true);
    try {
      const res = await apiRequest<{ticketId: string}>('/api/tickets', {
        method: 'POST',
        token,
        body: {subject, category, priority, message},
      });
      setSubject('');
      setMessage('');
      onTicketsUpdated();
      setActiveTicketId(res.ticketId);
      pushToast('success', `Support ticket ${res.ticketId} opened.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to create ticket.');
    } finally {
      setCreating(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !activeTicket || !replyText.trim()) return;
    setReplying(true);
    try {
      await apiRequest(`/api/tickets/${encodeURIComponent(activeTicket.id)}/reply`, {
        method: 'POST',
        token,
        body: {message: replyText},
      });
      setReplyText('');
      onTicketsUpdated();
      pushToast('success', 'Reply posted to support ticket.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setReplying(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-950">Need Help? We&apos;re Here for You!</h2>
          <p className="mt-1 text-sm text-slate-600">
            Create a tracked support ticket below or connect directly on WhatsApp or Email.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <a
            href={`https://wa.me/${whatsapp.replace(/[^0-9]/g, '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:border-blue-300"
          >
            <MessageCircle className="h-4 w-4 text-blue-700" />
            <span className="tabular-nums">{whatsapp}</span>
          </a>
          <a
            href={`mailto:${supportEmail}`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:border-blue-300"
          >
            <Mail className="h-4 w-4 text-blue-700" />
            <span>Email Support</span>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Create New Ticket */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h3 className="font-display text-base font-bold text-slate-900">Create Support Ticket</h3>
          <form onSubmit={handleCreateTicket} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Subject</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your issue"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                >
                  <option>Orders & Numbers</option>
                  <option>Wallet & Deposits</option>
                  <option>Temp Mail</option>
                  <option>Account Security</option>
                  <option>General</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                >
                  <option>Normal</option>
                  <option>High</option>
                  <option>Urgent</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Message</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Include Order ID or Deposit ID if applicable..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={creating}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              <span>{creating ? 'Submitting...' : 'Open Support Ticket'}</span>
            </button>
          </form>
        </div>

        {/* Existing Tickets & Conversation */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <h3 className="font-display text-base font-bold text-slate-900">Your Support Tickets</h3>
          {loading ? (
            <div className="mt-4 h-36 animate-pulse rounded-xl bg-slate-100" />
          ) : tickets.length === 0 ? (
            <div className="py-14 text-center">
              <Headphones className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">No support tickets yet</p>
              <p className="mt-1 text-xs text-slate-500">Use the form to open a ticket with our support team.</p>
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              <div className="flex flex-wrap gap-2">
                {tickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTicketId(t.id)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                      activeTicket?.id === t.id
                        ? 'border-blue-700 bg-blue-50 text-blue-950'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="font-mono font-semibold">{t.id}</span> · <span>{t.status}</span>
                    <p className="mt-0.5 max-w-[180px] truncate font-medium">{t.subject}</p>
                  </button>
                ))}
              </div>

              {activeTicket && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="border-b border-slate-200 pb-3">
                    <p className="font-display text-sm font-bold text-slate-900">{activeTicket.subject}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {activeTicket.category} · Priority: {activeTicket.priority} · Status: {activeTicket.status}
                    </p>
                  </div>

                  <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
                    {activeTicket.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl p-3 text-sm ${
                          m.sender_role === 'support'
                            ? 'border border-blue-200 bg-blue-50 text-slate-900'
                            : 'border border-slate-200 bg-white text-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-semibold text-slate-800">{m.sender_name}</span>
                          <span className="font-mono">{formatDateTime(m.created_at)}</span>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap text-sm">{m.message}</p>
                      </div>
                    ))}
                  </div>

                  {activeTicket.status !== 'Closed' && (
                    <form onSubmit={handleReply} className="mt-4 flex gap-2">
                      <input
                        type="text"
                        required
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write a reply..."
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={replying}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Reply</span>
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

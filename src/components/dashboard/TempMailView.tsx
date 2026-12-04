import {useCallback, useEffect, useState} from 'react';
import {Copy, Info, Loader2, Mail, Plus, RefreshCw, Trash2} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {apiRequest, formatDateTime, formatTimeRemaining} from '../../lib/api';
import type {TempMailInbox} from '../../types';

export function TempMailView() {
  const {bootstrap, token, refreshUser, pushToast, formatMoney} = useApp();
  const [inboxes, setInboxes] = useState<TempMailInbox[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDomainId, setSelectedDomainId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  const domains = bootstrap?.tempmailDomains || [];
  const mailConnected = bootstrap?.providersConfigured.tempmail ?? false;

  useEffect(() => {
    if (domains.length > 0 && selectedDomainId === null) {
      setSelectedDomainId(domains[0].id);
    }
  }, [domains, selectedDomainId]);

  const loadInboxes = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiRequest<{inboxes: TempMailInbox[]}>('/api/tempmail', {token});
      setInboxes(res.inboxes);
    } catch {
      // handled silently
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadInboxes();
  }, [loadInboxes]);

  const handleCreateInbox = async () => {
    if (!token || !selectedDomainId) return;
    setCreating(true);
    try {
      await apiRequest('/api/tempmail', {
        method: 'POST',
        token,
        body: {domainId: selectedDomainId},
      });
      await refreshUser();
      await loadInboxes();
      pushToast('success', 'Temporary inbox created.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to create inbox.');
    } finally {
      setCreating(false);
    }
  };

  const handleRefreshInbox = async (inboxId: string) => {
    if (!token) return;
    setRefreshingId(inboxId);
    try {
      await apiRequest(`/api/tempmail/${encodeURIComponent(inboxId)}/refresh`, {
        method: 'POST',
        token,
      });
      await loadInboxes();
      pushToast('info', 'Inbox refreshed from provider.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to refresh inbox.');
    } finally {
      setRefreshingId(null);
    }
  };

  const handleDeleteInbox = async (inboxId: string) => {
    if (!token) return;
    try {
      await apiRequest(`/api/tempmail/${encodeURIComponent(inboxId)}`, {
        method: 'DELETE',
        token,
      });
      await loadInboxes();
      pushToast('info', 'Inbox deleted.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to delete inbox.');
    }
  };

  const handleCopy = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      pushToast('success', `Copied ${email}`);
    } catch {
      pushToast('error', 'Could not copy email address.');
    }
  };

  return (
    <div className="space-y-6">
      {!mailConnected && (
        <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-950">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
          <div>
            <p className="font-semibold">Authorized Temp Mail Provider Integration</p>
            <p className="mt-0.5 text-xs leading-relaxed text-blue-900">
              Real disposable inboxes and incoming emails are routed exclusively through configured Temp Mail APIs (
              <code className="font-mono font-semibold">TEMPMAIL_PROVIDER_BASE_URL</code> and{' '}
              <code className="font-mono font-semibold">TEMPMAIL_PROVIDER_API_KEY</code>). Incoming messages are never
              fabricated.
            </p>
          </div>
        </div>
      )}

      {/* Domain Selector & Create Inbox */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="font-display text-base font-bold text-slate-900">Create Temporary Email Inbox</h2>
        <p className="mt-1 text-xs text-slate-500">
          Select an admin-enabled domain below. Active inboxes display expiry timers and real incoming messages.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <select
            value={selectedDomainId ?? ''}
            onChange={(e) => setSelectedDomainId(Number(e.target.value))}
            aria-label="Select Temp Mail Domain"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          >
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                @{d.domain} · {d.ttl_minutes} min · {d.price_cents === 0 ? 'Free' : formatMoney(d.price_cents)}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={creating || !selectedDomainId}
            onClick={handleCreateInbox}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span>{creating ? 'Creating...' : 'Create Inbox'}</span>
          </button>
        </div>
      </div>

      {/* Inboxes List */}
      <div className="space-y-4">
        {loading ? (
          <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ) : inboxes.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
            <Mail className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-800">No active temporary inboxes</p>
            <p className="mt-1 text-xs text-slate-500">
              Create an inbox above once a temporary email provider is connected.
            </p>
          </div>
        ) : (
          inboxes.map((inbox) => (
            <div key={inbox.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-base font-bold text-slate-900">{inbox.email_address}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(inbox.email_address)}
                      className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-blue-700"
                      title="Copy email address"
                      aria-label="Copy email address"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    Status: {inbox.status} · {formatTimeRemaining(inbox.expires_at)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={refreshingId === inbox.id}
                    onClick={() => handleRefreshInbox(inbox.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshingId === inbox.id ? 'animate-spin' : ''}`} />
                    <span>Refresh Inbox</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteInbox(inbox.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <div className="mt-4">
                {inbox.messages.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">
                    No messages received yet. Click Refresh Inbox to check for new verification emails.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {inbox.messages.map((msg) => (
                      <div key={msg.id} className="py-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900">{msg.sender}</span>
                          <span className="font-mono text-slate-400">{formatDateTime(msg.received_at)}</span>
                        </div>
                        <p className="mt-1 text-sm font-medium text-slate-800">{msg.subject}</p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">{msg.body_text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

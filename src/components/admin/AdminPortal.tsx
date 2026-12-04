import React, {useCallback, useEffect, useState} from 'react';
import {Check, Eye, Loader2, Lock, RefreshCw, X} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {apiRequest, formatDateTime, formatUsd} from '../../lib/api';

interface AdminOverview {
  settings: Record<string, string>;
  inventory: Array<{
    id: number;
    country_name: string;
    country_flag: string;
    service_name: string;
    price_cents: number;
    stock: number;
    enabled: number;
  }>;
  deposits: Array<{
    id: string;
    username: string;
    email: string;
    method_name: string;
    amount_cents: number;
    reference_code: string;
    proof_filename: string | null;
    status: string;
    created_at: string;
  }>;
  tickets: Array<{
    id: string;
    username: string;
    subject: string;
    category: string;
    priority: string;
    status: string;
    updated_at: string;
  }>;
}

export function AdminPortal() {
  const {navigate, refreshBootstrap, pushToast} = useApp();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});
  const [savingSettings, setSavingSettings] = useState(false);
  const [ticketReplyMap, setTicketReplyMap] = useState<Record<string, string>>({});
  const [proofUrl, setProofUrl] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{configured: boolean}>('/api/admin/status')
      .then((res) => setConfigured(res.configured))
      .catch(() => setConfigured(true));
  }, []);

  const loadAdminOverview = useCallback(async (tok: string) => {
    setLoading(true);
    try {
      const ov = await apiRequest<AdminOverview>('/api/admin/overview', {token: tok});
      setData(ov);
      setSettingsForm(ov.settings);
    } catch {
      setAdminToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = configured ? '/api/admin/login' : '/api/admin/claim';
      const res = await apiRequest<{token: string}>(endpoint, {
        method: 'POST',
        body: {passcode},
      });
      setAdminToken(res.token);
      setConfigured(true);
      setPasscode('');
      await loadAdminOverview(res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingSettings(true);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        token: adminToken,
        body: settingsForm,
      });
      await refreshBootstrap();
      pushToast('success', 'Public settings synced.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingSettings(false);
    }
  };

  const updateInventoryRow = async (id: number, patch: {priceCents?: number; stock?: number; enabled?: boolean}) => {
    if (!adminToken) return;
    await apiRequest(`/api/admin/inventory/${id}`, {
      method: 'PATCH',
      token: adminToken,
      body: patch,
    });
    await Promise.all([loadAdminOverview(adminToken), refreshBootstrap()]);
    pushToast('success', 'Inventory synced to public site.');
  };

  const reviewDeposit = async (id: string, decision: 'Approved' | 'Rejected') => {
    if (!adminToken) return;
    await apiRequest(`/api/admin/deposits/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      token: adminToken,
      body: {decision},
    });
    await loadAdminOverview(adminToken);
    pushToast('success', `Deposit ${id} ${decision.toLowerCase()}.`);
  };

  const replyTicket = async (id: string) => {
    if (!adminToken || !ticketReplyMap[id]?.trim()) return;
    await apiRequest(`/api/admin/tickets/${encodeURIComponent(id)}/reply`, {
      method: 'POST',
      token: adminToken,
      body: {message: ticketReplyMap[id], status: 'Answered'},
    });
    setTicketReplyMap((prev) => ({...prev, [id]: ''}));
    await loadAdminOverview(adminToken);
    pushToast('success', `Replied to ticket ${id}.`);
  };

  const viewProof = async (filename: string) => {
    if (!adminToken) return;
    const resp = await fetch(`/api/uploads/${encodeURIComponent(filename)}`, {
      headers: {Authorization: `Bearer ${adminToken}`},
    });
    if (resp.ok) {
      const blob = await resp.blob();
      setProofUrl(URL.createObjectURL(blob));
    }
  };

  if (!adminToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-white">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-400">
            <Lock className="h-4 w-4" />
            <span>Private Admin Portal</span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold">
            {configured === false ? 'Claim Admin Passcode' : 'Admin Authentication'}
          </h1>
          <p className="mt-1.5 text-xs text-slate-400">
            {configured === false
              ? 'First-run setup: choose an admin passcode (minimum 8 characters) to lock this private admin console.'
              : 'Enter your private administrator passcode to manage public catalog, deposits, and settings.'}
          </p>

          {authError && (
            <div className="mt-4 rounded-xl border border-red-800 bg-red-950/60 px-4 py-3 text-xs text-red-200">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Admin Passcode</label>
              <input
                type="password"
                required
                minLength={8}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter passcode"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              {authLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{configured === false ? 'Claim & Enter Console' : 'Unlock Console'}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-5 block w-full text-center text-xs text-slate-400 hover:text-white"
          >
            ← Return to Public Site
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-slate-950 px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div>
            <p className="text-xs text-blue-400">Private Management Console</p>
            <h1 className="font-display text-lg font-bold">RDX OTP PANEL — Admin Sync</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => loadAdminOverview(adminToken)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
            >
              View Public Site
            </button>
            <button
              type="button"
              onClick={() => setAdminToken(null)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              Lock
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 p-6">
        {/* Site Settings Sync */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-slate-950">Public Website Settings</h2>
          <form onSubmit={handleSaveSettings} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Announcement Bar Text</label>
              <input
                type="text"
                value={settingsForm.announcement_text || ''}
                onChange={(e) => setSettingsForm((p) => ({...p, announcement_text: e.target.value}))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Announcement Bar Enabled</label>
              <select
                value={settingsForm.announcement_enabled || 'true'}
                onChange={(e) => setSettingsForm((p) => ({...p, announcement_enabled: e.target.value}))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              >
                <option value="true">Enabled</option>
                <option value="false">Hidden</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Maintenance Mode</label>
              <select
                value={settingsForm.maintenance_mode || 'false'}
                onChange={(e) => setSettingsForm((p) => ({...p, maintenance_mode: e.target.value}))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              >
                <option value="false">Normal Operation</option>
                <option value="true">Maintenance Banner Active</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Support WhatsApp</label>
              <input
                type="text"
                value={settingsForm.support_whatsapp || ''}
                onChange={(e) => setSettingsForm((p) => ({...p, support_whatsapp: e.target.value}))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Support Email</label>
              <input
                type="email"
                value={settingsForm.support_email || ''}
                onChange={(e) => setSettingsForm((p) => ({...p, support_email: e.target.value}))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {savingSettings ? 'Saving...' : 'Save & Sync Settings'}
              </button>
            </div>
          </form>
        </section>

        {/* Deposit Review Queue */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-slate-950">Deposit Requests</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Deposit ID</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Method / Ref</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.deposits || []).map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{d.id}</td>
                    <td className="px-4 py-3 text-xs">
                      @{d.username} ({d.email})
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {d.method_name} · <span className="font-mono">{d.reference_code}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                      {formatUsd(d.amount_cents)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">{d.status}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {d.proof_filename && (
                          <button
                            type="button"
                            onClick={() => viewProof(d.proof_filename!)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                            title="View Proof"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        )}
                        {d.status === 'Pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => reviewDeposit(d.id, 'Approved')}
                              className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                              title="Approve"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => reviewDeposit(d.id, 'Rejected')}
                              className="rounded-lg bg-red-600 p-1.5 text-white hover:bg-red-700"
                              title="Reject"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Support Tickets */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-slate-950">Customer Support Tickets</h2>
          <div className="mt-4 space-y-3">
            {(data?.tickets || []).map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-slate-900">
                    {t.id} · @{t.username}
                  </span>
                  <span className="text-slate-500">
                    {t.status} · Updated {formatDateTime(t.updated_at)}
                  </span>
                </div>
                <p className="mt-1 font-semibold text-sm text-slate-900">{t.subject}</p>
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={ticketReplyMap[t.id] || ''}
                    onChange={(e) => setTicketReplyMap((p) => ({...p, [t.id]: e.target.value}))}
                    placeholder="Write support reply..."
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => replyTicket(t.id)}
                    className="rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    Send Reply
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Inventory Pricing & Stock */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-slate-950">Service & Country Inventory</h2>
          <div className="mt-4 max-h-96 overflow-y-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-3 py-2.5">Country</th>
                  <th className="px-3 py-2.5">Service</th>
                  <th className="px-3 py-2.5 text-right">Price (USD)</th>
                  <th className="px-3 py-2.5 text-right">Stock</th>
                  <th className="px-3 py-2.5 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.inventory || []).slice(0, 30).map((row) => (
                  <tr key={row.id}>
                    <td className="px-3 py-2.5">
                      {row.country_flag} {row.country_name}
                    </td>
                    <td className="px-3 py-2.5 font-medium">{row.service_name}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatUsd(row.price_cents)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.stock}</td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => updateInventoryRow(row.id, {stock: row.stock === 0 ? 45 : 0})}
                        className="rounded border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50"
                      >
                        {row.stock === 0 ? 'Restock (45)' : 'Set Unavailable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {proofUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="max-w-lg rounded-2xl bg-white p-4">
            <img src={proofUrl} alt="Customer deposit proof" className="max-h-[75vh] rounded-xl object-contain" />
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(proofUrl);
                setProofUrl(null);
              }}
              className="mt-3 w-full rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

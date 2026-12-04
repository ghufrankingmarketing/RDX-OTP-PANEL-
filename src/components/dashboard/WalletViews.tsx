import React, {useMemo, useState} from 'react';
import {ArrowDownLeft, ArrowUpRight, Eye, Loader2, Upload, Wallet} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {apiRequest, formatDateTime} from '../../lib/api';
import type {DepositRecord, TransactionRecord} from '../../types';

export interface WalletData {
  balanceCents: number;
  totalDepositsCents: number;
  totalSpentCents: number;
  deposits: DepositRecord[];
  transactions: TransactionRecord[];
}

export function WalletSummaryView({
  data,
  loading,
}: {
  data: WalletData | null;
  loading: boolean;
}) {
  const {user, setDashboardTab, formatMoney} = useApp();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Available Balance</p>
          <p className="mt-2 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {formatMoney(data?.balanceCents ?? user?.wallet_balance_cents ?? 0)}
          </p>
          <button
            type="button"
            onClick={() => setDashboardTab('deposit')}
            className="mt-4 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            Deposit Funds
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Deposits</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {formatMoney(data?.totalDepositsCents ?? user?.total_deposits_cents ?? 0)}
          </p>
          <p className="mt-4 text-xs text-slate-500">Approved wallet top-ups</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Spending</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {formatMoney(data?.totalSpentCents ?? user?.total_spent_cents ?? 0)}
          </p>
          <p className="mt-4 text-xs text-slate-500">Virtual numbers & Temp Mail</p>
        </div>
      </div>

      {/* Recent Deposits */}
      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="font-display text-base font-bold text-slate-900">Deposit Requests</h2>
          <button
            type="button"
            onClick={() => setDashboardTab('deposit')}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            New Deposit
          </button>
        </div>
        {loading ? (
          <div className="p-5">
            <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : !data || data.deposits.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <Wallet className="mx-auto h-9 w-9 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">No deposits submitted yet</p>
            <p className="mt-1 text-xs text-slate-500">Submit a deposit request to fund your wallet balance.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Deposit ID</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.deposits.map((d) => (
                  <tr key={d.id}>
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900">{d.id}</td>
                    <td className="px-5 py-3 text-slate-800">{d.method_name}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-600">{d.reference_code}</td>
                    <td className="px-5 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatMoney(d.amount_cents)}
                    </td>
                    <td className="px-5 py-3 text-xs font-semibold">
                      <span
                        className={
                          d.status === 'Approved'
                            ? 'text-emerald-700'
                            : d.status === 'Rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500 tabular-nums">
                      {formatDateTime(d.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function DepositView({
  data,
  onDepositSubmitted,
}: {
  data: WalletData | null;
  onDepositSubmitted: () => void;
}) {
  const {bootstrap, token, pushToast, formatMoney, currency} = useApp();
  const methods = bootstrap?.paymentMethods || [];
  const autoGatewayEnabled = Boolean(bootstrap?.providersConfigured.paymentGateway);

  const [depositMode, setDepositMode] = useState<'manual' | 'auto'>('manual');
  const [selectedMethodId, setSelectedMethodId] = useState<number>(() => methods[0]?.id || 0);
  const [amountDollars, setAmountDollars] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [proofBase64, setProofBase64] = useState<string>('');
  const [proofFileName, setProofFileName] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);

  const selectedMethod = useMemo(
    () => methods.find((m) => m.id === selectedMethodId) || methods[0],
    [methods, selectedMethodId],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      pushToast('error', 'Please upload a PNG, JPG, or WEBP screenshot.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      pushToast('error', 'Payment proof image must be under 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProofBase64(reader.result);
        setProofFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (depositMode === 'auto') {
      setSubmitting(true);
      try {
        const res = await apiRequest<{depositId: string; checkoutUrl: string}>('/api/payments/create-checkout', {
          method: 'POST',
          token,
          body: {amountDollars: Number(amountDollars)},
        });
        if (res.checkoutUrl && res.checkoutUrl.startsWith('https://')) {
          onDepositSubmitted();
          window.location.assign(res.checkoutUrl);
          return;
        }
        throw new Error('Gateway did not return a valid HTTPS checkout link.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Unable to start instant checkout.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!selectedMethod) return;
    if (!proofBase64) {
      pushToast('error', 'Please upload your payment proof screenshot.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/deposits', {
        method: 'POST',
        token,
        body: {
          paymentMethodId: selectedMethod.id,
          amountDollars: Number(amountDollars),
          referenceCode,
          proofImageBase64: proofBase64,
        },
      });
      setAmountDollars('');
      setReferenceCode('');
      setProofBase64('');
      setProofFileName('');
      onDepositSubmitted();
      pushToast('success', 'Deposit request submitted! Pending verification.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to submit deposit.');
    } finally {
      setSubmitting(false);
    }
  };

  const viewProof = async (filename: string) => {
    if (!token) return;
    try {
      const resp = await fetch(`/api/uploads/${encodeURIComponent(filename)}`, {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (!resp.ok) throw new Error('Unable to load proof');
      const blob = await resp.blob();
      setProofPreviewUrl(URL.createObjectURL(blob));
    } catch {
      pushToast('error', 'Unable to preview payment proof.');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Deposit Form */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6">
        <h2 className="font-display text-lg font-bold text-slate-950">Submit Wallet Deposit</h2>
        <p className="mt-1 text-xs text-slate-500">
          {autoGatewayEnabled
            ? 'Pay instantly via automated gateway or submit a manual transfer receipt.'
            : 'Select an admin-verified payment method, transfer funds, and upload your receipt proof.'}
        </p>

        {autoGatewayEnabled && (
          <div className="mt-4 flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setDepositMode('auto')}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                depositMode === 'auto' ? 'bg-blue-700 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Instant Auto-Pay
            </button>
            <button
              type="button"
              onClick={() => setDepositMode('manual')}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                depositMode === 'manual' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Manual Transfer + Proof
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {depositMode === 'auto' && autoGatewayEnabled ? (
            <>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
                <p className="font-semibold">Automatic Instant Credit</p>
                <p className="mt-1 leading-relaxed text-emerald-900">
                  Your wallet credits automatically as soon as the payment gateway confirms your payment.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Amount (USD Base)</label>
                <input
                  type="number"
                  step="0.01"
                  min={2}
                  required
                  value={amountDollars}
                  onChange={(e) => setAmountDollars(e.target.value)}
                  placeholder="e.g. 10.00"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                {currency !== 'USD' && Number(amountDollars) > 0 && (
                  <p className="mt-1 font-mono text-[11px] text-blue-700 tabular-nums">
                    ≈ {formatMoney(Math.round(Number(amountDollars) * 100))} ({currency})
                  </p>
                )}
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{submitting ? 'Opening Checkout...' : 'Continue to Instant Checkout'}</span>
              </button>
            </>
          ) : (
            <>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Payment Method</label>
            <select
              value={selectedMethod?.id || ''}
              onChange={(e) => setSelectedMethodId(Number(e.target.value))}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              {methods.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} (Min {formatMoney(m.min_amount_cents)})
                </option>
              ))}
            </select>
          </div>

          {selectedMethod && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-950">
              <p className="font-semibold">Payment Instructions</p>
              <p className="mt-1.5">
                <span className="text-blue-800">Account Title:</span>{' '}
                <strong className="font-semibold">{selectedMethod.account_title}</strong>
              </p>
              <p className="mt-0.5">
                <span className="text-blue-800">Account / Number:</span>{' '}
                <strong className="font-mono font-semibold">{selectedMethod.account_number}</strong>
              </p>
              <p className="mt-2 leading-relaxed text-blue-900">{selectedMethod.instructions}</p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Amount (USD Base)</label>
              <input
                type="number"
                step="0.01"
                min={selectedMethod ? selectedMethod.min_amount_cents / 100 : 1}
                required
                value={amountDollars}
                onChange={(e) => setAmountDollars(e.target.value)}
                placeholder="e.g. 10.00"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              {currency !== 'USD' && Number(amountDollars) > 0 && (
                <p className="mt-1 font-mono text-[11px] text-blue-700 tabular-nums">
                  ≈ {formatMoney(Math.round(Number(amountDollars) * 100))} ({currency})
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Transaction Reference</label>
              <input
                type="text"
                required
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder="TXID / Reference #"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Upload Payment Proof</label>
            <label className="mt-1.5 flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600 transition-colors hover:border-blue-400 hover:bg-blue-50/40">
              <span className="flex items-center gap-2 truncate">
                <Upload className="h-4 w-4 shrink-0 text-blue-700" />
                <span className="truncate">{proofFileName || 'Choose PNG, JPG, or WEBP receipt (max 2MB)'}</span>
              </span>
              <span className="font-semibold text-blue-700">Browse</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileChange} className="hidden" />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedMethod}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitting ? 'Submitting Request...' : 'Submit Deposit Request'}</span>
          </button>
          </>
          )}
        </form>
      </div>

      {/* Deposit History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6">
        <h2 className="font-display text-lg font-bold text-slate-950">Deposit Status History</h2>
        <p className="mt-1 text-xs text-slate-500">Track verification status for every submitted deposit.</p>

        {!data || data.deposits.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">No deposit requests submitted yet.</div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {data.deposits.map((dep) => (
              <div key={dep.id} className="flex items-start justify-between gap-4 py-3.5">
                <div>
                  <p className="font-mono text-xs font-semibold text-slate-900">
                    {dep.id} · {dep.method_name}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">Ref: {dep.reference_code}</p>
                  {dep.admin_note && <p className="mt-1 text-xs text-slate-600">Note: {dep.admin_note}</p>}
                  <p className="mt-1 font-mono text-[11px] text-slate-400">{formatDateTime(dep.created_at)}</p>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="font-mono text-sm font-bold text-slate-950 tabular-nums">
                    {formatMoney(dep.amount_cents)}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      dep.status === 'Approved'
                        ? 'text-emerald-700'
                        : dep.status === 'Rejected'
                          ? 'text-red-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {dep.status}
                  </span>
                  {dep.proof_filename && (
                    <button
                      type="button"
                      onClick={() => viewProof(dep.proof_filename!)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Proof</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {proofPreviewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="max-w-lg rounded-2xl bg-white p-4">
            <img src={proofPreviewUrl} alt="Submitted payment proof" className="max-h-[75vh] rounded-xl object-contain" />
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(proofPreviewUrl);
                setProofPreviewUrl(null);
              }}
              className="mt-3 w-full rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white"
            >
              Close Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function TransactionsView({
  transactions,
  loading,
}: {
  transactions: TransactionRecord[];
  loading: boolean;
}) {
  const {formatMoney} = useApp();
  const [typeFilter, setTypeFilter] = useState<'all' | 'deposit' | 'purchase' | 'refund'>('all');

  const filtered = useMemo(() => {
    if (typeFilter === 'all') return transactions;
    return transactions.filter((t) => t.type === typeFilter);
  }, [transactions, typeFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="font-display text-base font-bold text-slate-900">Transaction History</h2>
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
          {(['all', 'deposit', 'purchase', 'refund'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                typeFilter === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3.5">Transaction ID</th>
                <th className="px-5 py-3.5">Type</th>
                <th className="px-5 py-3.5">Description</th>
                <th className="px-5 py-3.5 text-right">Amount</th>
                <th className="px-5 py-3.5 text-right">Balance After</th>
                <th className="px-5 py-3.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    Loading transactions...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                    No matching transactions recorded yet.
                  </td>
                </tr>
              ) : (
                filtered.map((txn) => (
                  <tr key={txn.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {txn.id}
                    </td>
                    <td className="px-5 py-3.5 capitalize whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        {txn.amount_cents >= 0 ? (
                          <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5 text-slate-500" />
                        )}
                        {txn.type}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{txn.description}</td>
                    <td
                      className={`px-5 py-3.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        txn.amount_cents >= 0 ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {txn.amount_cents >= 0 ? `+${formatMoney(txn.amount_cents)}` : formatMoney(txn.amount_cents)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatMoney(txn.balance_after_cents)}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDateTime(txn.created_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

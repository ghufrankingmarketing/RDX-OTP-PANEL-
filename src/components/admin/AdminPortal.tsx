import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Bell,
  Check,
  Copy,
  CreditCard,
  DollarSign,
  Eye,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {apiRequest, formatDateTime, formatUsd} from '../../lib/api';
import {signInWithGooglePopup} from '../../lib/firebase';
import {BrandMark} from '../common/BrandMark';

type AdminTab = 'overview' | 'providers' | 'catalog' | 'payments' | 'deposits' | 'tickets' | 'settings';

interface AdminProvider {
  provider_type: 'sms' | 'tempmail';
  provider_name: string;
  base_url: string;
  auth_mode: 'rest_bearer' | 'query_api';
  has_api_key: boolean;
  masked_key: string;
  profit_margin_percent: number;
  enabled: number;
  updated_at: string;
}

interface AdminPaymentGateway {
  gateway_name: string;
  checkout_url: string;
  has_api_key: boolean;
  masked_api_key: string;
  has_webhook_secret: boolean;
  masked_webhook_secret: string;
  min_amount_cents: number;
  enabled: number;
  updated_at: string;
}

interface AdminOverview {
  settings: Record<string, string>;
  currencyRates: Record<string, number>;
  providers: AdminProvider[];
  paymentGateway?: AdminPaymentGateway;
  providersStatus: {
    sms: boolean;
    tempmail: boolean;
    paymentGateway: boolean;
  };
  countries: Array<{
    id: number;
    code: string;
    name: string;
    flag: string;
    dial_code: string;
    enabled: number;
  }>;
  services: Array<{
    id: number;
    slug: string;
    name: string;
    category: string;
    description: string;
    enabled: number;
  }>;
  inventory: Array<{
    id: number;
    country_id: number;
    service_id: number;
    country_name: string;
    country_flag: string;
    service_name: string;
    cost_cents: number;
    price_cents: number;
    stock: number;
    enabled: number;
  }>;
  tempmailDomains: Array<{
    id: number;
    domain: string;
    price_cents: number;
    ttl_minutes: number;
    enabled: number;
    provider_supported: number;
  }>;
  paymentMethods: Array<{
    id: number;
    name: string;
    account_title: string;
    account_number: string;
    instructions: string;
    min_amount_cents: number;
    max_amount_cents: number;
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
    admin_note: string | null;
    created_at: string;
  }>;
  tickets: Array<{
    id: string;
    username: string;
    email: string;
    subject: string;
    category: string;
    priority: string;
    status: string;
    updated_at: string;
    messages: Array<{
      id: number;
      sender_role: 'user' | 'support';
      sender_name: string;
      message: string;
      created_at: string;
    }>;
  }>;
  users: Array<{
    id: number;
    full_name: string;
    username: string;
    email: string;
    auth_provider: string;
    email_verified: number;
    wallet_balance_cents: number;
    total_deposits_cents: number;
    total_spent_cents: number;
    created_at: string;
  }>;
  orders: Array<{
    id: string;
    username: string;
    country_flag: string;
    country_name: string;
    service_name: string;
    phone_number: string | null;
    otp_code: string | null;
    price_cents: number;
    status: string;
    created_at: string;
  }>;
  contactMessages: Array<{
    id: number;
    name: string;
    email: string;
    subject: string;
    message: string;
    created_at: string;
  }>;
}

const CURRENCY_KEYS = ['USD', 'PKR', 'IDR', 'EUR', 'GBP', 'AED', 'INR'] as const;

export function AdminPortal() {
  const {navigate, refreshBootstrap, pushToast} = useApp();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [googleAdminEnabled, setGoogleAdminEnabled] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [googleAuthLoading, setGoogleAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);

  // Forms & interactive states
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});
  const [ratesForm, setRatesForm] = useState<Record<string, string>>({});
  const [savingSettings, setSavingSettings] = useState(false);

  // Broadcast
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  // Providers
  const [providerForms, setProviderForms] = useState<
    Record<
      'sms' | 'tempmail',
      {
        providerName: string;
        baseUrl: string;
        apiKey: string;
        authMode: 'rest_bearer' | 'query_api';
        profitMarginPercent: string;
        enabled: boolean;
      }
    >
  >({
    sms: {providerName: '', baseUrl: '', apiKey: '', authMode: 'rest_bearer', profitMarginPercent: '25', enabled: false},
    tempmail: {
      providerName: '',
      baseUrl: '',
      apiKey: '',
      authMode: 'rest_bearer',
      profitMarginPercent: '20',
      enabled: false,
    },
  });
  const [globalMargin, setGlobalMargin] = useState('25');
  const [applyingMargin, setApplyingMargin] = useState(false);

  // Automated Payment Gateway
  const [gatewayForm, setGatewayForm] = useState({
    gatewayName: 'Cryptomus / NOWPayments / Custom Gateway',
    checkoutUrl: '',
    apiKey: '',
    webhookSecret: '',
    minUsd: '2.00',
    enabled: false,
  });
  const [savingGateway, setSavingGateway] = useState(false);

  // Catalog forms
  const [newCountry, setNewCountry] = useState({code: '', name: '', flag: '', dialCode: ''});
  const [newService, setNewService] = useState({slug: '', name: '', description: ''});
  const [newRoute, setNewRoute] = useState({countryId: '', serviceId: '', costUsd: '0.50', priceUsd: '0.75', stock: '25'});
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryDrafts, setInventoryDrafts] = useState<Record<number, {costUsd: string; priceUsd: string; stock: string}>>({});
  const [newDomain, setNewDomain] = useState({domain: '', priceUsd: '0.00', ttlMinutes: '60'});

  // Payment methods
  const [newMethod, setNewMethod] = useState({
    name: '',
    accountTitle: '',
    accountNumber: '',
    instructions: '',
    minUsd: '2.00',
    maxUsd: '1000.00',
  });
  const [methodDrafts, setMethodDrafts] = useState<
    Record<number, {accountTitle: string; accountNumber: string; instructions: string; minUsd: string; maxUsd: string}>
  >({});

  // Deposits & Users
  const [depositNotes, setDepositNotes] = useState<Record<string, string>>({});
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [walletAdjustments, setWalletAdjustments] = useState<Record<number, {amountUsd: string; note: string}>>({});

  // Tickets
  const [ticketReplyMap, setTicketReplyMap] = useState<Record<string, string>>({});
  const [expandedTickets, setExpandedTickets] = useState<Record<string, boolean>>({});

  useEffect(() => {
    apiRequest<{configured: boolean; googleAdminEnabled?: boolean}>('/api/admin/status')
      .then((res) => {
        setConfigured(res.configured);
        setGoogleAdminEnabled(Boolean(res.googleAdminEnabled));
      })
      .catch(() => setConfigured(true));
  }, []);

  const hydrateFromOverview = useCallback((ov: AdminOverview) => {
    setData(ov);
    setSettingsForm(ov.settings);

    const nextRates: Record<string, string> = {};
    for (const k of CURRENCY_KEYS) {
      nextRates[k] = String(ov.currencyRates?.[k] ?? (k === 'USD' ? 1 : ''));
    }
    setRatesForm(nextRates);

    const smsP = ov.providers.find((p) => p.provider_type === 'sms');
    const mailP = ov.providers.find((p) => p.provider_type === 'tempmail');
    setProviderForms({
      sms: {
        providerName: smsP?.provider_name || 'Primary SMS Gateway',
        baseUrl: smsP?.base_url || '',
        apiKey: '',
        authMode: smsP?.auth_mode === 'query_api' ? 'query_api' : 'rest_bearer',
        profitMarginPercent: String(smsP?.profit_margin_percent ?? 25),
        enabled: Boolean(smsP?.enabled),
      },
      tempmail: {
        providerName: mailP?.provider_name || 'Primary TempMail API',
        baseUrl: mailP?.base_url || '',
        apiKey: '',
        authMode: mailP?.auth_mode === 'query_api' ? 'query_api' : 'rest_bearer',
        profitMarginPercent: String(mailP?.profit_margin_percent ?? 20),
        enabled: Boolean(mailP?.enabled),
      },
    });

    if (ov.paymentGateway) {
      setGatewayForm({
        gatewayName: ov.paymentGateway.gateway_name || 'Automated Payment Gateway',
        checkoutUrl: ov.paymentGateway.checkout_url || '',
        apiKey: '',
        webhookSecret: '',
        minUsd: ((ov.paymentGateway.min_amount_cents || 200) / 100).toFixed(2),
        enabled: Boolean(ov.paymentGateway.enabled),
      });
    }

    const invMap: Record<number, {costUsd: string; priceUsd: string; stock: string}> = {};
    for (const row of ov.inventory) {
      invMap[row.id] = {
        costUsd: ((row.cost_cents ?? Math.round(row.price_cents * 0.78)) / 100).toFixed(2),
        priceUsd: (row.price_cents / 100).toFixed(2),
        stock: String(row.stock),
      };
    }
    setInventoryDrafts(invMap);

    const pmMap: Record<number, {accountTitle: string; accountNumber: string; instructions: string; minUsd: string; maxUsd: string}> = {};
    for (const pm of ov.paymentMethods) {
      pmMap[pm.id] = {
        accountTitle: pm.account_title,
        accountNumber: pm.account_number,
        instructions: pm.instructions,
        minUsd: (pm.min_amount_cents / 100).toFixed(2),
        maxUsd: (pm.max_amount_cents / 100).toFixed(2),
      };
    }
    setMethodDrafts(pmMap);

    if (ov.countries.length > 0 && ov.services.length > 0) {
      setNewRoute((prev) => ({
        ...prev,
        countryId: prev.countryId || String(ov.countries[0].id),
        serviceId: prev.serviceId || String(ov.services[0].id),
      }));
    }
  }, []);

  const loadAdminOverview = useCallback(
    async (tok: string) => {
      setLoading(true);
      try {
        const ov = await apiRequest<AdminOverview>('/api/admin/overview', {token: tok});
        hydrateFromOverview(ov);
      } catch {
        setAdminToken(null);
      } finally {
        setLoading(false);
      }
    },
    [hydrateFromOverview],
  );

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

  const handleGoogleAdminLogin = async () => {
    setAuthError(null);
    setGoogleAuthLoading(true);
    try {
      const {idToken} = await signInWithGooglePopup();
      const res = await apiRequest<{token: string}>('/api/admin/google-login', {
        method: 'POST',
        body: {idToken},
      });
      setAdminToken(res.token);
      await loadAdminOverview(res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Super Admin verification failed.');
    } finally {
      setGoogleAuthLoading(false);
    }
  };

  const syncAll = async () => {
    if (!adminToken) return;
    await Promise.all([loadAdminOverview(adminToken), refreshBootstrap()]);
  };

  // Actions
  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSendingBroadcast(true);
    try {
      const res = await apiRequest<{recipients: number}>('/api/admin/notifications/broadcast', {
        method: 'POST',
        token: adminToken,
        body: {title: broadcastTitle, message: broadcastMessage},
      });
      setBroadcastTitle('');
      setBroadcastMessage('');
      pushToast('success', `Notification sent to ${res.recipients} customer(s).`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Broadcast failed.');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleSaveProvider = async (type: 'sms' | 'tempmail', e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const form = providerForms[type];
    try {
      await apiRequest(`/api/admin/providers/${type}`, {
        method: 'PUT',
        token: adminToken,
        body: {
          providerName: form.providerName,
          baseUrl: form.baseUrl,
          apiKey: form.apiKey,
          authMode: form.authMode,
          profitMarginPercent: Number(form.profitMarginPercent),
          enabled: form.enabled,
        },
      });
      await syncAll();
      pushToast('success', `${type === 'sms' ? 'SMS' : 'Temp Mail'} provider configuration saved.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to save provider.');
    }
  };

  const handleSaveGateway = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingGateway(true);
    try {
      await apiRequest('/api/admin/payment-gateway', {
        method: 'PUT',
        token: adminToken,
        body: {
          gatewayName: gatewayForm.gatewayName,
          checkoutUrl: gatewayForm.checkoutUrl,
          apiKey: gatewayForm.apiKey,
          webhookSecret: gatewayForm.webhookSecret,
          minAmountCents: Math.max(50, Math.round(Number(gatewayForm.minUsd) * 100)),
          enabled: gatewayForm.enabled,
        },
      });
      await syncAll();
      pushToast('success', 'Automated Payment Gateway settings saved.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to save payment gateway.');
    } finally {
      setSavingGateway(false);
    }
  };

  const handleApplyGlobalMargin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setApplyingMargin(true);
    try {
      const res = await apiRequest<{updatedCount: number}>('/api/admin/inventory/apply-margin', {
        method: 'POST',
        token: adminToken,
        body: {marginPercent: Number(globalMargin)},
      });
      await syncAll();
      pushToast('success', `Applied ${globalMargin}% profit margin across ${res.updatedCount} routes.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to apply margin.');
    } finally {
      setApplyingMargin(false);
    }
  };

  const handleAddCountry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await apiRequest('/api/admin/countries', {
        method: 'POST',
        token: adminToken,
        body: newCountry,
      });
      setNewCountry({code: '', name: '', flag: '', dialCode: ''});
      await syncAll();
      pushToast('success', 'Country added to catalog.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not add country.');
    }
  };

  const toggleCountry = async (id: number, currentEnabled: number) => {
    if (!adminToken) return;
    await apiRequest(`/api/admin/countries/${id}`, {
      method: 'PATCH',
      token: adminToken,
      body: {enabled: currentEnabled !== 1},
    });
    await syncAll();
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await apiRequest('/api/admin/services', {
        method: 'POST',
        token: adminToken,
        body: newService,
      });
      setNewService({slug: '', name: '', description: ''});
      await syncAll();
      pushToast('success', 'Service added to catalog.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not add service.');
    }
  };

  const toggleService = async (id: number, currentEnabled: number) => {
    if (!adminToken) return;
    await apiRequest(`/api/admin/services/${id}`, {
      method: 'PATCH',
      token: adminToken,
      body: {enabled: currentEnabled !== 1},
    });
    await syncAll();
  };

  const handleAddRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await apiRequest('/api/admin/inventory', {
        method: 'POST',
        token: adminToken,
        body: {
          countryId: Number(newRoute.countryId),
          serviceId: Number(newRoute.serviceId),
          costCents: Math.round(Number(newRoute.costUsd) * 100),
          priceCents: Math.round(Number(newRoute.priceUsd) * 100),
          stock: Math.max(0, Math.round(Number(newRoute.stock))),
        },
      });
      await syncAll();
      pushToast('success', 'Route created / updated.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to save route.');
    }
  };

  const handleSaveInventoryRow = async (id: number) => {
    if (!adminToken) return;
    const draft = inventoryDrafts[id];
    if (!draft) return;
    try {
      await apiRequest(`/api/admin/inventory/${id}`, {
        method: 'PATCH',
        token: adminToken,
        body: {
          costCents: Math.max(0, Math.round(Number(draft.costUsd) * 100)),
          priceCents: Math.max(0, Math.round(Number(draft.priceUsd) * 100)),
          stock: Math.max(0, Math.round(Number(draft.stock))),
        },
      });
      await syncAll();
      pushToast('success', 'Route pricing & stock updated.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const toggleInventoryRow = async (id: number, currentEnabled: number) => {
    if (!adminToken) return;
    await apiRequest(`/api/admin/inventory/${id}`, {
      method: 'PATCH',
      token: adminToken,
      body: {enabled: currentEnabled !== 1},
    });
    await syncAll();
  };

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await apiRequest('/api/admin/tempmail-domains', {
        method: 'POST',
        token: adminToken,
        body: {
          domain: newDomain.domain,
          priceCents: Math.max(0, Math.round(Number(newDomain.priceUsd) * 100)),
          ttlMinutes: Math.max(5, Math.round(Number(newDomain.ttlMinutes))),
        },
      });
      setNewDomain({domain: '', priceUsd: '0.00', ttlMinutes: '60'});
      await syncAll();
      pushToast('success', 'Temp Mail domain added.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not add domain.');
    }
  };

  const toggleDomain = async (id: number, currentEnabled: number) => {
    if (!adminToken) return;
    await apiRequest(`/api/admin/tempmail-domains/${id}`, {
      method: 'PATCH',
      token: adminToken,
      body: {enabled: currentEnabled !== 1},
    });
    await syncAll();
  };

  const handleAddPaymentMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await apiRequest('/api/admin/payment-methods', {
        method: 'POST',
        token: adminToken,
        body: {
          name: newMethod.name,
          accountTitle: newMethod.accountTitle,
          accountNumber: newMethod.accountNumber,
          instructions: newMethod.instructions,
          minAmountCents: Math.max(50, Math.round(Number(newMethod.minUsd) * 100)),
          maxAmountCents: Math.max(100, Math.round(Number(newMethod.maxUsd) * 100)),
        },
      });
      setNewMethod({name: '', accountTitle: '', accountNumber: '', instructions: '', minUsd: '2.00', maxUsd: '1000.00'});
      await syncAll();
      pushToast('success', 'Payment method added and published.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not add payment method.');
    }
  };

  const handleSavePaymentMethod = async (id: number) => {
    if (!adminToken) return;
    const draft = methodDrafts[id];
    if (!draft) return;
    try {
      await apiRequest(`/api/admin/payment-methods/${id}`, {
        method: 'PATCH',
        token: adminToken,
        body: {
          accountTitle: draft.accountTitle,
          accountNumber: draft.accountNumber,
          instructions: draft.instructions,
          minAmountCents: Math.max(50, Math.round(Number(draft.minUsd) * 100)),
          maxAmountCents: Math.max(100, Math.round(Number(draft.maxUsd) * 100)),
        },
      });
      await syncAll();
      pushToast('success', 'Payment method updated.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const togglePaymentMethod = async (id: number, currentEnabled: number) => {
    if (!adminToken) return;
    await apiRequest(`/api/admin/payment-methods/${id}`, {
      method: 'PATCH',
      token: adminToken,
      body: {enabled: currentEnabled !== 1},
    });
    await syncAll();
  };

  const deletePaymentMethod = async (id: number) => {
    if (!adminToken) return;
    await apiRequest(`/api/admin/payment-methods/${id}`, {
      method: 'DELETE',
      token: adminToken,
    });
    await syncAll();
    pushToast('info', 'Payment method removed.');
  };

  const reviewDeposit = async (id: string, decision: 'Approved' | 'Rejected') => {
    if (!adminToken) return;
    try {
      await apiRequest(`/api/admin/deposits/${encodeURIComponent(id)}/review`, {
        method: 'POST',
        token: adminToken,
        body: {decision, adminNote: depositNotes[id] || ''},
      });
      await loadAdminOverview(adminToken);
      pushToast('success', `Deposit ${id} ${decision.toLowerCase()}.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Review failed.');
    }
  };

  const handleAdjustWallet = async (userId: number) => {
    if (!adminToken) return;
    const adj = walletAdjustments[userId];
    if (!adj || !adj.amountUsd) return;
    try {
      await apiRequest(`/api/admin/users/${userId}/adjust-wallet`, {
        method: 'POST',
        token: adminToken,
        body: {amountDollars: Number(adj.amountUsd), note: adj.note},
      });
      setWalletAdjustments((p) => ({...p, [userId]: {amountUsd: '', note: ''}}));
      await loadAdminOverview(adminToken);
      pushToast('success', 'Customer wallet balance adjusted.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Adjustment failed.');
    }
  };

  const replyTicket = async (id: string, status: 'Answered' | 'Closed' = 'Answered') => {
    if (!adminToken || !ticketReplyMap[id]?.trim()) return;
    try {
      await apiRequest(`/api/admin/tickets/${encodeURIComponent(id)}/reply`, {
        method: 'POST',
        token: adminToken,
        body: {message: ticketReplyMap[id], status},
      });
      setTicketReplyMap((prev) => ({...prev, [id]: ''}));
      await loadAdminOverview(adminToken);
      pushToast('success', `Replied to ticket ${id}.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Reply failed.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingSettings(true);
    try {
      const parsedRates: Record<string, number> = {USD: 1};
      for (const k of CURRENCY_KEYS) {
        if (k === 'USD') continue;
        const val = Number(ratesForm[k]);
        if (Number.isFinite(val) && val > 0) {
          parsedRates[k] = val;
        }
      }
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        token: adminToken,
        body: {
          ...settingsForm,
          currency_rates: JSON.stringify(parsedRates),
        },
      });
      await syncAll();
      pushToast('success', 'Brand, currency rates & site settings synced live.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingSettings(false);
    }
  };

  const viewProof = async (filename: string) => {
    if (!adminToken) return;
    const resp = await fetch(`/api/uploads/${encodeURIComponent(filename)}`, {
      headers: {Authorization: `Bearer ${adminToken}`},
    });
    if (resp.ok) {
      const blob = await resp.blob();
      setProofUrl(URL.createObjectURL(blob));
    } else {
      pushToast('error', 'Unable to load payment proof.');
    }
  };

  const filteredInventory = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    const list = data?.inventory || [];
    if (!q) return list;
    return list.filter(
      (r) => r.country_name.toLowerCase().includes(q) || r.service_name.toLowerCase().includes(q),
    );
  }, [data?.inventory, inventorySearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const list = data?.users || [];
    if (!q) return list;
    return list.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.full_name.toLowerCase().includes(q),
    );
  }, [data?.users, userSearch]);

  // =========================================================================
  // PRIVATE SUPER ADMIN AUTHENTICATION GATE
  // =========================================================================
  if (!adminToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#061128] px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0B1B3B] p-8 text-white shadow-2xl">
          <div className="flex items-center justify-between">
            <BrandMark name="RDX SUPER ADMIN" lightText />
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-[11px] font-semibold text-blue-300">
              <Lock className="h-3.5 w-3.5" />
              Private
            </span>
          </div>

          <h1 className="mt-6 font-display text-2xl font-bold">
            {configured === false ? 'Claim Super Admin Passcode' : 'Super Admin Access'}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {configured === false
              ? 'First-run setup: choose a private administrator passcode (minimum 8 characters) or verify with the authorized owner Google account.'
              : 'Authenticate with your private passcode or authorized owner Google account to manage providers, profits, pricing, deposits, and brand settings.'}
          </p>

          {authError && (
            <div className="mt-4 rounded-xl border border-red-800 bg-red-950/60 px-4 py-3 text-xs text-red-200">
              {authError}
            </div>
          )}

          {googleAdminEnabled && (
            <div className="mt-5">
              <button
                type="button"
                disabled={googleAuthLoading}
                onClick={handleGoogleAdminLogin}
                className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-60"
              >
                {googleAuthLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                ) : (
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                    />
                  </svg>
                )}
                <span>{googleAuthLoading ? 'Verifying Owner...' : 'Continue with Google (Owner)'}</span>
              </button>

              <div className="my-5 flex items-center gap-3 text-[11px] text-slate-400">
                <div className="h-px flex-1 bg-slate-800" />
                <span>or unlock with passcode</span>
                <div className="h-px flex-1 bg-slate-800" />
              </div>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Admin Passcode</label>
              <input
                type="password"
                required
                minLength={8}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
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

  const pendingDepositsCount = (data?.deposits || []).filter((d) => d.status === 'Pending').length;
  const openTicketsCount = (data?.tickets || []).filter((t) => t.status !== 'Closed').length;

  const tabs: Array<{id: AdminTab; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'overview', label: 'Overview', icon: ShieldCheck},
    {id: 'providers', label: 'APIs & Margin', icon: KeyRound},
    {id: 'catalog', label: 'Services & Stock', icon: Package},
    {id: 'payments', label: 'Payments', icon: CreditCard},
    {id: 'deposits', label: `Deposits & Users (${pendingDepositsCount})`, icon: Users},
    {id: 'tickets', label: `Tickets (${openTicketsCount})`, icon: MessageSquare},
    {id: 'settings', label: 'Brand & Currencies', icon: Settings},
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-[#071530] px-4 py-3.5 text-white sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BrandMark name={settingsForm.brand_name || 'RDX OTP PANEL'} logoUrl={settingsForm.logo_url} lightText />
            <span className="hidden rounded-lg border border-blue-500/30 bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-200 sm:inline-block">
              Super Admin Console
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={syncAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
            >
              Public Site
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

        {/* Navigation Tabs */}
        <div className="mx-auto mt-3 flex max-w-7xl gap-1.5 overflow-x-auto pb-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        {/* 1. OVERVIEW & BROADCAST */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Registered Customers</p>
                <p className="mt-2 font-mono text-2xl font-bold text-slate-950 tabular-nums">
                  {data?.users.length ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Recent Orders</p>
                <p className="mt-2 font-mono text-2xl font-bold text-blue-700 tabular-nums">
                  {data?.orders.length ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Pending Deposits</p>
                <p className="mt-2 font-mono text-2xl font-bold text-amber-600 tabular-nums">
                  {pendingDepositsCount}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Open Support Tickets</p>
                <p className="mt-2 font-mono text-2xl font-bold text-slate-950 tabular-nums">{openTicketsCount}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Provider Integrations</p>
                <p className="mt-2 text-xs font-semibold text-slate-800">
                  SMS: {data?.providersStatus.sms ? 'Connected' : 'Pending'} · Mail:{' '}
                  {data?.providersStatus.tempmail ? 'Connected' : 'Pending'}
                </p>
              </div>
            </div>

            {/* Broadcast Notification */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-blue-700" />
                <h2 className="font-display text-base font-bold text-slate-950">
                  Broadcast Notification to All Customers
                </h2>
              </div>
              <form onSubmit={handleBroadcast} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
                <input
                  type="text"
                  required
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="Notification title (e.g. New UK WhatsApp Stock Added)"
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm sm:col-span-4"
                />
                <input
                  type="text"
                  required
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="Write announcement message..."
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm sm:col-span-6"
                />
                <button
                  type="submit"
                  disabled={sendingBroadcast}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 sm:col-span-2"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{sendingBroadcast ? 'Sending...' : 'Broadcast'}</span>
                </button>
              </form>
            </section>

            {/* Recent Orders */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-950">Live Customer Orders Monitor</h2>
              {!data || data.orders.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">No orders have been placed yet.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                        <th className="px-3 py-2.5">Order ID</th>
                        <th className="px-3 py-2.5">Customer</th>
                        <th className="px-3 py-2.5">Service / Country</th>
                        <th className="px-3 py-2.5">Number / OTP</th>
                        <th className="px-3 py-2.5 text-right">Price</th>
                        <th className="px-3 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.orders.slice(0, 20).map((o) => (
                        <tr key={o.id}>
                          <td className="px-3 py-2.5 font-mono font-semibold">{o.id}</td>
                          <td className="px-3 py-2.5">@{o.username}</td>
                          <td className="px-3 py-2.5">
                            {o.country_flag} {o.service_name} · {o.country_name}
                          </td>
                          <td className="px-3 py-2.5 font-mono">
                            {o.phone_number || '—'} {o.otp_code ? `→ ${o.otp_code}` : ''}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                            {formatUsd(o.price_cents)}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-blue-700">{o.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* 2. API PROVIDERS & PROFIT MARGIN */}
        {activeTab === 'providers' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {(['sms', 'tempmail'] as const).map((type) => {
                const existing = data?.providers.find((p) => p.provider_type === type);
                const form = providerForms[type];
                return (
                  <form
                    key={type}
                    onSubmit={(e) => handleSaveProvider(type, e)}
                    className="rounded-2xl border border-slate-200 bg-white p-6"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="font-display text-base font-bold text-slate-950">
                          {type === 'sms' ? 'SMS Numbers Provider API' : 'Temporary Email Provider API'}
                        </h2>
                        <p className="text-xs text-slate-500">
                          Connect your partner HTTPS API endpoint & secret key.
                        </p>
                      </div>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          existing?.has_api_key && existing?.enabled
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {existing?.has_api_key && existing?.enabled ? 'Connected' : 'Standby'}
                      </span>
                    </div>

                    <div className="mt-5 space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Provider Name</label>
                        <input
                          type="text"
                          value={form.providerName}
                          onChange={(e) =>
                            setProviderForms((p) => ({...p, [type]: {...p[type], providerName: e.target.value}}))
                          }
                          placeholder="e.g. Partner OTP Gateway"
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          API Base URL (HTTPS required)
                        </label>
                        <input
                          type="url"
                          value={form.baseUrl}
                          onChange={(e) =>
                            setProviderForms((p) => ({...p, [type]: {...p[type], baseUrl: e.target.value}}))
                          }
                          placeholder="https://api.yourprovider.com"
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          API Key{' '}
                          {existing?.masked_key && (
                            <span className="font-mono text-slate-400">(Saved: {existing.masked_key})</span>
                          )}
                        </label>
                        <input
                          type="password"
                          value={form.apiKey}
                          onChange={(e) =>
                            setProviderForms((p) => ({...p, [type]: {...p[type], apiKey: e.target.value}}))
                          }
                          placeholder={existing?.has_api_key ? 'Leave blank to keep existing API key' : 'Paste API secret key'}
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm"
                        />
                      </div>

                      {type === 'sms' && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700">API Protocol Format</label>
                          <select
                            value={form.authMode}
                            onChange={(e) =>
                              setProviderForms((p) => ({
                                ...p,
                                [type]: {
                                  ...p[type],
                                  authMode: e.target.value === 'query_api' ? 'query_api' : 'rest_bearer',
                                },
                              }))
                            }
                            className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                          >
                            <option value="rest_bearer">REST JSON API (Bearer Token)</option>
                            <option value="query_api">SMS-Activate / Reseller Query API (?action=getNumber)</option>
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700">Default Markup (%)</label>
                          <input
                            type="number"
                            min={0}
                            max={500}
                            value={form.profitMarginPercent}
                            onChange={(e) =>
                              setProviderForms((p) => ({
                                ...p,
                                [type]: {...p[type], profitMarginPercent: e.target.value},
                              }))
                            }
                            className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm"
                          />
                        </div>
                        <div className="flex items-end pb-2">
                          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                            <input
                              type="checkbox"
                              checked={form.enabled}
                              onChange={(e) =>
                                setProviderForms((p) => ({...p, [type]: {...p[type], enabled: e.target.checked}}))
                              }
                              className="h-4 w-4 rounded border-slate-300 text-blue-700"
                            />
                            Enable Live Requests
                          </label>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                      >
                        Save {type === 'sms' ? 'SMS' : 'Temp Mail'} API
                      </button>
                    </div>
                  </form>
                );
              })}
            </div>

            {/* 1-Click Global Profit Margin Engine */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-blue-700" />
                <h2 className="font-display text-base font-bold text-slate-950">
                  Global Profit Margin Calculator
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Automatically recalculate selling prices across every country & service route based on your wholesale provider cost plus your chosen profit percentage.
              </p>
              <form onSubmit={handleApplyGlobalMargin} className="mt-4 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={globalMargin}
                    onChange={(e) => setGlobalMargin(e.target.value)}
                    className="w-28 rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm"
                  />
                  <span className="text-sm font-semibold text-slate-700">% Profit Markup</span>
                </div>
                <button
                  type="submit"
                  disabled={applyingMargin}
                  className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {applyingMargin ? 'Recalculating...' : 'Apply Margin to All Routes'}
                </button>
              </form>
            </section>
          </div>
        )}

        {/* 3. CATALOG, PRICING & TEMP MAIL */}
        {activeTab === 'catalog' && (
          <div className="space-y-6">
            {/* Countries + Services Quick Creators */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-base font-bold text-slate-950">Countries ({data?.countries.length ?? 0})</h2>
                <form onSubmit={handleAddCountry} className="mt-3 grid grid-cols-4 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="ISO (PK)"
                    value={newCountry.code}
                    onChange={(e) => setNewCountry((p) => ({...p, code: e.target.value}))}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Country Name"
                    value={newCountry.name}
                    onChange={(e) => setNewCountry((p) => ({...p, name: e.target.value}))}
                    className="col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Flag 🇵🇰"
                    value={newCountry.flag}
                    onChange={(e) => setNewCountry((p) => ({...p, flag: e.target.value}))}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Dial (+92)"
                    value={newCountry.dialCode}
                    onChange={(e) => setNewCountry((p) => ({...p, dialCode: e.target.value}))}
                    className="col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="col-span-2 inline-flex items-center justify-center gap-1 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Country
                  </button>
                </form>

                <div className="mt-4 flex max-h-40 flex-wrap gap-2 overflow-y-auto">
                  {(data?.countries || []).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCountry(c.id, c.enabled)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                        c.enabled
                          ? 'border-blue-200 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-slate-100 text-slate-400 line-through'
                      }`}
                    >
                      <span>{c.flag}</span>
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-base font-bold text-slate-950">Services ({data?.services.length ?? 0})</h2>
                <form onSubmit={handleAddService} className="mt-3 grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Slug (e.g. paypal)"
                    value={newService.slug}
                    onChange={(e) => setNewService((p) => ({...p, slug: e.target.value}))}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Service Name (PayPal)"
                    value={newService.name}
                    onChange={(e) => setNewService((p) => ({...p, name: e.target.value}))}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Service
                  </button>
                </form>

                <div className="mt-4 flex max-h-44 flex-wrap gap-2 overflow-y-auto">
                  {(data?.services || []).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleService(s.id, s.enabled)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                        s.enabled
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-slate-100 text-slate-400 line-through'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              </section>
            </div>

            {/* Add Route & Inventory Pricing Table */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-slate-950">
                  Route Pricing, Profit & Stock ({data?.inventory.length ?? 0})
                </h2>
                <input
                  type="text"
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  placeholder="Filter by country or service..."
                  className="w-64 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                />
              </div>

              <form onSubmit={handleAddRoute} className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-6">
                <select
                  value={newRoute.countryId}
                  onChange={(e) => setNewRoute((p) => ({...p, countryId: e.target.value}))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  {(data?.countries || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.flag} {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newRoute.serviceId}
                  onChange={(e) => setNewRoute((p) => ({...p, serviceId: e.target.value}))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  {(data?.services || []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  value={newRoute.costUsd}
                  onChange={(e) => setNewRoute((p) => ({...p, costUsd: e.target.value}))}
                  placeholder="Cost USD"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
                <input
                  type="number"
                  step="0.01"
                  value={newRoute.priceUsd}
                  onChange={(e) => setNewRoute((p) => ({...p, priceUsd: e.target.value}))}
                  placeholder="Sell USD"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
                <input
                  type="number"
                  value={newRoute.stock}
                  onChange={(e) => setNewRoute((p) => ({...p, stock: e.target.value}))}
                  placeholder="Stock"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Add / Set Route
                </button>
              </form>

              <div className="mt-4 max-h-[420px] overflow-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                      <th className="px-3 py-2.5">Country</th>
                      <th className="px-3 py-2.5">Service</th>
                      <th className="px-3 py-2.5">Wholesale ($)</th>
                      <th className="px-3 py-2.5">Sell Price ($)</th>
                      <th className="px-3 py-2.5">Profit ($)</th>
                      <th className="px-3 py-2.5">Stock</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInventory.map((row) => {
                      const draft = inventoryDrafts[row.id] || {
                        costUsd: ((row.cost_cents ?? 0) / 100).toFixed(2),
                        priceUsd: (row.price_cents / 100).toFixed(2),
                        stock: String(row.stock),
                      };
                      const profit = Number(draft.priceUsd) - Number(draft.costUsd);
                      return (
                        <tr key={row.id} className={!row.enabled ? 'opacity-50' : ''}>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {row.country_flag} {row.country_name}
                          </td>
                          <td className="px-3 py-2 font-semibold whitespace-nowrap">{row.service_name}</td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="0.01"
                              value={draft.costUsd}
                              onChange={(e) =>
                                setInventoryDrafts((p) => ({...p, [row.id]: {...draft, costUsd: e.target.value}}))
                              }
                              className="w-20 rounded border border-slate-200 px-2 py-1 font-mono tabular-nums"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="0.01"
                              value={draft.priceUsd}
                              onChange={(e) =>
                                setInventoryDrafts((p) => ({...p, [row.id]: {...draft, priceUsd: e.target.value}}))
                              }
                              className="w-20 rounded border border-slate-200 px-2 py-1 font-mono tabular-nums"
                            />
                          </td>
                          <td
                            className={`px-3 py-2 font-mono font-semibold tabular-nums ${
                              profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            ${profit.toFixed(2)}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              value={draft.stock}
                              onChange={(e) =>
                                setInventoryDrafts((p) => ({...p, [row.id]: {...draft, stock: e.target.value}}))
                              }
                              className="w-16 rounded border border-slate-200 px-2 py-1 font-mono tabular-nums"
                            />
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleSaveInventoryRow(row.id)}
                                className="rounded bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleInventoryRow(row.id, row.enabled)}
                                className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:bg-slate-50"
                              >
                                {row.enabled ? 'Hide' : 'Show'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Temp Mail Domains */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-blue-700" />
                <h2 className="font-display text-base font-bold text-slate-950">Temporary Email Domains</h2>
              </div>
              <form onSubmit={handleAddDomain} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  required
                  placeholder="domain.io"
                  value={newDomain.domain}
                  onChange={(e) => setNewDomain((p) => ({...p, domain: e.target.value}))}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="Price USD (0 = Free)"
                  value={newDomain.priceUsd}
                  onChange={(e) => setNewDomain((p) => ({...p, priceUsd: e.target.value}))}
                  className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                />
                <input
                  type="number"
                  min={5}
                  placeholder="TTL Minutes"
                  value={newDomain.ttlMinutes}
                  onChange={(e) => setNewDomain((p) => ({...p, ttlMinutes: e.target.value}))}
                  className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Add Domain
                </button>
              </form>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(data?.tempmailDomains || []).map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-mono font-bold text-slate-900">@{d.domain}</p>
                      <p className="text-slate-500">
                        {d.price_cents === 0 ? 'Free' : formatUsd(d.price_cents)} · {d.ttl_minutes}m
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleDomain(d.id, d.enabled)}
                      className={`rounded-lg px-2.5 py-1 font-semibold ${
                        d.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {d.enabled ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 4. PAYMENT METHODS & AUTO GATEWAY */}
        {activeTab === 'payments' && (
          <div className="space-y-6">
            {/* Automated Payment Gateway + Webhook */}
            <section className="rounded-2xl border border-blue-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-950">
                    Automated Payment Gateway (Instant Auto-Credit)
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Connect Cryptomus, NOWPayments, PayFast, or a custom merchant checkout API so customer wallets credit automatically on payment confirmation.
                  </p>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    data?.providersStatus.paymentGateway
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {data?.providersStatus.paymentGateway ? 'Auto-Pay Active' : 'Manual Deposits Only'}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-700">Your Webhook Callback URL: </span>
                  <code className="font-mono font-semibold text-blue-700">
                    {typeof window !== 'undefined' ? `${window.location.origin}/api/payments/webhook` : '/api/payments/webhook'}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/api/payments/webhook`;
                    navigator.clipboard?.writeText(url);
                    pushToast('success', 'Webhook URL copied.');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Webhook
                </button>
              </div>

              <form onSubmit={handleSaveGateway} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-6">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">Gateway Name</label>
                  <input
                    type="text"
                    value={gatewayForm.gatewayName}
                    onChange={(e) => setGatewayForm((p) => ({...p, gatewayName: e.target.value}))}
                    placeholder="e.g. Cryptomus / PayFast"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-slate-700">Checkout API URL (HTTPS)</label>
                  <input
                    type="url"
                    value={gatewayForm.checkoutUrl}
                    onChange={(e) => setGatewayForm((p) => ({...p, checkoutUrl: e.target.value}))}
                    placeholder="https://api.yourgateway.com/v1/checkout"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Gateway API Key{' '}
                    {data?.paymentGateway?.masked_api_key && (
                      <span className="font-mono text-slate-400">({data.paymentGateway.masked_api_key})</span>
                    )}
                  </label>
                  <input
                    type="password"
                    value={gatewayForm.apiKey}
                    onChange={(e) => setGatewayForm((p) => ({...p, apiKey: e.target.value}))}
                    placeholder={data?.paymentGateway?.has_api_key ? 'Leave blank to keep saved key' : 'Paste Gateway API Key'}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Webhook Secret (HMAC-SHA256){' '}
                    {data?.paymentGateway?.masked_webhook_secret && (
                      <span className="font-mono text-slate-400">({data.paymentGateway.masked_webhook_secret})</span>
                    )}
                  </label>
                  <input
                    type="password"
                    value={gatewayForm.webhookSecret}
                    onChange={(e) => setGatewayForm((p) => ({...p, webhookSecret: e.target.value}))}
                    placeholder={
                      data?.paymentGateway?.has_webhook_secret ? 'Leave blank to keep saved secret' : 'Paste Webhook Secret'
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Min Auto-Pay ($)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={gatewayForm.minUsd}
                    onChange={(e) => setGatewayForm((p) => ({...p, minUsd: e.target.value}))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={gatewayForm.enabled}
                      onChange={(e) => setGatewayForm((p) => ({...p, enabled: e.target.checked}))}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700"
                    />
                    Enable Auto-Pay
                  </label>
                </div>
                <div className="sm:col-span-6">
                  <button
                    type="submit"
                    disabled={savingGateway}
                    className="rounded-xl bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    {savingGateway ? 'Saving Gateway...' : 'Save Automated Gateway Settings'}
                  </button>
                </div>
              </form>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-950">Add Manual Deposit / Payment Method</h2>
              <p className="mt-1 text-xs text-slate-500">
                Add EasyPaisa, JazzCash, SadaPay, NayaPay, Meezan Bank, Binance Pay, or USDT wallets for customers.
              </p>
              <form onSubmit={handleAddPaymentMethod} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-6">
                <input
                  type="text"
                  required
                  placeholder="Method Name (e.g. EasyPaisa)"
                  value={newMethod.name}
                  onChange={(e) => setNewMethod((p) => ({...p, name: e.target.value}))}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Account Title"
                  value={newMethod.accountTitle}
                  onChange={(e) => setNewMethod((p) => ({...p, accountTitle: e.target.value}))}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Account Number / Address"
                  value={newMethod.accountNumber}
                  onChange={(e) => setNewMethod((p) => ({...p, accountNumber: e.target.value}))}
                  className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs sm:col-span-2"
                />
                <input
                  type="text"
                  placeholder="Transfer instructions for user..."
                  value={newMethod.instructions}
                  onChange={(e) => setNewMethod((p) => ({...p, instructions: e.target.value}))}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-3"
                />
                <input
                  type="number"
                  step="0.5"
                  placeholder="Min USD"
                  value={newMethod.minUsd}
                  onChange={(e) => setNewMethod((p) => ({...p, minUsd: e.target.value}))}
                  className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                />
                <input
                  type="number"
                  step="1"
                  placeholder="Max USD"
                  value={newMethod.maxUsd}
                  onChange={(e) => setNewMethod((p) => ({...p, maxUsd: e.target.value}))}
                  className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Add Method
                </button>
              </form>
            </section>

            <section className="space-y-4">
              {(data?.paymentMethods || []).map((pm) => {
                const draft = methodDrafts[pm.id] || {
                  accountTitle: pm.account_title,
                  accountNumber: pm.account_number,
                  instructions: pm.instructions,
                  minUsd: (pm.min_amount_cents / 100).toFixed(2),
                  maxUsd: (pm.max_amount_cents / 100).toFixed(2),
                };
                return (
                  <div key={pm.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-slate-950">{pm.name}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => togglePaymentMethod(pm.id, pm.enabled)}
                          className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                            pm.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {pm.enabled ? 'Visible to Users' : 'Hidden'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePaymentMethod(pm.id)}
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          title="Delete Payment Method"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-5">
                      <input
                        type="text"
                        value={draft.accountTitle}
                        onChange={(e) =>
                          setMethodDrafts((p) => ({...p, [pm.id]: {...draft, accountTitle: e.target.value}}))
                        }
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        placeholder="Account Title"
                      />
                      <input
                        type="text"
                        value={draft.accountNumber}
                        onChange={(e) =>
                          setMethodDrafts((p) => ({...p, [pm.id]: {...draft, accountNumber: e.target.value}}))
                        }
                        className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                        placeholder="Account Number"
                      />
                      <input
                        type="text"
                        value={draft.instructions}
                        onChange={(e) =>
                          setMethodDrafts((p) => ({...p, [pm.id]: {...draft, instructions: e.target.value}}))
                        }
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2"
                        placeholder="Instructions"
                      />
                      <button
                        type="button"
                        onClick={() => handleSavePaymentMethod(pm.id)}
                        className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Save Changes
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          </div>
        )}

        {/* 5. DEPOSITS & USERS */}
        {activeTab === 'deposits' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-950">Deposit Requests Queue</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                      <th className="px-3 py-2.5">Deposit ID</th>
                      <th className="px-3 py-2.5">Customer</th>
                      <th className="px-3 py-2.5">Method / Ref</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Admin Note</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.deposits || []).map((d) => (
                      <tr key={d.id}>
                        <td className="px-3 py-2.5 font-mono font-semibold">{d.id}</td>
                        <td className="px-3 py-2.5">
                          @{d.username} ({d.email})
                        </td>
                        <td className="px-3 py-2.5">
                          {d.method_name} · <span className="font-mono">{d.reference_code}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">
                          {formatUsd(d.amount_cents)}
                        </td>
                        <td className="px-3 py-2.5 font-semibold">{d.status}</td>
                        <td className="px-3 py-2.5">
                          {d.status === 'Pending' ? (
                            <input
                              type="text"
                              value={depositNotes[d.id] || ''}
                              onChange={(e) => setDepositNotes((p) => ({...p, [d.id]: e.target.value}))}
                              placeholder="Optional note"
                              className="w-36 rounded border border-slate-200 px-2 py-1 text-xs"
                            />
                          ) : (
                            <span className="text-slate-500">{d.admin_note || '—'}</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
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
                                  title="Approve & Credit Wallet"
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

            {/* Users & Wallet Adjustment */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-slate-950">
                  Users & Wallet Control ({data?.users.length ?? 0})
                </h2>
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search user, username, or email..."
                  className="w-64 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                />
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                      <th className="px-3 py-2.5">User</th>
                      <th className="px-3 py-2.5">Email / Auth</th>
                      <th className="px-3 py-2.5 text-right">Balance</th>
                      <th className="px-3 py-2.5 text-right">Total Spent</th>
                      <th className="px-3 py-2.5">Adjust Wallet (+/- USD)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => {
                      const adj = walletAdjustments[u.id] || {amountUsd: '', note: ''};
                      return (
                        <tr key={u.id}>
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-slate-900">{u.full_name}</p>
                            <p className="font-mono text-slate-500">@{u.username}</p>
                          </td>
                          <td className="px-3 py-2.5">
                            <p>{u.email}</p>
                            <p className="text-[11px] uppercase text-slate-400">{u.auth_provider}</p>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-blue-700 tabular-nums">
                            {formatUsd(u.wallet_balance_cents)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {formatUsd(u.total_spent_cents)}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                step="0.5"
                                placeholder="+10 / -5"
                                value={adj.amountUsd}
                                onChange={(e) =>
                                  setWalletAdjustments((p) => ({...p, [u.id]: {...adj, amountUsd: e.target.value}}))
                                }
                                className="w-20 rounded border border-slate-200 px-2 py-1 font-mono"
                              />
                              <input
                                type="text"
                                placeholder="Reason"
                                value={adj.note}
                                onChange={(e) =>
                                  setWalletAdjustments((p) => ({...p, [u.id]: {...adj, note: e.target.value}}))
                                }
                                className="w-28 rounded border border-slate-200 px-2 py-1"
                              />
                              <button
                                type="button"
                                onClick={() => handleAdjustWallet(u.id)}
                                className="rounded bg-blue-700 px-2.5 py-1 font-semibold text-white hover:bg-blue-800"
                              >
                                Apply
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* 6. TICKETS & CONTACT MESSAGES */}
        {activeTab === 'tickets' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-950">Customer Support Tickets</h2>
              <div className="mt-4 space-y-4">
                {(data?.tickets || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No support tickets submitted yet.</p>
                ) : (
                  (data?.tickets || []).map((t) => {
                    const expanded = Boolean(expandedTickets[t.id]);
                    return (
                      <div key={t.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-bold text-slate-900">
                            {t.id} · @{t.username} ({t.email})
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-blue-700">{t.status}</span>
                            <span className="text-slate-500">{formatDateTime(t.updated_at)}</span>
                            <button
                              type="button"
                              onClick={() => setExpandedTickets((p) => ({...p, [t.id]: !expanded}))}
                              className="font-semibold text-blue-700 hover:underline"
                            >
                              {expanded ? 'Hide Thread' : `Messages (${t.messages.length})`}
                            </button>
                          </div>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{t.subject}</p>

                        {expanded && (
                          <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3">
                            {t.messages.map((m) => (
                              <div
                                key={m.id}
                                className={`rounded-lg p-2.5 text-xs ${
                                  m.sender_role === 'support' ? 'bg-blue-50 text-blue-950' : 'bg-white text-slate-800'
                                }`}
                              >
                                <p className="font-semibold">
                                  {m.sender_name} ·{' '}
                                  <span className="font-normal text-slate-500">{formatDateTime(m.created_at)}</span>
                                </p>
                                <p className="mt-1">{m.message}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="mt-3 flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={ticketReplyMap[t.id] || ''}
                            onChange={(e) => setTicketReplyMap((p) => ({...p, [t.id]: e.target.value}))}
                            placeholder="Write support reply..."
                            className="min-w-[200px] flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => replyTicket(t.id, 'Answered')}
                            className="rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                          >
                            Send Reply
                          </button>
                          <button
                            type="button"
                            onClick={() => replyTicket(t.id, 'Closed')}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Reply & Close
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Public Contact Form Submissions */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-950">Public Contact Form Inbox</h2>
              <div className="mt-4 space-y-3">
                {(data?.contactMessages || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No contact inquiries received yet.</p>
                ) : (
                  (data?.contactMessages || []).map((msg) => (
                    <div key={msg.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {msg.name} ({msg.email})
                        </span>
                        <span className="font-mono text-slate-500">{formatDateTime(msg.created_at)}</span>
                      </div>
                      <p className="mt-1 font-semibold text-blue-700">{msg.subject}</p>
                      <p className="mt-1 leading-relaxed text-slate-700">{msg.message}</p>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* 7. BRAND, CURRENCIES & SITE SETTINGS */}
        {activeTab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-950">
                Brand Identity, Contact & Announcement Settings
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Platform Brand Name</label>
                  <input
                    type="text"
                    value={settingsForm.brand_name || ''}
                    onChange={(e) => setSettingsForm((p) => ({...p, brand_name: e.target.value}))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Agency Name</label>
                  <input
                    type="text"
                    value={settingsForm.agency_name || ''}
                    onChange={(e) => setSettingsForm((p) => ({...p, agency_name: e.target.value}))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Official Tagline</label>
                  <input
                    type="text"
                    value={settingsForm.tagline || ''}
                    onChange={(e) => setSettingsForm((p) => ({...p, tagline: e.target.value}))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Custom Logo URL (optional HTTPS; leave blank for RDX Shield Mark)
                  </label>
                  <input
                    type="text"
                    value={settingsForm.logo_url || ''}
                    onChange={(e) => setSettingsForm((p) => ({...p, logo_url: e.target.value}))}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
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
                  <label className="block text-xs font-semibold text-slate-700">Announcement Bar Visibility</label>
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
              </div>
            </section>

            {/* Currency Exchange Rates */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-blue-700" />
                <h2 className="font-display text-base font-bold text-slate-950">
                  Multi-Currency Exchange Rates (per 1.00 USD)
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Visitors automatically see local prices (e.g. PKR in Pakistan, IDR in Indonesia, AED in UAE) converted using these live rates.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
                {CURRENCY_KEYS.map((code) => (
                  <div key={code}>
                    <label className="block text-xs font-semibold text-slate-700">1 USD → {code}</label>
                    <input
                      type="number"
                      step="0.01"
                      disabled={code === 'USD'}
                      value={ratesForm[code] || ''}
                      onChange={(e) => setRatesForm((p) => ({...p, [code]: e.target.value}))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm disabled:bg-slate-100"
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="mt-6 rounded-xl bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {savingSettings ? 'Saving...' : 'Save All Brand & Currency Settings'}
              </button>
            </section>
          </form>
        )}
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

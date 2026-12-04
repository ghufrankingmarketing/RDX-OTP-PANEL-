import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {apiRequest} from '../lib/api';
import {signOutFirebase} from '../lib/firebase';
import {
  detectDefaultCurrency,
  detectDefaultLanguage,
  formatConvertedMoney,
  LANGUAGE_META,
  TRANSLATIONS,
  type CurrencyCode,
  type LanguageCode,
} from '../lib/i18n';
import type {PublicBootstrap, UserProfile} from '../types';

export type DashboardTab =
  | 'overview'
  | 'buy'
  | 'tempmail'
  | 'orders'
  | 'wallet'
  | 'deposit'
  | 'transactions'
  | 'tickets'
  | 'notifications'
  | 'profile'
  | 'security';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  route: string;
  dashboardTab: DashboardTab;
  preselectedInventoryId: number | null;
  navigate: (to: string, opts?: {tab?: DashboardTab; inventoryId?: number}) => void;
  setDashboardTab: (tab: DashboardTab) => void;
  bootstrap: PublicBootstrap | null;
  bootstrapLoading: boolean;
  refreshBootstrap: () => Promise<void>;
  token: string | null;
  user: UserProfile | null;
  setSession: (token: string, user: UserProfile) => void;
  updateUser: (user: UserProfile) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  language: LanguageCode;
  setLanguage: (l: LanguageCode) => void;
  t: (typeof TRANSLATIONS)['en'];
  formatMoney: (usdCents: number) => string;
  toasts: ToastItem[];
  pushToast: (type: ToastItem['type'], message: string) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({children}: {children: React.ReactNode}) {
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [dashboardTab, setDashboardTabState] = useState<DashboardTab>('overview');
  const [preselectedInventoryId, setPreselectedInventoryId] = useState<number | null>(null);
  const [bootstrap, setBootstrap] = useState<PublicBootstrap | null>(null);
  const [bootstrapLoading, setBootstrapLoading] = useState<boolean>(true);
  // Bearer token kept strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [currency, setCurrency] = useState<CurrencyCode>(() => detectDefaultCurrency());
  const [language, setLanguage] = useState<LanguageCode>(() => detectDefaultLanguage());

  const pushToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, {id, type, message}]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiRequest<PublicBootstrap>('/api/public/bootstrap');
      setBootstrap(data);
    } catch {
      // Keep previous bootstrap if transient error occurs
    } finally {
      setBootstrapLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  useEffect(() => {
    const meta = LANGUAGE_META[language] || LANGUAGE_META.en;
    document.documentElement.lang = language;
    document.documentElement.dir = meta.dir;
  }, [language]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, opts?: {tab?: DashboardTab; inventoryId?: number}) => {
    const [pathname, hash] = to.split('#');
    const cleanPath = pathname || '/';
    if (window.location.pathname !== cleanPath) {
      window.history.pushState({}, '', cleanPath);
    }
    setRoute(cleanPath);
    if (opts?.tab) {
      setDashboardTabState(opts.tab);
    }
    if (opts?.inventoryId !== undefined) {
      setPreselectedInventoryId(opts.inventoryId);
    }
    if (hash) {
      setTimeout(() => {
        const el = document.getElementById(hash);
        if (el) el.scrollIntoView({behavior: 'smooth', block: 'start'});
      }, 60);
    } else {
      window.scrollTo({top: 0, behavior: 'smooth'});
    }
  }, []);

  const setDashboardTab = useCallback((tab: DashboardTab) => {
    setDashboardTabState(tab);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  const setSession = useCallback((newToken: string, newUser: UserProfile) => {
    setToken(newToken);
    setUser(newUser);
  }, []);

  const updateUser = useCallback((updated: UserProfile) => {
    setUser(updated);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiRequest<{user: UserProfile}>('/api/auth/me', {token});
      setUser(data.user);
    } catch {
      setToken(null);
      setUser(null);
    }
  }, [token]);

  const logout = useCallback(async () => {
    if (token) {
      await apiRequest('/api/auth/logout', {method: 'POST', token}).catch(() => undefined);
    }
    await signOutFirebase();
    setToken(null);
    setUser(null);
    setDashboardTabState('overview');
    navigate('/');
    pushToast('info', 'You have been signed out securely.');
  }, [token, navigate, pushToast]);

  const formatMoney = useCallback(
    (usdCents: number) => formatConvertedMoney(usdCents, currency, bootstrap?.currencyRates || {}),
    [currency, bootstrap?.currencyRates],
  );

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;

  return (
    <AppContext.Provider
      value={{
        route,
        dashboardTab,
        preselectedInventoryId,
        navigate,
        setDashboardTab,
        bootstrap,
        bootstrapLoading,
        refreshBootstrap,
        token,
        user,
        setSession,
        updateUser,
        refreshUser,
        logout,
        currency,
        setCurrency,
        language,
        setLanguage,
        t,
        formatMoney,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

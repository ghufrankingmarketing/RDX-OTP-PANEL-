import {useCallback, useEffect, useState} from 'react';
import {useApp} from '../../context/AppContext';
import {apiRequest} from '../../lib/api';
import type {AppNotification, OrderRecord, SupportTicket} from '../../types';
import {BuyNumbersView} from './BuyNumbersView';
import {DashboardShell} from './DashboardShell';
import {MyOrdersView} from './MyOrdersView';
import {NotificationsView} from './NotificationsView';
import {OverviewView, type OverviewData} from './OverviewView';
import {ProfileView, SecurityView} from './ProfileSecurityView';
import {SupportTicketsView} from './SupportTicketsView';
import {TempMailView} from './TempMailView';
import {DepositView, TransactionsView, WalletSummaryView, type WalletData} from './WalletViews';

export function DashboardPage() {
  const {token, dashboardTab, refreshUser, refreshBootstrap} = useApp();
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [ov, ord, wal, tkt, notifs] = await Promise.all([
        apiRequest<OverviewData>('/api/dashboard/overview', {token}),
        apiRequest<{orders: OrderRecord[]}>('/api/orders', {token}),
        apiRequest<WalletData>('/api/wallet', {token}),
        apiRequest<{tickets: SupportTicket[]}>('/api/tickets', {token}),
        apiRequest<{notifications: AppNotification[]}>('/api/notifications', {token}),
      ]);
      setOverview(ov);
      setOrders(ord.orders);
      setWallet(wal);
      setTickets(tkt.tickets);
      setNotifications(notifs.notifications);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleOrderChange = async () => {
    await Promise.all([loadAll(), refreshUser(), refreshBootstrap()]);
  };

  const unreadCount = notifications.filter((n) => n.is_read === 0).length;

  return (
    <DashboardShell unreadCount={unreadCount}>
      {dashboardTab === 'overview' && <OverviewView data={overview} loading={loading} />}
      {dashboardTab === 'buy' && <BuyNumbersView onOrderCreated={handleOrderChange} />}
      {dashboardTab === 'tempmail' && <TempMailView />}
      {dashboardTab === 'orders' && (
        <MyOrdersView orders={orders} loading={loading} onOrdersUpdated={handleOrderChange} />
      )}
      {dashboardTab === 'wallet' && <WalletSummaryView data={wallet} loading={loading} />}
      {dashboardTab === 'deposit' && <DepositView data={wallet} onDepositSubmitted={loadAll} />}
      {dashboardTab === 'transactions' && (
        <TransactionsView transactions={wallet?.transactions || []} loading={loading} />
      )}
      {dashboardTab === 'tickets' && (
        <SupportTicketsView tickets={tickets} loading={loading} onTicketsUpdated={loadAll} />
      )}
      {dashboardTab === 'notifications' && (
        <NotificationsView notifications={notifications} loading={loading} onUpdated={loadAll} />
      )}
      {dashboardTab === 'profile' && <ProfileView />}
      {dashboardTab === 'security' && <SecurityView />}
    </DashboardShell>
  );
}

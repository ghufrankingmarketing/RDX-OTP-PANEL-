import {AppProvider, useApp} from './context/AppContext';
import {ToastContainer} from './components/common/ToastContainer';
import {PublicLayout} from './components/public/PublicLayout';
import {HomePage} from './components/public/HomePage';
import {PricingPage} from './components/public/PricingPage';
import {ContactPage, FaqPage, LegalPage} from './components/public/FaqContactPages';
import {ForgotPasswordPage, LoginPage, RegisterPage} from './components/auth/AuthPages';
import {DashboardPage} from './components/dashboard/DashboardPage';
import {AdminPortal} from './components/admin/AdminPortal';

function AppRouter() {
  const {route, user} = useApp();

  // Isolated private admin route (never linked in public/user UI)
  if (route === '/admin') {
    return <AdminPortal />;
  }

  // Authenticated Customer Dashboard
  if (route === '/dashboard') {
    if (!user) {
      return (
        <PublicLayout>
          <LoginPage />
        </PublicLayout>
      );
    }
    return <DashboardPage />;
  }

  // Public Website & Auth Pages
  let content = <HomePage />;
  if (route === '/pricing') content = <PricingPage />;
  else if (route === '/faq') content = <FaqPage />;
  else if (route === '/contact') content = <ContactPage />;
  else if (route === '/login') content = user ? <DashboardPage /> : <LoginPage />;
  else if (route === '/register') content = user ? <DashboardPage /> : <RegisterPage />;
  else if (route === '/forgot-password') content = <ForgotPasswordPage />;
  else if (route === '/legal/terms') content = <LegalPage doc="terms" />;
  else if (route === '/legal/privacy') content = <LegalPage doc="privacy" />;
  else if (route === '/legal/refund') content = <LegalPage doc="refund" />;

  if ((route === '/login' || route === '/register') && user) {
    return <DashboardPage />;
  }

  return <PublicLayout>{content}</PublicLayout>;
}

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
      <ToastContainer />
    </AppProvider>
  );
}

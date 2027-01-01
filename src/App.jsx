import { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext.jsx';
import { ToastProvider } from './contexts/ToastContext.jsx';
import { ConfirmProvider } from './components/ConfirmDialog.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Rooms from './pages/Rooms.jsx';
import Reservations from './pages/Reservations.jsx';
import Invoices from './pages/Invoices.jsx';
import Restaurant from './pages/Restaurant.jsx';
import Cash from './pages/Cash.jsx';
import Reports from './pages/Reports.jsx';
import Stock from './pages/Stock.jsx';
import Personnel from './pages/Personnel.jsx';
import Maintenance from './pages/Maintenance.jsx';
import UsersPage from './pages/Users.jsx';

const PAGES = {
  dashboard: Dashboard, rooms: Rooms, reservations: Reservations,
  invoices: Invoices, restaurant: Restaurant, cash: Cash, reports: Reports,
  stock: Stock, personnel: Personnel, maintenance: Maintenance, users: UsersPage
};

function Shell() {
  const { user, loading } = useAuth();
  const [page, setPage] = useState('dashboard');
  const [pendingInvoiceId, setPendingInvoiceId] = useState(null);

  if (loading) return <div className="min-h-dvh flex items-center justify-center text-ink-500 dark:text-ink-300 bg-paper-100 dark:bg-ink-900">Chargement…</div>;
  if (!user) return <Login />;

  const openInvoice = (invoiceId) => {
    setPendingInvoiceId(invoiceId);
    setPage('invoices');
  };

  const Page = PAGES[page] || Dashboard;
  return (
    <Layout page={page} setPage={setPage}>
      <Page
        setPage={setPage}
        openInvoice={openInvoice}
        pendingInvoiceId={pendingInvoiceId}
        clearPendingInvoice={() => setPendingInvoiceId(null)}
      />
    </Layout>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <AuthProvider>
          <Shell />
        </AuthProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}

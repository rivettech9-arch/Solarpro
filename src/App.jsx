import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import Jobs from './pages/Jobs';
import Stock from './pages/Stock';
import Accounts from './pages/Accounts';
import Team from './pages/Team';
import Users from './pages/Users';
import Settings from './pages/Settings';
import Layout from './components/Layout';
import AdminDashboard from './admin/AdminDashboard';
import { initBypassSession } from './mockService';

// Ensure mock baseline data is primed in localStorage
initBypassSession();

// Purge any lingering legacy persistent session keys from localStorage
// so sessions strictly expire whenever the browser tab or window is closed
try {
  localStorage.removeItem('hasSession');
  localStorage.removeItem('adminHasSession');
  localStorage.removeItem('user');
  localStorage.removeItem('adminUser');
} catch {}

// Route guard for User Dashboard: Requires standard user session in current tab
function PrivateUserRoute({ children }) {
  const hasUserSession = sessionStorage.getItem('hasSession') === 'true';
  const hasAdminSession = sessionStorage.getItem('adminHasSession') === 'true';

  if (!hasUserSession) {
    if (hasAdminSession) {
      return <Navigate to="/admin" replace />;
    }
    return <Navigate to="/login" replace />;
  }

  return children;
}

// Route guard for Admin Portal: Requires platform admin session in current tab
function PrivateAdminRoute({ children }) {
  const hasAdminSession = sessionStorage.getItem('adminHasSession') === 'true';

  if (!hasAdminSession) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Admin Sign In page */}
        <Route path="/login" element={<Login />} />
        
        {/* Admin login aliases redirecting to /login */}
        <Route path="/admin/login" element={<Navigate to="/login?target=admin" replace />} />
        <Route path="/admin-preview-login" element={<Navigate to="/login?target=admin" replace />} />
        <Route path="/preview-login" element={<Navigate to="/login" replace />} />

        {/* Platform Admin Portal (Gated by Admin authentication) */}
        <Route
          path="/admin"
          element={
            <PrivateAdminRoute>
              <AdminDashboard />
            </PrivateAdminRoute>
          }
        />

        {/* Standard User / Business Dashboard (Admin option removed from navigation) */}
        <Route
          path="/"
          element={
            <PrivateUserRoute>
              <Layout />
            </PrivateUserRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="customers" element={<Customers />} />
          <Route path="jobs" element={<Jobs />} />
          <Route path="stock" element={<Stock />} />
          <Route path="accounts" element={<Accounts />} />
          <Route path="team" element={<Team />} />
          <Route path="users" element={<Users />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

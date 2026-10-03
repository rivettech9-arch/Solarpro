import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { signInWithEmailAndPassword, setPersistence, browserSessionPersistence } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../firebase';
import api from '../api';
import adminApi from '../admin/adminApi';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  // Support preselection via ?target=admin or ?target=user
  const searchParams = new URLSearchParams(location.search);
  const initialTarget = searchParams.get('target') === 'admin' ? 'admin' : 'user';

  const [targetDashboard, setTargetDashboard] = useState(initialTarget); // 'user' | 'admin'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(sessionStorage.getItem('loginNotice') || '');
  const [loading, setLoading] = useState(false);
  const [successNotice, setSuccessNotice] = useState('');

  useEffect(() => {
    // If already authenticated in current session, redirect accordingly
    if (targetDashboard === 'admin' && sessionStorage.getItem('adminHasSession') === 'true') {
      navigate('/admin');
    } else if (targetDashboard === 'user' && sessionStorage.getItem('hasSession') === 'true') {
      navigate('/');
    }
  }, [navigate, targetDashboard]);

  function switchTarget(target) {
    setTargetDashboard(target);
    setError('');
    setEmail('');
    setPassword('');
  }

  async function handleLogin(e) {
    if (e) e.preventDefault();
    sessionStorage.removeItem('loginNotice');
    setError('');
    setSuccessNotice('');
    setLoading(true);

    try {
      const cleanEmail = (email || '').trim().toLowerCase();
      const cleanPassword = (password || '').trim();

      // Rule: admin@solarpro is strictly restricted to the Admin Dashboard
      if (targetDashboard === 'user' && (cleanEmail === 'admin@solarpro' || cleanEmail === 'admin@solarpro.com')) {
        throw new Error('This admin account is restricted to the Admin Dashboard. Please switch to the Admin Dashboard tab.');
      }

      if (targetDashboard === 'admin') {
        // Authenticate into Admin Dashboard
        const res = await adminApi.post('/admin/login', { email: cleanEmail, password: cleanPassword });

        // If credentials belong to a licensee owner, sign them in to their business portal
        if (res.data?.userType === 'licensee' || res.data?.user) {
          sessionStorage.setItem('hasSession', 'true');
          const loggedUser = res.data?.user || { name: cleanEmail.split('@')[0], email: cleanEmail, role: 'owner' };
          sessionStorage.setItem('user', JSON.stringify(loggedUser));
          sessionStorage.removeItem('adminHasSession');
          sessionStorage.removeItem('adminUser');
          localStorage.removeItem('hasSession');
          localStorage.removeItem('adminHasSession');
          localStorage.removeItem('user');
          localStorage.removeItem('adminUser');

          if (res.data?.organization) {
            localStorage.setItem('organization', JSON.stringify(res.data.organization));
          }

          window.dispatchEvent(new Event('userUpdated'));
          window.dispatchEvent(new Event('organizationUpdated'));
          navigate('/');
          return;
        }

        // Platform Superadmin session
        sessionStorage.setItem('adminHasSession', 'true');
        sessionStorage.removeItem('hasSession');
        sessionStorage.removeItem('user');
        localStorage.removeItem('adminHasSession');
        localStorage.removeItem('hasSession');
        localStorage.removeItem('user');
        localStorage.removeItem('adminUser');
        const adminData = res.data?.admin || { name: 'Platform Admin', email: cleanEmail, role: 'platform_admin' };
        sessionStorage.setItem('adminUser', JSON.stringify(adminData));

        window.dispatchEvent(new Event('userUpdated'));
        window.dispatchEvent(new Event('organizationUpdated'));
        navigate('/admin');
        return;
      }

      // Authenticate into User / Business Dashboard
      // 1. Authenticate with Firebase if configured
      if (isFirebaseConfigured && auth) {
        try {
          try { await setPersistence(auth, browserSessionPersistence); } catch {}
          const userCred = await signInWithEmailAndPassword(auth, cleanEmail, cleanPassword);
          const fbUser = userCred.user;

          const sessionUser = {
            uid: fbUser.uid,
            name: fbUser.displayName || cleanEmail.split('@')[0],
            email: fbUser.email,
            role: 'user',
          };

          sessionStorage.setItem('hasSession', 'true');
          sessionStorage.setItem('user', JSON.stringify(sessionUser));
          sessionStorage.removeItem('adminHasSession');
          sessionStorage.removeItem('adminUser');
          localStorage.removeItem('hasSession');
          localStorage.removeItem('adminHasSession');
          localStorage.removeItem('user');
          localStorage.removeItem('adminUser');

          window.dispatchEvent(new Event('userUpdated'));
          window.dispatchEvent(new Event('organizationUpdated'));
          navigate('/');
          return;
        } catch (fbErr) {
          // If Firebase rejects (e.g. user not found in Firebase Auth), attempt local database / mock fallback
          try {
            const res = await api.post('/auth/login', { email: cleanEmail, password: cleanPassword });
            sessionStorage.setItem('hasSession', 'true');
            const loggedUser = res.data?.user || { name: cleanEmail.split('@')[0], email: cleanEmail, role: 'user' };
            sessionStorage.setItem('user', JSON.stringify(loggedUser));
            sessionStorage.removeItem('adminHasSession');
            sessionStorage.removeItem('adminUser');
            localStorage.removeItem('hasSession');
            localStorage.removeItem('adminHasSession');
            localStorage.removeItem('user');
            localStorage.removeItem('adminUser');

            if (res.data?.organization) {
              localStorage.setItem('organization', JSON.stringify(res.data.organization));
            }

            window.dispatchEvent(new Event('userUpdated'));
            window.dispatchEvent(new Event('organizationUpdated'));
            navigate('/');
            return;
          } catch (localErr) {
            let msg = localErr.response?.data?.error || localErr.message || 'Invalid email or password.';
            if (fbErr.code === 'auth/too-many-requests') {
              msg = 'Too many failed login attempts. Please try again later.';
            } else if (fbErr.code === 'auth/invalid-email') {
              msg = 'Please enter a valid email address.';
            }
            throw new Error(msg);
          }
        }
      }

      // 2. Fallback to API / local database authentication
      const res = await api.post('/auth/login', { email: cleanEmail, password: cleanPassword });
      sessionStorage.setItem('hasSession', 'true');
      const loggedUser = res.data?.user || { name: cleanEmail.split('@')[0], email: cleanEmail, role: 'user' };
      sessionStorage.setItem('user', JSON.stringify(loggedUser));
      sessionStorage.removeItem('adminHasSession');
      sessionStorage.removeItem('adminUser');
      localStorage.removeItem('hasSession');
      localStorage.removeItem('adminHasSession');
      localStorage.removeItem('user');
      localStorage.removeItem('adminUser');

      if (res.data?.organization) {
        localStorage.setItem('organization', JSON.stringify(res.data.organization));
      }

      window.dispatchEvent(new Event('userUpdated'));
      window.dispatchEvent(new Event('organizationUpdated'));
      navigate('/');
    } catch (err) {
      if (err.isNetworkError) {
        setError('Could not reach server. Please check your network connection.');
      } else {
        setError(err.message || err.response?.data?.error?.message || err.response?.data?.error || 'Invalid email or password.');
      }
    } finally {
      setLoading(false);
    }
  }

  const inp = {
    width: '100%',
    padding: '13px 16px',
    border: '1px solid #cbd5e1',
    borderRadius: 10,
    fontSize: 15,
    outline: 'none',
    marginTop: 7,
    fontFamily: 'inherit',
    boxSizing: 'border-box',
    transition: 'border-color 0.2s',
  };

  return (
    <div style={{
      height: '100%',
      minHeight: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #0b1120 0%, #0f172a 50%, #1e3a5f 100%)',
      padding: '24px 16px',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      overflowY: 'auto',
      boxSizing: 'border-box'
    }}>
      <div style={{
        background: '#ffffff',
        borderRadius: 18,
        width: '100%',
        maxWidth: 490,
        boxShadow: '0 25px 60px -15px rgba(0,0,0,0.5)',
        overflow: 'hidden',
        border: '1px solid #334155'
      }}>
        {/* Header Branding */}
        <div style={{
          background: '#0f172a',
          padding: '28px 28px',
          textAlign: 'center',
          borderBottom: '1px solid #1e293b'
        }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 36 }}>☀️</span>
            <span style={{ fontSize: 26, fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
              SolarPro
            </span>
          </div>
        </div>

        {/* Dashboard Destination Selector */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          background: '#f1f5f9',
          borderBottom: '1px solid #e2e8f0',
          padding: '5px'
        }}>
          <button
            type="button"
            onClick={() => switchTarget('user')}
            style={{
              padding: '12px 16px',
              border: 'none',
              borderRadius: 10,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              transition: 'all 0.15s ease',
              background: targetDashboard === 'user' ? '#ffffff' : 'transparent',
              color: targetDashboard === 'user' ? '#2563eb' : '#64748b',
              boxShadow: targetDashboard === 'user' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
            }}
          >
            Users Dashboard
          </button>
          <button
            type="button"
            onClick={() => switchTarget('admin')}
            style={{
              padding: '12px 16px',
              border: 'none',
              borderRadius: 10,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              transition: 'all 0.15s ease',
              background: targetDashboard === 'admin' ? '#ffffff' : 'transparent',
              color: targetDashboard === 'admin' ? '#d97706' : '#64748b',
              boxShadow: targetDashboard === 'admin' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
            }}
          >
            Admin Dashboard
          </button>
        </div>

        {/* Form Body */}
        <div style={{ padding: '28px 32px 32px' }}>



          {error && (
            <div style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: 10,
              padding: '12px 16px',
              marginBottom: 18,
              color: '#dc2626',
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              gap: 10
            }}>
              <span style={{ fontSize: 16 }}>⚠️</span>
              <div>{error}</div>
            </div>
          )}

          <form onSubmit={handleLogin}>
            <div style={{ marginBottom: 18 }}>
              <label style={{ fontSize: 14, fontWeight: 600, color: '#334155' }}>
                Email Address
              </label>
              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter email address"
                style={inp}
                autoComplete="username"
              />
            </div>

            <div style={{ marginBottom: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={{ fontSize: 14, fontWeight: 600, color: '#334155' }}>
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    fontSize: 13,
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                style={inp}
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                padding: '14px',
                background: targetDashboard === 'admin' ? '#0f172a' : '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: 10,
                fontSize: 15,
                fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'background 0.2s',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8
              }}
            >
              {loading ? (
                'Authenticating...'
              ) : (
                <>
                  <span>
                    {targetDashboard === 'admin'
                      ? 'Sign In to Admin Dashboard'
                      : 'Sign In to Users Dashboard'}
                  </span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Footer */}
        <div style={{
          background: '#f8fafc',
          borderTop: '1px solid #e2e8f0',
          padding: '14px 32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 13,
          color: '#64748b'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 15 }}>☀️</span>
            <span style={{ fontWeight: 600, color: '#334155' }}>SolarPro EPC Suite</span>
          </div>
          <span style={{ color: '#94a3b8' }}>v1.1.0</span>
        </div>
      </div>
    </div>
  );
}

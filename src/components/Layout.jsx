import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import api from '../api';
import { signOut } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../firebase';

const NAV = [
  { to: '/',           label: 'Dashboard', icon: '⊞', end: true },
  { to: '/customers',  label: 'Customers', icon: '👥' },
  { to: '/jobs',       label: 'Jobs',      icon: '🔧' },
  { to: '/stock',      label: 'Stock',     icon: '📦' },
  { to: '/accounts',   label: 'Accounts',  icon: '💰' },
  { to: '/team',       label: 'Team',      icon: '🪪' },
  { to: '/settings',   label: 'Settings',  icon: '⚙️' },
];

function LicenseBanner() {
  const org = JSON.parse(localStorage.getItem('organization') || '{}');
  if (!org.status) return null;
  if (org.status === 'trial' && org.trialEndsAt) {
    const daysLeft = Math.ceil((new Date(org.trialEndsAt) - new Date()) / 86400000);
    if (daysLeft > 7) return null;
    return (
      <div style={{
        background: daysLeft <= 2 ? '#fef2f2' : '#fffbeb',
        color: daysLeft <= 2 ? '#991b1b' : '#92400e',
        fontSize: 13,
        padding: '8px 28px',
        borderBottom: '1px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <span>
          {daysLeft > 0 ? `Trial ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'} — contact us to activate your permanent license.` : 'Your trial has ended. Contact us to activate your license.'}
        </span>
      </div>
    );
  }
  return null;
}

export default function Layout() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(() => JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}'));
  const [org, setOrg] = useState(() => JSON.parse(localStorage.getItem('organization') || '{}'));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const companyName = org.name || 'SolarPro';

  useEffect(() => {
    // Dynamic tab/page title showing company name
    document.title = `${companyName} — SolarPro`;
  }, [companyName]);

  useEffect(() => {
    // Sync current user state
    function onUserUpdate() {
      setCurrentUser(JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}'));
    }
    window.addEventListener('storage', onUserUpdate);
    window.addEventListener('userUpdated', onUserUpdate);

    // Sync company/organization details from API
    api.get('/settings').then(res => {
      if (res.data?.name) {
        setOrg(prev => ({ ...prev, ...res.data }));
        const stored = JSON.parse(localStorage.getItem('organization') || '{}');
        localStorage.setItem('organization', JSON.stringify({ ...stored, ...res.data }));
      }
    }).catch(() => {});

    function onOrgUpdate() {
      setOrg(JSON.parse(localStorage.getItem('organization') || '{}'));
    }
    window.addEventListener('storage', onOrgUpdate);
    window.addEventListener('organizationUpdated', onOrgUpdate);
    return () => {
      window.removeEventListener('storage', onUserUpdate);
      window.removeEventListener('userUpdated', onUserUpdate);
      window.removeEventListener('storage', onOrgUpdate);
      window.removeEventListener('organizationUpdated', onOrgUpdate);
    };
  }, []);

  async function handleSignOut() {
    if (isFirebaseConfigured && auth) {
      try {
        await signOut(auth);
      } catch (err) {
        console.warn('Firebase signOut error:', err);
      }
    }
    sessionStorage.removeItem('hasSession');
    sessionStorage.removeItem('adminHasSession');
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('adminUser');
    localStorage.removeItem('hasSession');
    localStorage.removeItem('adminHasSession');
    localStorage.removeItem('user');
    localStorage.removeItem('adminUser');
    localStorage.removeItem('organization');
    navigate('/login');
  }

  return (
    <div className="app-layout">
      {/* Mobile Backdrop */}
      <div
        className={`app-sidebar-backdrop ${mobileMenuOpen ? 'open' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      {/* Sidebar Navigation */}
      <aside className={`app-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        {/* Fixed Platform Brand Logo Header (Top-Left) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 6px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 28, lineHeight: 1 }}>☀️</span>
            <div>
              <div style={{ color: 'white', fontWeight: 800, fontSize: 18, letterSpacing: '-0.02em', lineHeight: 1.2 }}>SolarPro</div>
              <div style={{ color: '#94a3b8', fontSize: 12, fontWeight: 500 }}>Business Manager</div>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="mobile-menu-btn"
            aria-label="Close navigation"
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              color: '#94a3b8',
              borderRadius: 6,
              padding: '4px 8px',
              cursor: 'pointer',
              fontSize: 16
            }}
          >
            ✕
          </button>
        </div>

        {/* User Navigation Links */}
        <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, overflowY: 'auto' }}>
          {NAV.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              onClick={() => setMobileMenuOpen(false)}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 14px',
                borderRadius: 8,
                textDecoration: 'none',
                fontSize: 14,
                background: isActive ? '#1e3a5f' : 'transparent',
                color: isActive ? '#60a5fa' : '#94a3b8',
                fontWeight: isActive ? 600 : 500,
                transition: 'all 0.15s ease',
              })}
            >
              <span style={{ fontSize: 18, width: 22, textAlign: 'center' }}>{l.icon}</span>
              {l.label}
            </NavLink>
          ))}
        </nav>

        {/* User Profile & Sign Out Footer */}
        <div style={{ borderTop: '1px solid #1e293b', paddingTop: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px', marginBottom: 2 }}>
            <div style={{ color: 'white', fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {currentUser.name || currentUser.email || 'Admin'}
            </div>
            <span style={{
              fontSize: 11,
              background: '#1e3a8a',
              color: '#93c5fd',
              padding: '2px 8px',
              borderRadius: 12,
              fontWeight: 600,
              textTransform: 'capitalize'
            }}>
              {currentUser.role || 'Owner'}
            </span>
          </div>
          <div style={{ color: '#64748b', fontSize: 12, padding: '0 8px 12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {org.name || 'SHIVAM ENTERPRISE'}
          </div>
          <button
            onClick={handleSignOut}
            style={{
              width: '100%',
              padding: '9px 12px',
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: 8,
              color: '#cbd5e1',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              transition: 'background 0.15s'
            }}
            onMouseOver={(e) => { e.currentTarget.style.background = '#334155'; }}
            onMouseOut={(e) => { e.currentTarget.style.background = '#1e293b'; }}
          >
            <span>🚪</span> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#f8fafc', minWidth: 0 }}>
        {/* Top Header Bar */}
        <header className="app-topbar">
          {/* Company Brand Logo & Name */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="mobile-menu-btn"
              aria-label="Open navigation menu"
              style={{
                background: '#f1f5f9',
                border: '1px solid #cbd5e1',
                borderRadius: 8,
                padding: '6px 10px',
                cursor: 'pointer',
                fontSize: 16,
                color: '#0f172a',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              ☰
            </button>

            {org.logoUrl ? (
              <img
                src={org.logoUrl}
                alt={companyName}
                style={{
                  height: 32,
                  width: 'auto',
                  maxWidth: 140,
                  objectFit: 'contain',
                  display: 'block'
                }}
              />
            ) : (
              <span style={{ fontSize: 22, lineHeight: 1, display: 'inline-block' }}>
                ☀️
              </span>
            )}
            <span style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {companyName}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
            <span style={{ fontSize: 13, color: '#64748b' }} className="user-email-text">
              Signed in as <strong style={{ color: '#0f172a' }}>{currentUser.name || currentUser.email || 'Admin'}</strong>
            </span>
          </div>
        </header>

        <LicenseBanner />

        {/* Scrollable Canvas for Pages */}
        <main className="app-main-canvas">
          <div style={{ maxWidth: 1400, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import api from '../api';

const ROLES = ['owner', 'manager', 'technician', 'accountant', 'sales'];
const inp   = { width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit' };
const EMPTY = { name: '', email: '', password: '', role: 'technician' };

function Avatar({ name = 'User' }) {
  const safeName = (name || 'U').trim();
  const initials = safeName.split(/\s+/).map(n => n[0] || '').join('').slice(0, 2).toUpperCase() || 'U';
  const palettes = [['#dbeafe', '#1d4ed8'], ['#dcfce7', '#166534'], ['#fef3c7', '#92400e'], ['#ede9fe', '#7c3aed'], ['#fce7f3', '#9d174d']];
  const charCode = safeName.charCodeAt(0) || 65;
  const [bg, color] = palettes[charCode % palettes.length];
  return (
    <div style={{ width: 44, height: 44, borderRadius: '50%', background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 700, flexShrink: 0 }}>
      {initials}
    </div>
  );
}

const roleBadge = r => {
  const map = {
    owner: ['#fef3c7', '#92400e'],
    manager: ['#dbeafe', '#1d4ed8'],
    technician: ['#dcfce7', '#166534'],
    accountant: ['#ede9fe', '#7c3aed'],
    sales: ['#fce7f3', '#9d174d']
  };
  const [bg, color] = map[r] || ['#f1f5f9', '#475569'];
  return <span style={{ padding: '4px 12px', borderRadius: 20, fontSize: 12, background: bg, color, fontWeight: 600, textTransform: 'capitalize' }}>{r}</span>;
};

export default function Users() {
  const [showForm, setShowForm] = useState(false);
  const [form,     setForm]     = useState(EMPTY);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [success,  setSuccess]  = useState('');

  const [currentUser, setCurrentUser] = useState(() => JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}'));

  const [userList, setUserList] = useState([]);

  useEffect(() => {
    function onUserUpdate() {
      setCurrentUser(JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}'));
    }
    window.addEventListener('storage', onUserUpdate);
    window.addEventListener('userUpdated', onUserUpdate);

    // Fetch live users
    api.get('/users').then(res => {
      if (Array.isArray(res.data)) {
        setUserList(res.data);
      }
    }).catch(() => {});

    return () => {
      window.removeEventListener('storage', onUserUpdate);
      window.removeEventListener('userUpdated', onUserUpdate);
    };
  }, []);

  async function createUser() {
    setError(''); setSuccess('');
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    const password = form.password.trim();

    if (!name || !email || !password) return setError('All fields are required');
    if (password.length < 6) return setError('Password must be at least 6 characters');
    setLoading(true);
    try {
      const res = await api.post('/users', { ...form, name, email, password });
      const newUser = res?.data || { id: Date.now().toString(), name, email, password, role: form.role };
      setUserList(prev => {
        const filtered = prev.filter(u => u.email?.toLowerCase() !== email);
        return [...filtered, newUser];
      });
      setSuccess(`✅ User account for "${name}" created! They can now sign in at /login with their credentials.`);
      setForm(EMPTY);
      setShowForm(false);
    } catch (err) {
      setError((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Failed to create user');
    }
    setLoading(false);
  }

  async function handleDeleteUser(u) {
    if (currentUser?.email?.toLowerCase() === u.email?.toLowerCase()) {
      return alert('You cannot delete your own active user account.');
    }
    if (!confirm(`Are you sure you want to remove user "${u.name}" (${u.email})?`)) return;
    try {
      await api.delete(`/users/${u.id || u.email}`);
      setUserList(prev => prev.filter(user => (user.id || user.email) !== (u.id || u.email)));
      setSuccess(`🗑️ User account "${u.name}" was successfully removed.`);
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      alert((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Failed to delete user');
    }
  }

  function handleSwitchUser(u) {
    sessionStorage.setItem('user', JSON.stringify(u));
    localStorage.removeItem('user');
    setCurrentUser(u);
    window.dispatchEvent(new Event('userUpdated'));
    setSuccess(`👤 Switched active session to ${u.name} (${u.role})`);
    setTimeout(() => setSuccess(''), 3000);
  }

  const label = t => <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>{t}</label>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>Users & System Access</h2>
          <p style={{ color: '#64748b', fontSize: 14, margin: '4px 0 0' }}>Manage login access and roles for your business organization.</p>
        </div>
        <button
          onClick={() => { setShowForm(true); setError(''); setSuccess(''); }}
          style={{ padding: '10px 20px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap' }}
        >
          + Create User
        </button>
      </div>

      {success && (
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: 16, marginBottom: 20, color: '#166534', fontSize: 14, lineHeight: 1.6 }}>
          {success}
        </div>
      )}

      {showForm && (
        <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 14, padding: 28, marginBottom: 24, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6, color: '#0f172a' }}>Create User Account</h3>
          <p style={{ fontSize: 14, color: '#64748b', marginBottom: 20 }}>This team member will be able to log in to SolarPro with these credentials.</p>

          {error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px', marginBottom: 16, color: '#dc2626', fontSize: 13 }}>{error}</div>}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              {label('Full Name')}
              <input
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                style={inp}
              />
            </div>
            <div>
              {label('Email Address (Login Username)')}
              <input
                type="email"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                style={inp}
              />
            </div>
            <div>
              {label('Temporary Password')}
              <input
                type="password"
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                style={inp}
              />
            </div>
            <div>
              {label('System Role')}
              <select
                value={form.role}
                onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
                style={{ ...inp, background: 'white' }}
              >
                {ROLES.map(r => (
                  <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ marginTop: 16, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '12px 16px', fontSize: 12, color: '#475569', lineHeight: 1.6 }}>
            <strong style={{ color: '#0f172a' }}>Role Permissions Guide:</strong><br />
            🔴 <strong>Owner</strong> — full control over company settings, invoices, stock, and team<br />
            🟠 <strong>Manager</strong> — manage customers, jobs, inventory, and assignments<br />
            🟢 <strong>Technician</strong> — view and update job status on-site<br />
            🔵 <strong>Accountant</strong> — create invoices and record customer payments
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
            <button
              onClick={createUser}
              disabled={loading}
              style={{ padding: '10px 24px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14 }}
            >
              {loading ? 'Creating...' : 'Create User'}
            </button>
            <button
              onClick={() => setShowForm(false)}
              style={{ padding: '10px 18px', border: '1px solid #cbd5e1', borderRadius: 8, cursor: 'pointer', background: 'white', fontWeight: 500, fontSize: 14 }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* User Accounts Table */}
      <div className="table-card" style={{ marginBottom: 24 }}>
        <div className="table-responsive">
          <table style={{ width: '100%', minWidth: 580, borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                {['User', 'Email', 'Role', 'Status', 'Session / Actions'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '14px 18px', color: '#64748b', fontWeight: 600, borderBottom: '1px solid #e2e8f0', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {userList.map(u => {
                const isCurrent = currentUser?.email?.toLowerCase() === u.email?.toLowerCase();
                return (
                  <tr key={u.id || u.email} style={{ borderBottom: '1px solid #f1f5f9', background: isCurrent ? '#f0fdf4' : 'transparent' }}>
                    <td style={{ padding: '14px 18px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <Avatar name={u.name} />
                        <div>
                          <span style={{ fontWeight: 600, color: '#0f172a' }}>{u.name}</span>
                          {isCurrent && (
                            <span style={{ marginLeft: 8, fontSize: 11, background: '#dcfce7', color: '#166534', padding: '2px 6px', borderRadius: 6, fontWeight: 700 }}>
                              Active You
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px', color: '#475569' }}>{u.email}</td>
                    <td style={{ padding: '14px 18px' }}>{roleBadge(u.role)}</td>
                    <td style={{ padding: '14px 18px' }}>
                      <span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 12, background: '#dcfce7', color: '#166534', fontWeight: 600 }}>Active</span>
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      {isCurrent ? (
                        <span style={{ fontSize: 12, color: '#166534', fontWeight: 600 }}>● Currently signed in</span>
                      ) : (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <button
                            onClick={() => handleSwitchUser(u)}
                            style={{
                              padding: '6px 14px',
                              background: 'white',
                              border: '1px solid #cbd5e1',
                              borderRadius: 6,
                              fontSize: 12,
                              color: '#1e293b',
                              cursor: 'pointer',
                              fontWeight: 600,
                              transition: 'all 0.15s ease'
                            }}
                            onMouseOver={e => { e.currentTarget.style.background = '#f1f5f9'; }}
                            onMouseOut={e => { e.currentTarget.style.background = 'white'; }}
                          >
                            Switch
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u)}
                            style={{
                              padding: '6px 12px',
                              background: '#fef2f2',
                              border: '1px solid #fecaca',
                              borderRadius: 6,
                              fontSize: 12,
                              color: '#b91c1c',
                              cursor: 'pointer',
                              fontWeight: 600,
                              transition: 'all 0.15s ease'
                            }}
                            onMouseOver={e => { e.currentTarget.style.background = '#fee2e2'; }}
                            onMouseOut={e => { e.currentTarget.style.background = '#fef2f2'; }}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

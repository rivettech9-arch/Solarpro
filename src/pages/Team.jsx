import { useEffect, useState } from 'react';
import api from '../api';

const ROLES = ['Technician', 'Senior Technician', 'Sales', 'Accounts', 'Manager', 'Owner'];
const EMPTY = { name: '', role: 'Technician', phone: '' };
const inp   = { width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit' };

function Avatar({ name = 'Team' }) {
  const safeName = (name || 'TM').trim();
  const initials = safeName.split(/\s+/).map(n => n[0] || '').join('').slice(0, 2).toUpperCase() || 'TM';
  const palettes = [['#dbeafe', '#1d4ed8'], ['#dcfce7', '#166534'], ['#fef3c7', '#92400e'], ['#ede9fe', '#7c3aed'], ['#fce7f3', '#9d174d']];
  const charCode = safeName.charCodeAt(0) || 65;
  const [bg, color] = palettes[charCode % palettes.length];
  return (
    <div style={{ width: 48, height: 48, borderRadius: '50%', background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 700, flexShrink: 0 }}>
      {initials}
    </div>
  );
}

export default function Team() {
  const [members,  setMembers]  = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form,     setForm]     = useState(EMPTY);
  const [loading,  setLoading]  = useState(false);

  const load = () => api.get('/team').then(r => setMembers(Array.isArray(r.data) ? r.data : []));
  useEffect(() => { load(); }, []);

  async function save() {
    if (!form.name.trim()) return alert('Team member name is required');
    if (!form.phone.trim()) return alert('Phone number is required');
    setLoading(true);
    try {
      await api.post('/team', form);
      load();
      setShowForm(false);
      setForm(EMPTY);
    } catch (err) {
      alert((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Error saving team member');
    }
    setLoading(false);
  }

  async function remove(id) {
    if (!confirm('Remove this team member?')) return;
    await api.delete(`/team/${id}`);
    load();
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>Field Team & Staff</h2>
          <p style={{ color: '#64748b', fontSize: 14, margin: '4px 0 0' }}>Manage technicians, solar installers, and office coordinators.</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          style={{ padding: '10px 20px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap' }}
        >
          + Add Member
        </button>
      </div>

      {showForm && (
        <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 14, padding: 28, marginBottom: 24, maxWidth: 520, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 18, color: '#0f172a' }}>Add Team Member</h3>
          <div style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Full Name</label>
            <input
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value.replace(/[^a-zA-Z\s'.-]/g, '') })}
              style={inp}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 20 }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Role</label>
              <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} style={inp}>
                {ROLES.map(r => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Phone</label>
              <input
                value={form.phone}
                inputMode="numeric"
                onChange={e => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                style={inp}
              />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={save} disabled={loading} style={{ padding: '10px 24px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14 }}>
              {loading ? 'Saving...' : 'Save Member'}
            </button>
            <button onClick={() => setShowForm(false)} style={{ padding: '10px 18px', border: '1px solid #cbd5e1', borderRadius: 8, cursor: 'pointer', background: 'white', fontWeight: 500, fontSize: 14 }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {members.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 60, color: '#94a3b8', background: 'white', borderRadius: 14, border: '1px solid #e2e8f0', fontSize: 15 }}>
          No team members added yet — click "+ Add Member".
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18, width: '100%' }}>
          {members.map(m => (
            <div key={m.id} style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 14, padding: 22, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
                <Avatar name={m.name} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16, color: '#0f172a' }}>{m.name}</div>
                  <div style={{ fontSize: 13, color: '#64748b', marginTop: 2, fontWeight: 500 }}>{m.role}</div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #f1f5f9', paddingTop: 14 }}>
                <div style={{ fontSize: 13, color: '#475569', fontWeight: 500 }}>📞 {m.phone}</div>
                <button
                  onClick={() => remove(m.id)}
                  style={{ padding: '5px 12px', border: '1px solid #fecaca', borderRadius: 6, cursor: 'pointer', fontSize: 12, background: '#fef2f2', color: '#dc2626', fontWeight: 500 }}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

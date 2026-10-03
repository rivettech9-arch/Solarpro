import { useEffect, useState } from 'react';
import api from '../api';

const STAGES = ['Lead', 'Quotation sent', 'In progress', 'Installed'];
const EMPTY  = { name: '', phone: '', address: '', state: '24-Gujarat', stage: 'Lead', systemKw: '', notes: '' };
const inp    = { width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit' };

const stageBadge = s => {
  const map = {
    'Installed': ['#dcfce7', '#166534'],
    'In progress': ['#dbeafe', '#1d4ed8'],
    'Lead': ['#f1f5f9', '#475569'],
    'Quotation sent': ['#fef3c7', '#92400e']
  };
  const [bg, color] = map[s] || ['#f1f5f9', '#475569'];
  return <span style={{ padding: '4px 12px', borderRadius: 20, fontSize: 12, background: bg, color, fontWeight: 600 }}>{s}</span>;
};

export default function Customers() {
  const [customers,    setCustomers]    = useState([]);
  const [showForm,     setShowForm]     = useState(false);
  const [form,         setForm]         = useState(EMPTY);
  const [editing,      setEditing]      = useState(null);
  const [search,       setSearch]       = useState('');
  const [loading,      setLoading]      = useState(false);
  const [notification, setNotification] = useState(null);

  const load = () => api.get('/customers').then(r => setCustomers(Array.isArray(r.data) ? r.data : []));
  useEffect(() => {
    load();
    const handleUpdate = () => load();
    window.addEventListener('solarpro_customer_updated', handleUpdate);
    window.addEventListener('solarpro_jobs_updated', handleUpdate);
    return () => {
      window.removeEventListener('solarpro_customer_updated', handleUpdate);
      window.removeEventListener('solarpro_jobs_updated', handleUpdate);
    };
  }, []);

  async function updateStage(id, stage) {
    try {
      await api.put(`/customers/${id}`, { stage });
      load();
      setNotification({
        type: 'success',
        message: `Customer stage updated to "${stage}".`
      });
      setTimeout(() => setNotification(null), 4000);
    } catch (err) {
      alert((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Error updating stage');
    }
  }

  async function save() {
    if (!form.name.trim()) return alert('Customer name is required');
    if (!form.phone.trim()) return alert('Phone number is required');
    setLoading(true);
    try {
      const payload = { ...form, systemKw: parseFloat(form.systemKw) || 0 };
      editing ? await api.put(`/customers/${editing}`, payload) : await api.post('/customers', payload);
      load();
      closeForm();
    } catch (err) {
      alert((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Error saving customer');
    }
    setLoading(false);
  }

  async function del(id) {
    if (!confirm('Delete this customer? This will also remove any associated jobs and invoices.')) return;
    await api.delete(`/customers/${id}`).catch(e => alert((e.isNetworkError ? 'Network error — check your connection' : (e.response?.data?.error?.message || e.response?.data?.error)) || 'Cannot delete'));
    load();
  }

  function openEdit(c) {
    setForm({ name: c.name, phone: c.phone, address: c.address, state: c.state || '24-Gujarat', stage: c.stage, systemKw: c.systemKw, notes: c.notes || '' });
    setEditing(c.id);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setForm(EMPTY);
  }

  const filtered = customers.filter(c =>
    (c.name || '').toLowerCase().includes(search.toLowerCase()) || (c.phone || '').includes(search)
  );

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>Customers</h2>
          <p style={{ color: '#64748b', fontSize: 14, margin: '4px 0 0' }}>Manage rooftop solar leads from survey to installation.</p>
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <input
            placeholder="Search name or phone..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ ...inp, width: 240, minWidth: 160 }}
          />
          <button
            onClick={() => { setShowForm(true); setEditing(null); setForm(EMPTY); }}
            style={{ padding: '10px 20px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap' }}
          >
            + Add Customer
          </button>
        </div>
      </div>

      {showForm && (
        <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 14, padding: 28, marginBottom: 24, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 18, color: '#0f172a' }}>{editing ? 'Edit Customer' : 'New Customer'}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {[['name', 'Full name'], ['phone', 'Phone number']].map(([f, l]) => (
              <div key={f}>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>{l}</label>
                <input
                  value={form[f]}
                  inputMode={f === 'phone' ? 'numeric' : 'text'}
                  onChange={e => {
                    let v = e.target.value;
                    if (f === 'name') v = v.replace(/[^a-zA-Z\s'.-]/g, '');
                    if (f === 'phone') v = v.replace(/\D/g, '').slice(0, 10);
                    setForm({ ...form, [f]: v });
                  }}
                  style={inp}
                />
              </div>
            ))}
            <div style={{ gridColumn: '1/-1' }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Site Address</label>
              <input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} style={inp} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Pipeline Stage</label>
              <select value={form.stage} onChange={e => setForm({ ...form, stage: e.target.value })} style={inp}>
                {STAGES.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>State (GST)</label>
              <input value={form.state || ''} onChange={e => setForm({ ...form, state: e.target.value })} style={inp} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>System Size (kW)</label>
              <input type="number" value={form.systemKw} onChange={e => setForm({ ...form, systemKw: e.target.value })} style={inp} />
            </div>
            <div style={{ gridColumn: '1/-1' }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Notes</label>
              <textarea
                value={form.notes}
                onChange={e => setForm({ ...form, notes: e.target.value })}
                style={{ ...inp, height: 75, resize: 'vertical' }}
              />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
            <button onClick={save} disabled={loading} style={{ padding: '10px 24px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14 }}>
              {loading ? 'Saving...' : editing ? 'Update Customer' : 'Save Customer'}
            </button>
            <button onClick={closeForm} style={{ padding: '10px 18px', border: '1px solid #cbd5e1', borderRadius: 8, cursor: 'pointer', background: 'white', fontWeight: 500, fontSize: 14 }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {notification && (
        <div style={{
          padding: '12px 18px',
          borderRadius: 10,
          marginBottom: 20,
          background: '#ecfdf5',
          color: '#065f46',
          border: '1px solid #a7f3d0',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          fontSize: 14,
          fontWeight: 600,
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)'
        }}>
          <span style={{ fontSize: 18 }}>🔄</span>
          <span>{notification.message}</span>
        </div>
      )}

      <div className="table-card">
        <div className="table-responsive">
          <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                {['Name', 'Phone', 'Address', 'Stage', 'System', 'Actions'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '14px 18px', color: '#64748b', fontWeight: 600, borderBottom: '1px solid #e2e8f0', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 50, color: '#94a3b8' }}>
                    {customers.length === 0 ? 'No customers yet — click "+ Add Customer" to get started!' : 'No customers match your search.'}
                  </td>
                </tr>
              ) : (
                filtered.map(c => (
                  <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '14px 18px', fontWeight: 600, color: '#0f172a' }}>{c.name}</td>
                    <td style={{ padding: '14px 18px', color: '#475569' }}>{c.phone}</td>
                    <td style={{ padding: '14px 18px', color: '#64748b', maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.address}</td>
                    <td style={{ padding: '14px 18px' }}>
                      <select
                        value={c.stage}
                        onChange={e => updateStage(c.id, e.target.value)}
                        style={{
                          border: '1px solid #cbd5e1',
                          borderRadius: 6,
                          padding: '5px 10px',
                          fontSize: 13,
                          cursor: 'pointer',
                          background: 'white',
                          fontWeight: 600,
                          color: c.stage === 'Installed' ? '#166534' : c.stage === 'In progress' ? '#1d4ed8' : '#334155'
                        }}
                      >
                        {STAGES.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td style={{ padding: '14px 18px', fontWeight: 600, color: '#0f172a' }}>{c.systemKw} kW</td>
                    <td style={{ padding: '14px 18px', display: 'flex', gap: 8 }}>
                      <button onClick={() => openEdit(c)} style={{ padding: '6px 14px', border: '1px solid #cbd5e1', borderRadius: 7, cursor: 'pointer', fontSize: 13, background: 'white', fontWeight: 500 }}>
                        Edit
                      </button>
                      <button onClick={() => del(c.id)} style={{ padding: '6px 14px', border: '1px solid #fecaca', borderRadius: 7, cursor: 'pointer', fontSize: 13, background: '#fef2f2', color: '#dc2626', fontWeight: 500 }}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

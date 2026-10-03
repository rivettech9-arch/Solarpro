import { useEffect, useState, useRef } from 'react';
import api from '../api';

const STATUSES = ['Scheduled', 'Pending', 'In progress', 'Done'];
const EMPTY    = { customerId: '', techName: '', systemSize: '', startDate: '', status: 'Scheduled', notes: '' };
const inp      = { width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit' };

const badge = s => {
  const map = {
    'Done': ['#dcfce7', '#166534'],
    'In progress': ['#dbeafe', '#1d4ed8'],
    'Pending': ['#fef3c7', '#92400e'],
    'Scheduled': ['#f1f5f9', '#475569']
  };
  const [bg, color] = map[s] || ['#f1f5f9', '#475569'];
  return <span style={{ padding: '4px 12px', borderRadius: 20, fontSize: 12, background: bg, color, fontWeight: 600 }}>{s}</span>;
};

function DateInput({ value, onChange }) {
  const ref = useRef();
  const openPicker = () => {
    try { ref.current?.showPicker?.(); } catch { ref.current?.focus(); }
  };
  return (
    <input
      ref={ref}
      type="date"
      value={value}
      onChange={onChange}
      onClick={openPicker}
      onFocus={openPicker}
      style={{ ...inp, cursor: 'pointer' }}
    />
  );
}

export default function Jobs() {
  const [jobs,         setJobs]         = useState([]);
  const [customers,    setCustomers]    = useState([]);
  const [showForm,     setShowForm]     = useState(false);
  const [form,         setForm]         = useState(EMPTY);
  const [editing,      setEditing]      = useState(null);
  const [loading,      setLoading]      = useState(false);
  const [notification, setNotification] = useState(null);

  const load = () => api.get('/jobs').then(r => setJobs(Array.isArray(r.data) ? r.data : []));
  const loadCust = () => api.get('/customers').then(r => setCustomers(Array.isArray(r.data) ? r.data : []));

  useEffect(() => {
    load();
    loadCust();
    const handleSync = () => {
      load();
      loadCust();
    };
    window.addEventListener('solarpro_jobs_updated', handleSync);
    window.addEventListener('solarpro_customer_updated', handleSync);
    return () => {
      window.removeEventListener('solarpro_jobs_updated', handleSync);
      window.removeEventListener('solarpro_customer_updated', handleSync);
    };
  }, []);

  async function save() {
    if (!form.customerId) return alert('Please select a customer');
    if (!form.techName.trim()) return alert('Please enter technician name');
    if (!form.startDate) return alert('Please select a start date');
    setLoading(true);
    try {
      const payload = {
        ...form,
        systemSize: parseFloat(form.systemSize) || 0,
        startDate: new Date(form.startDate).toISOString()
      };
      const res = editing ? await api.put(`/jobs/${editing}`, payload) : await api.post('/jobs', payload);
      load();
      closeForm();
      if (res?.data?.syncMessage) {
        setNotification({ type: 'success', message: res.data.syncMessage });
        setTimeout(() => setNotification(null), 5000);
      }
    } catch (err) {
      alert((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Error saving job');
    }
    setLoading(false);
  }

  async function updateStatus(id, status) {
    try {
      const res = await api.put(`/jobs/${id}`, { status });
      load();
      if (res?.data?.syncMessage) {
        setNotification({ type: 'success', message: res.data.syncMessage });
        setTimeout(() => setNotification(null), 5000);
      }
    } catch (err) {
      alert((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Error updating status');
    }
  }

  async function del(id) {
    if (!confirm('Delete this installation job? Panels will be reconciled with inventory.')) return;
    try {
      const res = await api.delete(`/jobs/${id}`);
      load();
      if (res?.data?.syncMessage) {
        setNotification({ type: 'info', message: res.data.syncMessage });
        setTimeout(() => setNotification(null), 5000);
      }
    } catch (e) {
      alert((e.isNetworkError ? 'Network error — check your connection' : (e.response?.data?.error?.message || e.response?.data?.error)) || 'Cannot delete');
    }
  }

  function openEdit(j) {
    setForm({
      customerId: j.customerId,
      techName: j.techName,
      systemSize: j.systemSize,
      startDate: j.startDate ? j.startDate.slice(0, 10) : '',
      status: j.status,
      notes: j.notes || ''
    });
    setEditing(j.id);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setForm(EMPTY);
  }

  const label = text => <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>{text}</label>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>Installation & Field Jobs</h2>
          <p style={{ color: '#64748b', fontSize: 14, margin: '4px 0 0' }}>Assign technicians and track solar projects on-site.</p>
        </div>
        <button
          onClick={() => { setShowForm(true); setEditing(null); setForm(EMPTY); }}
          style={{ padding: '10px 20px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap' }}
        >
          + New Job
        </button>
      </div>

      {showForm && (
        <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 14, padding: 28, marginBottom: 24, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 18, color: '#0f172a' }}>{editing ? 'Edit Job' : 'New Installation Job'}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div style={{ gridColumn: '1/-1' }}>
              {label('Customer')}
              <select
                value={form.customerId}
                onChange={e => {
                  const selId = e.target.value;
                  const selCust = customers.find(c => String(c.id) === String(selId));
                  setForm(prev => ({
                    ...prev,
                    customerId: selId,
                    systemSize: selCust?.systemKw || prev.systemSize || '',
                    notes: prev.notes || selCust?.notes || ''
                  }));
                }}
                style={inp}
              >
                <option value="">Select customer</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone}){c.systemKw ? ` — ${c.systemKw} kW` : ''}{c.stage ? ` [${c.stage}]` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              {label('Technician name')}
              <input
                value={form.techName}
                onChange={e => setForm({ ...form, techName: e.target.value.replace(/[^a-zA-Z\s'.-]/g, '') })}
                style={inp}
              />
            </div>
            <div>
              {label('System size (kW)')}
              <input
                type="number"
                value={form.systemSize}
                onChange={e => setForm({ ...form, systemSize: e.target.value })}
                style={inp}
              />
              {form.systemSize > 0 && (
                <div style={{ fontSize: 12, color: '#059669', marginTop: 4, fontWeight: 500 }}>
                  ⚡ Approx. {Math.round(form.systemSize * 1.85)} solar panels calculated for this job
                </div>
              )}
            </div>
            <div>
              {label('Start date')}
              <DateInput value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} />
            </div>
            <div>
              {label('Status')}
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} style={inp}>
                {STATUSES.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div style={{ gridColumn: '1/-1' }}>
              {label('Notes (optional)')}
              <textarea
                value={form.notes}
                onChange={e => setForm({ ...form, notes: e.target.value })}
                style={{ ...inp, height: 75, resize: 'vertical' }}
              />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
            <button onClick={save} disabled={loading} style={{ padding: '10px 24px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14 }}>
              {loading ? 'Saving...' : editing ? 'Update Job' : 'Save Job'}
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
          background: notification.type === 'info' ? '#eff6ff' : '#ecfdf5',
          color: notification.type === 'info' ? '#1e40af' : '#065f46',
          border: `1px solid ${notification.type === 'info' ? '#bfdbfe' : '#a7f3d0'}`,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          fontSize: 14,
          fontWeight: 600,
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)'
        }}>
          <span style={{ fontSize: 18 }}>📦</span>
          <span>{notification.message}</span>
        </div>
      )}

      <div className="table-card">
        <div className="table-responsive">
          <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                {['Customer', 'Technician', 'Size', 'Start date', 'Status', 'Actions'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '14px 18px', color: '#64748b', fontWeight: 600, borderBottom: '1px solid #e2e8f0', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 50, color: '#94a3b8' }}>
                    No active jobs — click "+ New Job" to assign a field installation.
                  </td>
                </tr>
              ) : (
                jobs.map(j => {
                  const custName = j.customer?.name || customers.find(c => String(c.id) === String(j.customerId))?.name || 'Customer';
                  return (
                    <tr key={j.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '14px 18px', fontWeight: 600, color: '#0f172a' }}>{custName}</td>
                      <td style={{ padding: '14px 18px', color: '#475569' }}>{j.techName}</td>
                      <td style={{ padding: '14px 18px', fontWeight: 600, color: '#0f172a' }}>{j.systemSize} kW</td>
                      <td style={{ padding: '14px 18px', color: '#64748b' }}>
                        {j.startDate ? new Date(j.startDate).toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td style={{ padding: '14px 18px' }}>
                        <select
                          value={j.status}
                          onChange={e => updateStatus(j.id, e.target.value)}
                          style={{ border: '1px solid #cbd5e1', borderRadius: 6, padding: '5px 10px', fontSize: 13, cursor: 'pointer', background: 'white', fontWeight: 500 }}
                        >
                          {STATUSES.map(s => <option key={s}>{s}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: '14px 18px', display: 'flex', gap: 8 }}>
                        <button onClick={() => openEdit(j)} style={{ padding: '6px 14px', border: '1px solid #cbd5e1', borderRadius: 7, cursor: 'pointer', fontSize: 13, background: 'white', fontWeight: 500 }}>
                          Edit
                        </button>
                        <button onClick={() => del(j.id)} style={{ padding: '6px 14px', border: '1px solid #fecaca', borderRadius: 7, cursor: 'pointer', fontSize: 13, background: '#fef2f2', color: '#dc2626', fontWeight: 500 }}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

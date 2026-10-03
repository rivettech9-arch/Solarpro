import { useEffect, useState } from 'react';
import api from '../api';

const CATS  = ['Panels', 'Inverters', 'Batteries', 'Accessories', 'Structure', 'Other'];
const EMPTY = { name: '', category: 'Panels', qty: '', minQty: '', unitPrice: '' };
const inp   = { width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit' };

export default function Stock() {
  const [items,    setItems]    = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form,     setForm]     = useState(EMPTY);
  const [editing,  setEditing]  = useState(null);
  const [loading,  setLoading]  = useState(false);

  const load = () => api.get('/stock').then(r => setItems(Array.isArray(r.data) ? r.data : []));
  useEffect(() => {
    load();
    const handleStockUpdate = () => load();
    window.addEventListener('solarpro_stock_updated', handleStockUpdate);
    return () => window.removeEventListener('solarpro_stock_updated', handleStockUpdate);
  }, []);

  async function save() {
    if (!form.name.trim()) return alert('Item name is required');
    setLoading(true);
    try {
      const payload = {
        ...form,
        qty: parseInt(form.qty, 10) || 0,
        minQty: parseInt(form.minQty, 10) || 0,
        unitPrice: parseFloat(form.unitPrice) || 0
      };
      editing ? await api.put(`/stock/${editing}`, payload) : await api.post('/stock', payload);
      load();
      closeForm();
    } catch (err) {
      alert((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Error saving item');
    }
    setLoading(false);
  }

  function openEdit(item) {
    setForm({ name: item.name, category: item.category, qty: item.qty, minQty: item.minQty, unitPrice: item.unitPrice });
    setEditing(item.id);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setForm(EMPTY);
  }

  async function del(id) {
    if (!confirm('Delete this stock item from inventory?')) return;
    await api.delete(`/stock/${id}`).catch(e => alert((e.isNetworkError ? 'Network error — check your connection' : (e.response?.data?.error?.message || e.response?.data?.error)) || 'Cannot delete'));
    load();
  }

  const totalValue = items.reduce((sum, item) => sum + (item.qty * item.unitPrice), 0);
  const lowCount = items.filter(i => i.qty < i.minQty).length;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>Stock & Warehouse Inventory</h2>
          <p style={{ color: '#64748b', fontSize: 14, margin: '4px 0 0' }}>Track solar panels, inverters, batteries, and balance-of-system items.</p>
        </div>
        <button
          onClick={() => { setShowForm(true); setEditing(null); setForm(EMPTY); }}
          style={{ padding: '10px 20px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap' }}
        >
          + Add Stock Item
        </button>
      </div>

      {showForm && (
        <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 14, padding: 28, marginBottom: 24, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 18, color: '#0f172a' }}>{editing ? 'Edit Item' : 'New Stock Item'}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div style={{ gridColumn: '1/-1' }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Item Name / Specification</label>
              <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} style={inp} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Category</label>
              <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} style={inp}>
                {CATS.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Unit Price (₹)</label>
              <input type="number" value={form.unitPrice} onChange={e => setForm({ ...form, unitPrice: e.target.value })} style={inp} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Current Warehouse Quantity</label>
              <input type="number" value={form.qty} onChange={e => setForm({ ...form, qty: e.target.value })} style={inp} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Minimum Threshold (Alert below)</label>
              <input type="number" value={form.minQty} onChange={e => setForm({ ...form, minQty: e.target.value })} style={inp} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
            <button onClick={save} disabled={loading} style={{ padding: '10px 24px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14 }}>
              {loading ? 'Saving...' : editing ? 'Update Item' : 'Save Item'}
            </button>
            <button onClick={closeForm} style={{ padding: '10px 18px', border: '1px solid #cbd5e1', borderRadius: 8, cursor: 'pointer', background: 'white', fontWeight: 500, fontSize: 14 }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="table-card">
        <div className="table-responsive">
          <table style={{ width: '100%', minWidth: 720, borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                {['Item', 'Category', 'In stock', 'Min level', 'Unit price', 'Stock value', 'Status', 'Actions'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '14px 18px', color: '#64748b', fontWeight: 600, borderBottom: '1px solid #e2e8f0', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 50, color: '#94a3b8' }}>
                    No stock items in inventory — click "+ Add Stock Item".
                  </td>
                </tr>
              ) : (
                items.map(item => {
                  const isLow = item.qty < item.minQty;
                  return (
                    <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9', background: isLow ? '#fffbfb' : 'white' }}>
                      <td style={{ padding: '14px 18px', fontWeight: 600, color: '#0f172a' }}>{item.name}</td>
                      <td style={{ padding: '14px 18px' }}>
                        <span style={{ padding: '3px 10px', borderRadius: 6, fontSize: 12, background: '#f1f5f9', color: '#475569', fontWeight: 500 }}>
                          {item.category}
                        </span>
                      </td>
                      <td style={{ padding: '14px 18px', fontWeight: 700, color: isLow ? '#dc2626' : '#059669' }}>{item.qty}</td>
                      <td style={{ padding: '14px 18px', color: '#64748b' }}>{item.minQty}</td>
                      <td style={{ padding: '14px 18px', color: '#475569' }}>₹{item.unitPrice?.toLocaleString('en-IN')}</td>
                      <td style={{ padding: '14px 18px', fontWeight: 600, color: '#0f172a' }}>₹{(item.qty * item.unitPrice)?.toLocaleString('en-IN')}</td>
                      <td style={{ padding: '14px 18px' }}>
                        <span style={{ padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: isLow ? '#fee2e2' : '#dcfce7', color: isLow ? '#dc2626' : '#166534' }}>
                          {isLow ? '⚠️ Low Stock' : '✓ In Stock'}
                        </span>
                      </td>
                      <td style={{ padding: '14px 18px', display: 'flex', gap: 8 }}>
                        <button onClick={() => openEdit(item)} style={{ padding: '6px 14px', border: '1px solid #cbd5e1', borderRadius: 7, cursor: 'pointer', fontSize: 13, background: 'white', fontWeight: 500 }}>
                          Edit
                        </button>
                        <button onClick={() => del(item.id)} style={{ padding: '6px 14px', border: '1px solid #fecaca', borderRadius: 7, cursor: 'pointer', fontSize: 13, background: '#fef2f2', color: '#dc2626', fontWeight: 500 }}>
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

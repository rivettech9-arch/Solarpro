import { useEffect, useState, Fragment } from 'react';
import { useNavigate } from 'react-router-dom';
import adminApi from './adminApi';

const EMPTY = { orgName:'', ownerName:'', ownerEmail:'', ownerPassword:'', status:'trial', trialDays:14 };
const DETAIL_EMPTY = { phone:'', email:'', gstNumber:'', billingAddress:'', notes:'' };
const inp = { width:'100%', padding:'8px 10px', border:'1px solid #e2e8f0', borderRadius:7, fontSize:13, outline:'none', fontFamily:'inherit', boxSizing:'border-box' };
const NAME_RE = /^[a-zA-Z\s'.-]+$/;
const PHONE_RE = /^\d{10}$/;

const statusBadge = s => {
  const map = { trial:['#fef3c7','#92400e'], active:['#dcfce7','#166534'], suspended:['#fee2e2','#991b1b'], cancelled:['#f1f5f9','#475569'] };
  const [bg,color] = map[s] || map.cancelled;
  return <span style={{ padding:'3px 10px', borderRadius:20, fontSize:11, background:bg, color, fontWeight:600, textTransform:'capitalize' }}>{s}</span>;
};

export default function AdminDashboard() {
  const [orgs, setOrgs] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [detailForm, setDetailForm] = useState(DETAIL_EMPTY);
  const [detailSaving, setDetailSaving] = useState(false);
  const [extendTarget, setExtendTarget] = useState(null);
  const [extendDays, setExtendDays] = useState('365');
  const navigate = useNavigate();
  const admin = JSON.parse(sessionStorage.getItem('adminUser') || localStorage.getItem('adminUser') || '{}');

  async function load() {
    try {
      const res = await adminApi.get('/admin/organizations');
      const list = Array.isArray(res.data) ? res.data : (res.data?.organizations || []);
      setOrgs(list);
    } catch (err) {
      console.warn('Error fetching organizations:', err);
      setOrgs([]);
    }
  }
  useEffect(() => { load(); }, []);


  function toggleExpand(org) {
    if (expanded === org.id) { setExpanded(null); return; }
    setExpanded(org.id);
    setDetailForm({ phone: org.phone||'', email: org.email||'', gstNumber: org.gstNumber||'', billingAddress: org.billingAddress||'', notes: org.notes||'' });
  }

  async function saveDetails(org) {
    if (detailForm.phone && !PHONE_RE.test(detailForm.phone)) return alert('Phone must be exactly 10 digits');
    setDetailSaving(true);
    try {
      await adminApi.put(`/admin/organizations/${org.id}`, detailForm);
      load();
    } catch (err) { alert((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Failed to save details'); }
    setDetailSaving(false);
  }

  async function createOrg() {
    setError('');
    setSuccessMsg('');
    const orgName = (form.orgName || '').trim();
    const ownerName = (form.ownerName || '').trim();
    const ownerEmail = (form.ownerEmail || '').trim().toLowerCase();
    const ownerPassword = (form.ownerPassword || '').trim();

    if (!orgName || !ownerName || !ownerEmail || !ownerPassword) return setError('All fields required');
    if (!NAME_RE.test(ownerName)) return setError("Owner's name can only contain letters and spaces");
    setLoading(true);
    try {
      const res = await adminApi.post('/admin/organizations', {
        ...form,
        trialDays: parseInt(form.trialDays, 10) || 14,
        orgName,
        ownerName,
        ownerEmail,
        ownerPassword
      });
      const created = res.data;
      setForm(EMPTY);
      setShowForm(false);
      setSuccessMsg(`✅ License issued for "${created.name}"! Login email: ${ownerEmail} | Password: ${ownerPassword}`);
      load();
    } catch (err) {
      setError((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Failed to create license');
    }
    setLoading(false);
  }

  async function setStatus(org, status) {
    await adminApi.put(`/admin/organizations/${org.id}`, { status });
    load();
  }

  function extend(org) {
    setExtendTarget(org);
    setExtendDays('365');
  }

  async function submitExtend() {
    if (!extendTarget) return;
    const days = parseInt(extendDays, 10);
    if (!days || days <= 0) return alert('Please enter a valid number of days');
    const base = extendTarget.expiresAt && new Date(extendTarget.expiresAt) > new Date()
      ? new Date(extendTarget.expiresAt)
      : new Date();
    base.setDate(base.getDate() + days);
    await adminApi.put(`/admin/organizations/${extendTarget.id}`, { status: 'active', expiresAt: base.toISOString() });
    setExtendTarget(null);
    load();
  }

  async function rotateKey(org) {
    if (!confirm(`Rotate license key for "${org.name}"? Their old key will stop working.`)) return;
    await adminApi.post(`/admin/organizations/${org.id}/rotate-key`);
    load();
  }

  async function cancelOrg(org) {
    if (!confirm(`Cancel "${org.name}"'s license? Their team will lose access, but their data will be kept. You can reactivate later.`)) return;
    await adminApi.put(`/admin/organizations/${org.id}`, { status: 'cancelled' });
    load();
  }

  async function removeLicense(org) {
    if (!confirm(`Permanently remove the license for "${org.name}"? This deletes ALL associated tenant data (customers, jobs, users, invoices) and cannot be undone.`)) return;
    try {
      await adminApi.delete(`/admin/organizations/${org.id}`);
      if (expanded === org.id) setExpanded(null);
      await load();
      setSuccessMsg(`🗑️ License and user records for "${org.name}" were successfully removed.`);
    } catch (err) { alert((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Failed to remove license'); }
  }

  function logout() {
    adminApi.post('/admin/logout').catch(() => {}).finally(() => {
      sessionStorage.removeItem('adminHasSession');
      sessionStorage.removeItem('adminUser');
      sessionStorage.removeItem('hasSession');
      sessionStorage.removeItem('user');
      localStorage.removeItem('adminHasSession');
      localStorage.removeItem('adminUser');
      localStorage.removeItem('hasSession');
      localStorage.removeItem('user');
      navigate('/login');
    });
  }

  return (
    <div style={{ height:'100%', minHeight:'100%', background:'#f8fafc', width: '100%', maxWidth: '100%', overflowX: 'hidden', overflowY: 'auto', boxSizing: 'border-box' }}>
      <div style={{ background:'#0f172a', padding:'18px 24px', display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ color:'white', fontWeight:800, fontSize:18, display:'flex', alignItems:'center', gap:10 }}>
          <span>🔐</span> SolarPro Admin
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:16 }}>
          <span style={{ color:'#94a3b8', fontSize:14 }}>{admin.name || 'Platform Admin'}</span>
          <button onClick={logout} style={{ padding:'8px 16px', background:'transparent', border:'1px solid #334155', borderRadius:8, color:'#94a3b8', cursor:'pointer', fontSize:13 }}>Sign out</button>
        </div>
      </div>

      <div style={{ padding:'24px 20px', maxWidth:1400, margin:'0 auto', boxSizing: 'border-box' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:24, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <h2 style={{ fontSize:24, fontWeight:800, color:'#0f172a', margin:0, letterSpacing:'-0.02em' }}>Tenant Organizations & Licenses</h2>
            <p style={{ fontSize:14, color:'#64748b', margin:'4px 0 0' }}>Manage client licenses, trial extensions, and isolated tenant environments.</p>
          </div>
          <button onClick={()=>{ setShowForm(true); setError(''); }}
            style={{ padding:'10px 20px', background:'#2563eb', color:'white', border:'none', borderRadius:8, cursor:'pointer', fontWeight:600, fontSize:14, whiteSpace: 'nowrap' }}>
            + Issue New License
          </button>
        </div>

        {showForm && (
          <div style={{ background:'white', border:'1px solid #e2e8f0', borderRadius:14, padding:28, marginBottom:28, boxShadow:'0 4px 6px -1px rgba(0,0,0,0.05)' }}>
            <h3 style={{ fontSize:18, fontWeight:700, marginBottom:16, color:'#0f172a' }}>Issue New Client License</h3>
            {error && <div style={{ background:'#fef2f2', border:'1px solid #fecaca', borderRadius:8, padding:'10px 14px', marginBottom:16, color:'#dc2626', fontSize:13 }}>{error}</div>}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(220px, 1fr))', gap:16 }}>
              <div><label style={{ fontSize:13, fontWeight:600, color:'#334155', display:'block', marginBottom:6 }}>Business name</label><input type="text" style={inp} value={form.orgName} onChange={e=>setForm({...form,orgName:e.target.value})} /></div>
              <div><label style={{ fontSize:13, fontWeight:600, color:'#334155', display:'block', marginBottom:6 }}>Owner's full name</label><input type="text" style={inp} value={form.ownerName} onChange={e=>setForm({...form,ownerName:e.target.value.replace(/[^a-zA-Z\s'.-]/g,'')})} /></div>
              <div><label style={{ fontSize:13, fontWeight:600, color:'#334155', display:'block', marginBottom:6 }}>Owner's login email</label><input type="email" style={inp} value={form.ownerEmail} onChange={e=>setForm({...form,ownerEmail:e.target.value})} /></div>
              <div><label style={{ fontSize:13, fontWeight:600, color:'#334155', display:'block', marginBottom:6 }}>Owner's initial password</label><input type="text" style={inp} value={form.ownerPassword} onChange={e=>setForm({...form,ownerPassword:e.target.value})} /></div>
              <div>
                <label style={{ fontSize:13, fontWeight:600, color:'#334155', display:'block', marginBottom:6 }}>Starting plan</label>
                <select style={inp} value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>
                  <option value="trial">Trial</option>
                  <option value="active">Active (paid)</option>
                </select>
              </div>
              {form.status === 'trial' && (
                <div><label style={{ fontSize:13, fontWeight:600, color:'#334155', display:'block', marginBottom:6 }}>Trial length (days)</label><input type="number" min="1" style={inp} value={form.trialDays} onChange={e=>setForm({...form,trialDays:e.target.value})} /></div>
              )}
            </div>
            <div style={{ display:'flex', gap:12, marginTop:20 }}>
              <button onClick={createOrg} disabled={loading} style={{ padding:'10px 24px', background:'#2563eb', color:'white', border:'none', borderRadius:8, cursor:'pointer', fontWeight:600, fontSize:14 }}>{loading?'Creating...':'Create License'}</button>
              <button onClick={()=>setShowForm(false)} style={{ padding:'10px 18px', border:'1px solid #cbd5e1', borderRadius:8, cursor:'pointer', background:'white', fontSize:14, fontWeight:500 }}>Cancel</button>
            </div>
          </div>
        )}

        {successMsg && (
          <div style={{ background:'#f0fdf4', border:'1px solid #bbf7d0', borderRadius:10, padding:'14px 18px', marginBottom:20, color:'#166534', fontSize:14, fontWeight:500, display:'flex', alignItems:'center', justifyContent:'space-between' }}>
            <span>{successMsg}</span>
            <button onClick={()=>setSuccessMsg('')} style={{ background:'none', border:'none', color:'#166534', cursor:'pointer', fontWeight:700, fontSize:15 }}>✕</button>
          </div>
        )}

        <div className="table-card">
          <div className="table-responsive">
            <table style={{ width:'100%', minWidth: 840, borderCollapse:'collapse', fontSize:14 }}>
            <thead>
              <tr style={{ background:'#f8fafc', textAlign:'left' }}>
                <th style={{ padding:'14px 18px', color:'#64748b', fontSize:12, textTransform:'uppercase', fontWeight:600 }}>Business</th>
                <th style={{ padding:'14px 18px', color:'#64748b', fontSize:12, textTransform:'uppercase', fontWeight:600 }}>Status</th>
                <th style={{ padding:'14px 18px', color:'#64748b', fontSize:12, textTransform:'uppercase', fontWeight:600 }}>Expires / Trial ends</th>
                <th style={{ padding:'14px 18px', color:'#64748b', fontSize:12, textTransform:'uppercase', fontWeight:600 }}>Records (users/cust/jobs/inv)</th>
                <th style={{ padding:'14px 18px', color:'#64748b', fontSize:12, textTransform:'uppercase', fontWeight:600 }}>License Key</th>
                <th style={{ padding:'14px 18px', color:'#64748b', fontSize:12, textTransform:'uppercase', fontWeight:600 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {orgs.map(o => (
                <Fragment key={o.id}>
                <tr style={{ borderTop:'1px solid #f1f5f9' }}>
                  <td style={{ padding:'12px 16px', fontWeight:600, cursor:'pointer' }} onClick={()=>toggleExpand(o)}>
                    <span style={{ color:'#94a3b8', display:'inline-block', width:14, transform: expanded===o.id ? 'rotate(90deg)' : 'none', transition:'transform .15s' }}>▸</span> {o.name}
                  </td>
                  <td style={{ padding:'12px 16px' }}>{statusBadge(o.status)}</td>
                  <td style={{ padding:'12px 16px', color:'#64748b' }}>{(o.expiresAt || o.trialEndsAt) ? new Date(o.expiresAt || o.trialEndsAt).toLocaleDateString() : '—'}</td>
                  <td style={{ padding:'12px 16px', color:'#64748b' }}>{(o._count?.users ?? o.users?.length ?? 0)}/{(o._count?.customers ?? 0)}/{(o._count?.jobs ?? 0)}/{(o._count?.invoices ?? 0)}</td>
                  <td style={{ padding:'12px 16px', fontFamily:'monospace', fontSize:11, color:'#475569' }}>{o.licenseKey || ('SP-LIC-' + (o.id || 'DEMO'))}</td>
                  <td style={{ padding:'12px 16px' }}>
                    <div style={{ display:'flex', gap:6, flexWrap:'wrap', alignItems:'center' }}>
                      {o.status !== 'active' && <button onClick={()=>setStatus(o,'active')} style={{ fontSize:11, padding:'4px 8px', border:'1px solid #bbf7d0', background:'#f0fdf4', color:'#166534', borderRadius:6, cursor:'pointer' }}>Activate</button>}
                      {o.status !== 'suspended' && <button onClick={()=>setStatus(o,'suspended')} style={{ fontSize:11, padding:'4px 8px', border:'1px solid #fecaca', background:'#fef2f2', color:'#991b1b', borderRadius:6, cursor:'pointer' }}>Suspend</button>}
                      {o.status !== 'cancelled' && <button onClick={()=>cancelOrg(o)} style={{ fontSize:11, padding:'4px 8px', border:'1px solid #e2e8f0', background:'#f8fafc', color:'#475569', borderRadius:6, cursor:'pointer' }}>Cancel</button>}
                      <button onClick={()=>extend(o)} style={{ fontSize:11, padding:'4px 8px', border:'1px solid #bfdbfe', background:'#eff6ff', color:'#1d4ed8', borderRadius:6, cursor:'pointer' }}>Extend</button>
                      <button onClick={()=>rotateKey(o)} style={{ fontSize:11, padding:'4px 8px', border:'1px solid #e2e8f0', background:'white', color:'#374151', borderRadius:6, cursor:'pointer' }}>Rotate key</button>
                      <button onClick={()=>toggleExpand(o)} style={{ fontSize:11, padding:'4px 8px', border:'1px solid #e2e8f0', background:'white', color:'#374151', borderRadius:6, cursor:'pointer' }}>Details</button>
                      <button onClick={()=>removeLicense(o)} style={{ fontSize:11, padding:'4px 8px', border:'1px solid #fca5a5', background:'#fef2f2', color:'#b91c1c', borderRadius:6, cursor:'pointer', fontWeight:600 }}>Remove license</button>
                    </div>
                  </td>
                </tr>
                {expanded === o.id && (
                  <tr style={{ borderTop:'1px solid #f1f5f9' }}>
                    <td colSpan={6} style={{ padding:'18px 22px', background:'#f8fafc' }}>
                      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(240px, 1fr))', gap:22 }}>
                        <div>
                          <h4 style={{ fontSize:12, fontWeight:700, color:'#374151', marginBottom:10, textTransform:'uppercase', letterSpacing:0.4 }}>Account info</h4>
                          <div style={{ fontSize:13, color:'#334155', lineHeight:2 }}>
                            <div><strong>Owner:</strong> {o.users?.[0]?.name || (o.notes?.startsWith('Owner: ') ? o.notes.replace('Owner: ', '') : 'Admin')}</div>
                            <div><strong>Owner email:</strong> {o.users?.[0]?.email || o.email || '—'}</div>
                            {(o.ownerPassword || o.users?.[0]?.password) && (
                              <div><strong>Initial password:</strong> <span style={{ fontFamily:'monospace', background:'#e2e8f0', padding:'2px 6px', borderRadius:4, fontSize:12 }}>{o.ownerPassword || o.users?.[0]?.password}</span></div>
                            )}
                            <div><strong>License created:</strong> {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : 'Active'}</div>
                            <div><strong>Slug:</strong> {o.slug || (o.name?.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'tenant')}</div>
                            <div><strong>Current status:</strong> {statusBadge(o.status)}</div>
                          </div>
                        </div>
                        <div>
                          <h4 style={{ fontSize:12, fontWeight:700, color:'#374151', marginBottom:10, textTransform:'uppercase', letterSpacing:0.4 }}>Business / billing details</h4>
                          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                            <div><label style={{ fontSize:11, color:'#64748b' }}>Business phone</label>
                              <input style={inp} value={detailForm.phone} inputMode="numeric"
                                onChange={e=>setDetailForm({...detailForm, phone:e.target.value.replace(/\D/g,'').slice(0,10)})} /></div>
                            <div><label style={{ fontSize:11, color:'#64748b' }}>Business email</label>
                              <input style={inp} value={detailForm.email}
                                onChange={e=>setDetailForm({...detailForm, email:e.target.value})} /></div>
                            <div><label style={{ fontSize:11, color:'#64748b' }}>GST number</label>
                              <input style={inp} value={detailForm.gstNumber}
                                onChange={e=>setDetailForm({...detailForm, gstNumber:e.target.value})} /></div>
                            <div><label style={{ fontSize:11, color:'#64748b' }}>Billing address</label>
                              <input style={inp} value={detailForm.billingAddress}
                                onChange={e=>setDetailForm({...detailForm, billingAddress:e.target.value})} /></div>
                            <div style={{ gridColumn:'1/-1' }}><label style={{ fontSize:11, color:'#64748b' }}>Support notes (internal, not visible to licensee)</label>
                              <textarea style={{ ...inp, height:60, resize:'vertical' }} value={detailForm.notes}
                                onChange={e=>setDetailForm({...detailForm, notes:e.target.value})} /></div>
                          </div>
                          <button onClick={()=>saveDetails(o)} disabled={detailSaving}
                            style={{ marginTop:10, padding:'7px 16px', background:'#2563eb', color:'white', border:'none', borderRadius:7, cursor:'pointer', fontWeight:500, fontSize:12 }}>
                            {detailSaving ? 'Saving...' : 'Save details'}
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      </div>

      {extendTarget && (
        <div style={{ position:'fixed', inset:0, background:'rgba(15,23,42,0.55)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1050, padding:16 }}>
          <div style={{ background:'white', borderRadius:12, padding:24, maxWidth:380, width:'100%', boxShadow:'0 20px 25px -5px rgba(0,0,0,0.15)' }}>
            <h3 style={{ fontSize:17, fontWeight:700, color:'#0f172a', margin:'0 0 8px' }}>Extend License</h3>
            <p style={{ fontSize:13, color:'#64748b', margin:'0 0 14px' }}>
              Extend <strong>{extendTarget.name}</strong> by how many days?
            </p>
            <input
              type="number"
              min="1"
              value={extendDays}
              onChange={e => setExtendDays(e.target.value)}
              style={{ ...inp, marginBottom:16 }}
              autoFocus
            />
            <div style={{ display:'flex', gap:10, justifyContent:'flex-end' }}>
              <button onClick={() => setExtendTarget(null)} style={{ padding:'8px 16px', border:'1px solid #cbd5e1', borderRadius:8, background:'white', cursor:'pointer', fontSize:13 }}>Cancel</button>
              <button onClick={submitExtend} style={{ padding:'8px 16px', border:'none', borderRadius:8, background:'#2563eb', color:'white', cursor:'pointer', fontSize:13, fontWeight:600 }}>Extend</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
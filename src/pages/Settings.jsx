import { useEffect, useState } from 'react';
import api from '../api';

const inp = { width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit' };
const label = t => <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>{t}</label>;

export default function Settings() {
  const currentUser = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
  const canEdit = ['owner', 'admin'].includes(currentUser.role);

  const DEFAULT_SETTINGS = {
    name: '',
    gstNumber: '',
    billingAddress: '',
    state: '',
    phone: '',
    email: '',
    bankName: '',
    bankAccountNo: '',
    bankIfsc: '',
    accountHolderName: '',
    logoUrl: '',
    signatureUrl: ''
  };

  const [form, setForm] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [logoError, setLogoError] = useState('');
  const [sigError, setSigError] = useState('');

  const currentSavedLogo = JSON.parse(localStorage.getItem('organization') || '{}').logoUrl || '';

  const MAX_FILE_MB = 1;

  function onLogoPick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError('');
    if (!/^image\/(png|jpe?g|webp|svg\+xml)$/.test(file.type)) {
      return setLogoError('Please choose a PNG, JPG, WEBP or SVG image');
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      return setLogoError(`Image is too large — please use one under ${MAX_FILE_MB}MB`);
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      setForm(f => ({ ...f, logoUrl: ev.target.result }));
    };
    reader.readAsDataURL(file);
  }

  function removeLogo() {
    setLogoError('');
    setForm(f => ({ ...f, logoUrl: '' }));
  }

  function onSignaturePick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSigError('');
    if (!/^image\/(png|jpe?g|webp|svg\+xml)$/.test(file.type)) {
      return setSigError('Please choose a PNG, JPG, WEBP or SVG image');
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      return setSigError(`Signature image is too large — please use one under ${MAX_FILE_MB}MB`);
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      setForm(f => ({ ...f, signatureUrl: ev.target.result }));
    };
    reader.readAsDataURL(file);
  }

  function removeSignature() {
    setSigError('');
    setForm(f => ({ ...f, signatureUrl: '' }));
  }

  useEffect(() => {
    api.get('/settings').then(r => {
      if (r?.data) {
        const isSampleBank = (r.data.bankName === 'BANK OF BARODA, ADIPUR' || r.data.bankAccountNo === '71590200001409');
        const isSampleAddress = (r.data.billingAddress === 'Office No.4, TRX - 70, Nr Bank Of Baroda, Post Office Road Adipur-Kutch.');
        const isSampleGst = (r.data.gstNumber === '24AFIPJ1607A1Z6');
        const isSamplePhone = (r.data.phone === '8200387424');
        const isSampleEmail = (r.data.email === 'shivamenterprise.solar@gmail.com');
        setForm(prev => ({
          ...prev,
          ...r.data,
          name: r.data.name || '',
          state: r.data.state || '',
          gstNumber: isSampleGst ? '' : (r.data.gstNumber || ''),
          billingAddress: isSampleAddress ? '' : (r.data.billingAddress || ''),
          phone: isSamplePhone ? '' : (r.data.phone || ''),
          email: isSampleEmail ? '' : (r.data.email || ''),
          bankName: isSampleBank ? '' : (r.data.bankName || ''),
          bankAccountNo: isSampleBank ? '' : (r.data.bankAccountNo || ''),
          bankIfsc: isSampleBank ? '' : (r.data.bankIfsc || ''),
          accountHolderName: isSampleBank ? '' : (r.data.accountHolderName || '')
        }));
      }
    }).finally(() => setLoading(false));
  }, []);

  async function save() {
    setError(''); setSuccess('');
    if (!form.name.trim()) return setError('Company name is required');
    setSaving(true);
    try {
      const r = await api.put('/settings', form);
      const updatedData = r?.data || form;
      setForm(updatedData);

      // The logo and company details change in top tab ONLY after saving
      const org = JSON.parse(localStorage.getItem('organization') || '{}');
      const savedOrg = {
        ...org,
        ...updatedData,
        name: form.name,
        logoUrl: form.logoUrl || ''
      };
      localStorage.setItem('organization', JSON.stringify(savedOrg));
      window.dispatchEvent(new Event('organizationUpdated'));
      setSuccess('✅ Company details saved. Top bar logo and details updated successfully!');
    } catch (err) {
      setError(err.isNetworkError ? 'Could not reach the server. Check your connection and try again.' : (err.response?.data?.error?.message || 'Failed to save'));
    }
    setSaving(false);
  }

  if (loading) {
    return <div style={{ textAlign: 'center', padding: 80, color: '#94a3b8', fontSize: 16 }}>Loading settings...</div>;
  }

  const isLogoChanged = form.logoUrl !== currentSavedLogo;

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', margin: 0 }}>Company Settings</h2>
        <p style={{ fontSize: 14, color: '#64748b', marginTop: 4 }}>Manage your business information and invoice billing profile.</p>
      </div>

      <div style={{ maxWidth: 760 }}>
        {/* Company & Billing Details */}
        <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 14, padding: 28, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <h3 style={{ fontSize: 17, fontWeight: 700, color: '#0f172a', marginBottom: 18 }}>
            🏢 Business Information
          </h3>
          {!canEdit && (
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '10px 14px', marginBottom: 16, color: '#92400e', fontSize: 13 }}>
              Only an owner or admin can edit these details.
            </div>
          )}
          {error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px', marginBottom: 14, color: '#dc2626', fontSize: 13 }}>{error}</div>}
          {success && <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '10px 14px', marginBottom: 14, color: '#166534', fontSize: 13 }}>{success}</div>}
          {logoError && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px', marginBottom: 14, color: '#dc2626', fontSize: 13 }}>{logoError}</div>}

          <div style={{ marginBottom: 18 }}>
            {label('Company / Business name')}
            <input disabled={!canEdit} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} style={inp} />
          </div>

          <div style={{ marginBottom: 18 }}>
            {label('Company logo')}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              {form.logoUrl ? (
                <div style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 8,
                  padding: '6px 12px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                }}>
                  <img
                    src={form.logoUrl}
                    alt="Logo"
                    style={{
                      height: 48,
                      width: 'auto',
                      maxWidth: 220,
                      objectFit: 'contain',
                      display: 'block'
                    }}
                  />
                </div>
              ) : (
                <div style={{ width: 48, height: 48, border: '1px dashed #cbd5e1', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, background: '#ffffff' }}>
                  ☀️
                </div>
              )}
              {canEdit && (
                <div>
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={onLogoPick} style={{ fontSize: 13 }} />
                  {form.logoUrl && (
                    <button type="button" onClick={removeLogo} style={{ display: 'block', marginTop: 4, background: 'none', border: 'none', color: '#dc2626', fontSize: 12, cursor: 'pointer', padding: 0 }}>
                      Remove logo
                    </button>
                  )}
                  {isLogoChanged && (
                    <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 500, marginTop: 4 }}>
                      ℹ️ Preview ready — click "Save details" below to apply logo.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div style={{ marginBottom: 18 }}>
            {label('GST number (GSTIN)')}
            <input disabled={!canEdit} value={form.gstNumber || ''} onChange={e => setForm({ ...form, gstNumber: e.target.value })} style={inp} />
          </div>

          <div style={{ marginBottom: 18 }}>
            {label('Billing address')}
            <textarea disabled={!canEdit} value={form.billingAddress || ''} onChange={e => setForm({ ...form, billingAddress: e.target.value })} style={{ ...inp, height: 75, resize: 'vertical' }} />
          </div>

          <div style={{ marginBottom: 18 }}>
            {label('State (with GST code)')}
            <input disabled={!canEdit} value={form.state || ''} onChange={e => setForm({ ...form, state: e.target.value })} style={inp} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginBottom: 22 }}>
            <div>
              {label('Phone')}
              <input disabled={!canEdit} value={form.phone || ''} onChange={e => setForm({ ...form, phone: e.target.value })} style={inp} />
            </div>
            <div>
              {label('Email')}
              <input disabled={!canEdit} value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })} style={inp} />
            </div>
          </div>

          {/* Bank & Payment Details */}
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 20, marginTop: 10, marginBottom: 22 }}>
            <h4 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', marginBottom: 14 }}>
              💳 Bank & Payment Details (Pay To)
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginBottom: 14 }}>
              <div>
                {label('Bank name')}
                <input disabled={!canEdit} value={form.bankName || ''} onChange={e => setForm({ ...form, bankName: e.target.value })} style={inp} />
              </div>
              <div>
                {label('Bank account number')}
                <input disabled={!canEdit} value={form.bankAccountNo || ''} onChange={e => setForm({ ...form, bankAccountNo: e.target.value })} style={inp} />
              </div>
              <div>
                {label('Bank IFSC code')}
                <input disabled={!canEdit} value={form.bankIfsc || ''} onChange={e => setForm({ ...form, bankIfsc: e.target.value })} style={inp} />
              </div>
              <div>
                {label("Account holder's name")}
                <input disabled={!canEdit} value={form.accountHolderName || ''} onChange={e => setForm({ ...form, accountHolderName: e.target.value })} style={inp} />
              </div>
            </div>
          </div>

          {/* Authorized Signature */}
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 20, marginTop: 10, marginBottom: 24 }}>
            <h4 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', marginBottom: 14 }}>
              ✍️ Authorized Signatory
            </h4>
            {sigError && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px', marginBottom: 14, color: '#dc2626', fontSize: 13 }}>{sigError}</div>}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              {form.signatureUrl ? (
                <div style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 8,
                  padding: '6px 12px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                }}>
                  <img
                    src={form.signatureUrl}
                    alt="Signature"
                    style={{
                      height: 40,
                      width: 'auto',
                      maxWidth: 160,
                      objectFit: 'contain',
                      display: 'block'
                    }}
                  />
                </div>
              ) : (
                <div style={{ padding: '8px 14px', border: '1px dashed #cbd5e1', borderRadius: 8, fontSize: 13, color: '#64748b', background: '#f8fafc' }}>
                  Default handwritten signature
                </div>
              )}
              {canEdit && (
                <div>
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={onSignaturePick} style={{ fontSize: 13 }} />
                  {form.signatureUrl && (
                    <button type="button" onClick={removeSignature} style={{ display: 'block', marginTop: 4, background: 'none', border: 'none', color: '#dc2626', fontSize: 12, cursor: 'pointer', padding: 0 }}>
                      Remove custom signature
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {canEdit && (
            <button onClick={save} disabled={saving} style={{ padding: '11px 26px', background: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14, boxShadow: '0 2px 4px rgba(37,99,235,0.2)' }}>
              {saving ? 'Saving...' : 'Save details'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

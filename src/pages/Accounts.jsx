import { useEffect, useState } from 'react';
import api from '../api';
import {
  DEFAULT_ORG,
  PAYMENT_MODES,
  fmtMoney,
  fmtTaxMoney,
  fmtBillDate,
  numberToIndianWords
} from '../utils/billFormatters';

export { DEFAULT_ORG, fmtMoney, fmtTaxMoney, fmtBillDate, numberToIndianWords, PAYMENT_MODES };

const inp = { width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit' };

function openDatePicker(e) {
  try { e.target.showPicker?.(); } catch { e.target.focus(); }
}

export function CompanyLogo({ logoUrl, companyName = '', size = 88 }) {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={companyName || 'Company Logo'}
        style={{
          maxHeight: size,
          maxWidth: 240,
          width: 'auto',
          height: 'auto',
          objectFit: 'contain',
          display: 'block'
        }}
      />
    );
  }

  if (!companyName) return null;

  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 14,
      padding: '8px 16px',
      border: '2px solid #e2e8f0',
      borderRadius: 12,
      background: '#ffffff',
      boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
    }}>
      <div style={{
        width: 52,
        height: 52,
        borderRadius: 12,
        background: 'linear-gradient(135deg, #0284c7, #00adef)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 30,
        color: '#ffffff',
        flexShrink: 0
      }}>
        ☀️
      </div>
      <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
        <div style={{ fontSize: 17, fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em' }}>
          {companyName}
        </div>
      </div>
    </div>
  );
}

export function InvoicePrintModal({ inv, customers = [], onClose }) {
  const storedOrg = JSON.parse(localStorage.getItem('organization') || '{}');
  const [logoUrl, setLogoUrl] = useState(() => storedOrg.logoUrl || inv.logoUrl || '');

  function onLogoPick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|svg\+xml)$/.test(file.type)) {
      return alert('Please choose a PNG, JPG, WEBP or SVG image');
    }
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target.result;
      setLogoUrl(dataUrl);
      const cur = JSON.parse(localStorage.getItem('organization') || '{}');
      const updated = { ...cur, logoUrl: dataUrl };
      localStorage.setItem('organization', JSON.stringify(updated));
      window.dispatchEvent(new Event('organizationUpdated'));
      try {
        await api.put('/settings', updated);
      } catch (err) {
        console.warn('Could not sync logo:', err);
      }
    };
    reader.readAsDataURL(file);
  }

  const org = {
    name: storedOrg.name || DEFAULT_ORG.name || '',
    billingAddress: storedOrg.billingAddress || DEFAULT_ORG.billingAddress || '',
    phone: storedOrg.phone || DEFAULT_ORG.phone || '',
    email: storedOrg.email || DEFAULT_ORG.email || '',
    gstNumber: storedOrg.gstNumber || DEFAULT_ORG.gstNumber || '',
    state: storedOrg.state || DEFAULT_ORG.state || '',
    bankName: inv.bankName || storedOrg.bankName || '',
    bankAccountNo: inv.bankAccountNo || storedOrg.bankAccountNo || '',
    bankIfsc: inv.bankIfsc || storedOrg.bankIfsc || '',
    accountHolderName: inv.accountHolderName || storedOrg.accountHolderName || '',
    logoUrl: logoUrl || storedOrg.logoUrl || '',
    signatureUrl: storedOrg.signatureUrl || ''
  };

  const rawCust = inv.customer || customers.find(c => String(c.id) === String(inv.customerId)) || {};
  const cust = {
    name: rawCust.name || '',
    address: rawCust.address || '',
    phone: rawCust.phone || '',
    state: rawCust.state || inv.placeOfSupply || ''
  };

  const invoiceNo = inv.invoiceNo || '—';
  const invoiceDate = inv.date || '';
  const placeOfSupply = inv.placeOfSupply || cust.state || '';

  const items = Array.isArray(inv.items) && inv.items.length > 0 ? inv.items : [];

  const totalQty = items.reduce((s, it) => s + (parseFloat(it.qty) || 0), 0);
  const subtotal = items.reduce((s, it) => s + ((parseFloat(it.qty) || 0) * (parseFloat(it.price) || 0)), 0);
  
  const discRate = parseFloat(inv.discountRate !== undefined ? inv.discountRate : inv.discount) || 0;
  const discAmt = discRate > 0 ? (subtotal * discRate / 100) : (parseFloat(inv.discount) || 0);
  const taxable = Math.max(0, subtotal - discAmt);

  const defaultRate = items.length > 0 && items[0].gstRate !== undefined && items[0].gstRate !== null && items[0].gstRate !== ''
    ? parseFloat(items[0].gstRate)
    : ((inv.gstRate !== undefined && inv.gstRate !== null && inv.gstRate !== '') ? parseFloat(inv.gstRate) : 0);

  const totalGst = items.reduce((s, it) => {
    const itemTax = (parseFloat(it.qty) || 0) * (parseFloat(it.price) || 0);
    const r = (it.gstRate !== undefined && it.gstRate !== null && it.gstRate !== '') ? parseFloat(it.gstRate) : defaultRate;
    return s + (itemTax * (r / 100));
  }, 0);

  const effectiveGst = discRate > 0 ? (totalGst * (1 - discRate / 100)) : totalGst;
  const grandTotal = inv.total !== undefined ? Number(inv.total) : Math.round((taxable + effectiveGst) * 100) / 100;

  // Inter-state check (SGST + CGST vs IGST)
  const orgStatePrefix = org.state ? org.state.split('-')[0].trim().toLowerCase() : '';
  const supplyStatePrefix = placeOfSupply ? placeOfSupply.split('-')[0].trim().toLowerCase() : '';
  const isInterState = Boolean(orgStatePrefix && supplyStatePrefix && orgStatePrefix !== supplyStatePrefix);
  
  // Rate for display (e.g. 5% -> 2.5% SGST + 2.5% CGST)
  const halfRate = defaultRate / 2;
  const halfGstAmt = effectiveGst / 2;

  function print() {
    const html = document.getElementById('inv-printable').innerHTML;
    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head><title>Tax Invoice - ${invoiceNo}</title>
    <style>
      @page {
        size: A4 portrait;
        margin: 12mm 15mm;
      }
      * {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      body {
        font-family: Arial, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #0f172a;
        background: #ffffff;
        margin: 0;
        padding: 0;
      }
      .bill-container {
        width: 100%;
        max-width: 800px;
        margin: 0 auto;
        background: #ffffff;
      }
      .cyan-divider {
        height: 2.5px;
        background-color: #00adef !important;
        margin: 10px 0 8px 0;
        width: 100%;
      }
      .cyan-bg {
        background-color: #00adef !important;
        color: #ffffff !important;
      }
      .cyan-text {
        color: #00adef !important;
      }
      table.bill-table {
        width: 100%;
        border-collapse: collapse;
      }
      table.bill-table th {
        background-color: #00adef !important;
        color: #ffffff !important;
        padding: 7px 6px;
        font-size: 11.5px;
        font-weight: 700;
      }
      table.bill-table td {
        padding: 8px 6px;
        font-size: 11.5px;
        vertical-align: middle;
      }
      .total-border td {
        border-top: 1.5px solid #0f172a !important;
        border-bottom: 1.5px solid #0f172a !important;
        font-weight: 800;
        padding: 7px 6px;
      }
    </style></head><body><div class="bill-container">${html}</div></body></html>`);
    w.document.close();
    setTimeout(() => {
      w.focus();
      w.print();
    }, 250);
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: '#ffffff', borderRadius: 14, width: 840, maxHeight: '95vh', overflow: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column' }}>
        {/* Header Action Bar */}
        <div style={{ padding: '16px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', borderRadius: '14px 14px 0 0' }}>
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: '#0f172a' }}>
              Tax Invoice Preview{invoiceNo ? ` — ${invoiceNo}` : ''}
            </h3>
            <span style={{ fontSize: 12, color: '#64748b' }}>Pixel-perfect format matching the official tax bill</span>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <label style={{
              padding: '8px 14px',
              border: '1px solid #cbd5e1',
              borderRadius: 8,
              cursor: 'pointer',
              background: 'white',
              fontSize: 13,
              fontWeight: 600,
              color: '#334155',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              transition: 'background 0.15s'
            }}>
              📷 {logoUrl ? 'Change Company Logo' : 'Upload Company Logo'}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={onLogoPick} style={{ display: 'none' }} />
            </label>
            <button onClick={print} style={{ padding: '8px 18px', background: '#00adef', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, boxShadow: '0 2px 4px rgba(0,173,239,0.25)' }}>
              🖨 Print / Save PDF
            </button>
            <button onClick={onClose} style={{ padding: '8px 16px', border: '1px solid #cbd5e1', borderRadius: 8, cursor: 'pointer', background: 'white', fontSize: 14, fontWeight: 600, color: '#475569' }}>
              Close
            </button>
          </div>
        </div>

        {/* Realistic A4 Document Page */}
        <div style={{ padding: '36px 42px', background: '#ffffff', color: '#0f172a', fontFamily: 'Arial, sans-serif' }}>
          <div id="inv-printable">
            {/* 1. Header: Company Info on Left, Logo on Right */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
              <div style={{ maxWidth: '65%' }}>
                {/* 1. Company Name */}
                {org.name && (
                  <div style={{ fontSize: 19, fontWeight: 800, color: '#0f172a', letterSpacing: '0.02em', textTransform: 'uppercase', marginBottom: 4 }}>
                    {org.name}
                  </div>
                )}

                {/* 2. Company Address */}
                {org.billingAddress && (
                  <div style={{ fontSize: 11.5, color: '#334155', lineHeight: 1.45, marginBottom: 2 }}>
                    {org.billingAddress}
                  </div>
                )}

                {/* 3. Phone Number */}
                {org.phone && (
                  <div style={{ fontSize: 11.5, color: '#334155', lineHeight: 1.45, marginBottom: 1 }}>
                    Phone no. : {org.phone}
                  </div>
                )}

                {/* 4. Email */}
                {org.email && (
                  <div style={{ fontSize: 11.5, color: '#334155', lineHeight: 1.45, marginBottom: 1 }}>
                    Email : {org.email}
                  </div>
                )}

                {/* 5. GSTIN */}
                {org.gstNumber && (
                  <div style={{ fontSize: 11.5, color: '#334155', lineHeight: 1.45, marginBottom: 1 }}>
                    GSTIN : {org.gstNumber}
                  </div>
                )}

                {/* 6. State */}
                {org.state && (
                  <div style={{ fontSize: 11.5, color: '#334155', lineHeight: 1.45 }}>
                    State: {org.state}
                  </div>
                )}
              </div>

              <div style={{ minWidth: 220, display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                <CompanyLogo logoUrl={logoUrl || org.logoUrl} companyName={org.name} size={88} />
              </div>
            </div>

            {/* 2. Vibrant Cyan Separator */}
            <div style={{ height: '2.5px', backgroundColor: '#00adef', margin: '10px 0 8px 0', width: '100%' }} />

            {/* 3. Centered Title */}
            <div style={{ textAlign: 'center', color: '#00adef', fontSize: 21, fontWeight: 800, letterSpacing: '0.02em', margin: '8px 0 16px 0' }}>
              Tax Invoice
            </div>

            {/* 4. Bill To & Invoice Details (2 Columns) */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18, fontSize: 12, lineHeight: 1.45 }}>
              {/* Left Column: Bill To */}
              <div style={{ maxWidth: '52%' }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a', marginBottom: 3 }}>
                  Bill To
                </div>
                {cust.name && (
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a', textTransform: 'uppercase', marginBottom: 3 }}>
                    {cust.name}
                  </div>
                )}
                {cust.address && (
                  <div style={{ fontSize: 11.5, color: '#334155', textTransform: 'uppercase', marginBottom: 4 }}>
                    {cust.address}
                  </div>
                )}
                {cust.phone && (
                  <div style={{ fontSize: 11.5, color: '#334155' }}>
                    Contact No. : {cust.phone}
                  </div>
                )}
                {cust.state && (
                  <div style={{ fontSize: 11.5, color: '#334155' }}>
                    State: {cust.state}
                  </div>
                )}
              </div>

              {/* Right Column: Invoice Details */}
              <div style={{ textAlign: 'right', minWidth: '38%' }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a', marginBottom: 4 }}>
                  Invoice Details
                </div>
                <div style={{ fontSize: 12, color: '#1e293b', marginBottom: 2 }}>
                  Invoice No. : <strong>{invoiceNo}</strong>
                </div>
                <div style={{ fontSize: 12, color: '#1e293b', marginBottom: 2 }}>
                  Date : {fmtBillDate(invoiceDate)}
                </div>
                {placeOfSupply && (
                  <div style={{ fontSize: 12, color: '#1e293b' }}>
                    Place of supply: {placeOfSupply}
                  </div>
                )}
              </div>
            </div>

            {/* 5. Itemized Table with Cyan Header */}
            <table className="bill-table" style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 0, fontSize: 11.5 }}>
              <thead>
                <tr style={{ backgroundColor: '#00adef', color: '#ffffff' }}>
                  <th style={{ width: '5%', textAlign: 'center', padding: '7px 4px', color: '#ffffff', fontWeight: 700 }}> </th>
                  <th style={{ width: '33%', textAlign: 'left', padding: '7px 8px', color: '#ffffff', fontWeight: 700 }}>Item name</th>
                  <th style={{ width: '12%', textAlign: 'center', padding: '7px 4px', color: '#ffffff', fontWeight: 700 }}>HSN/ SAC</th>
                  <th style={{ width: '9%', textAlign: 'center', padding: '7px 4px', color: '#ffffff', fontWeight: 700 }}>Quantity</th>
                  <th style={{ width: '8%', textAlign: 'center', padding: '7px 4px', color: '#ffffff', fontWeight: 700 }}>Unit</th>
                  <th style={{ width: '14%', textAlign: 'right', padding: '7px 6px', color: '#ffffff', fontWeight: 700 }}>Price/ Unit</th>
                  <th style={{ width: '11%', textAlign: 'right', padding: '7px 6px', color: '#ffffff', fontWeight: 700 }}>GST</th>
                  <th style={{ width: '10%', textAlign: 'right', padding: '7px 8px', color: '#ffffff', fontWeight: 700 }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, idx) => {
                  const itQty = parseFloat(it.qty) || 0;
                  const itPrice = parseFloat(it.price) || 0;
                  const itTaxable = itQty * itPrice;
                  const itRate = (it.gstRate !== undefined && it.gstRate !== null && it.gstRate !== '') ? parseFloat(it.gstRate) : defaultRate;
                  const itGst = itTaxable * (itRate / 100);
                  const itAmount = itTaxable + itGst;

                  return (
                    <tr key={idx} style={{ borderBottom: 'none' }}>
                      <td style={{ textAlign: 'center', padding: '8px 4px', color: '#334155' }}>{idx + 1}</td>
                      <td style={{ textAlign: 'left', padding: '8px 8px', fontWeight: 800, color: '#0f172a', textTransform: 'uppercase' }}>
                        {it.desc || it.name || '—'}
                      </td>
                      <td style={{ textAlign: 'center', padding: '8px 4px', color: '#334155' }}>{it.hsn || '—'}</td>
                      <td style={{ textAlign: 'center', padding: '8px 4px', color: '#0f172a' }}>{itQty}</td>
                      <td style={{ textAlign: 'center', padding: '8px 4px', color: '#334155' }}>{it.unit || ''}</td>
                      <td style={{ textAlign: 'right', padding: '8px 6px', color: '#0f172a' }}>{itPrice > 0 ? fmtTaxMoney(itPrice) : ''}</td>
                      <td style={{ textAlign: 'right', padding: '8px 6px', color: '#0f172a' }}>
                        <div>{itGst > 0 ? fmtTaxMoney(itGst) : ''}</div>
                        {itRate > 0 ? <div style={{ fontSize: 10, color: '#64748b' }}>({itRate}%)</div> : null}
                      </td>
                      <td style={{ textAlign: 'right', padding: '8px 8px', fontWeight: 700, color: '#0f172a' }}>
                        {fmtTaxMoney(itAmount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="total-border" style={{ borderTop: '1.5px solid #0f172a', borderBottom: '1.5px solid #0f172a' }}>
                  <td colSpan={2} style={{ textAlign: 'left', padding: '7px 8px', fontWeight: 800, color: '#0f172a' }}>
                    Total
                  </td>
                  <td style={{ padding: '7px 4px' }} />
                  <td style={{ textAlign: 'center', padding: '7px 4px', fontWeight: 800, color: '#0f172a' }}>
                    {totalQty}
                  </td>
                  <td style={{ padding: '7px 4px' }} />
                  <td style={{ padding: '7px 6px' }} />
                  <td style={{ textAlign: 'right', padding: '7px 6px', fontWeight: 800, color: '#0f172a' }}>
                    {fmtTaxMoney(effectiveGst)}
                  </td>
                  <td style={{ textAlign: 'right', padding: '7px 8px', fontWeight: 800, color: '#0f172a' }}>
                    {fmtTaxMoney(grandTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>

            {/* 6. Summary: Amount In Words on Left & Tax Breakdown on Right */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 14 }}>
              {/* Words */}
              <div style={{ maxWidth: '52%', paddingTop: 4 }}>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0f172a', marginBottom: 4 }}>
                  Invoice Amount In Words
                </div>
                <div style={{ fontSize: 12, color: '#1e293b', lineHeight: 1.45, fontWeight: 500 }}>
                  {numberToIndianWords(grandTotal)}
                </div>
              </div>

              {/* Breakdown */}
              <div style={{ width: 250, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#1e293b', padding: '1px 0' }}>
                  <span>Sub Total</span>
                  <span>{fmtTaxMoney(taxable)}</span>
                </div>
                {discAmt > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#dc2626', padding: '1px 0' }}>
                    <span>Discount ({discRate}%)</span>
                    <span>-{fmtTaxMoney(discAmt)}</span>
                  </div>
                )}
                {isInterState ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#1e293b', padding: '1px 0' }}>
                    <span>IGST@{defaultRate}%</span>
                    <span>{fmtTaxMoney(effectiveGst)}</span>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#1e293b', padding: '1px 0' }}>
                      <span>SGST@{halfRate}%</span>
                      <span>{fmtTaxMoney(halfGstAmt)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#1e293b', padding: '1px 0' }}>
                      <span>CGST@{halfRate}%</span>
                      <span>{fmtTaxMoney(halfGstAmt)}</span>
                    </div>
                  </>
                )}

                {/* Total Cyan Bar */}
                <div style={{
                  backgroundColor: '#00adef',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: 13.5,
                  padding: '6px 10px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderRadius: 2,
                  marginTop: 4
                }}>
                  <span>Total</span>
                  <span>{fmtTaxMoney(grandTotal)}</span>
                </div>

                {inv.status !== 'Paid' && (inv.paidAmount !== undefined || inv.status === 'Partially Paid') && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4, fontSize: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#059669', padding: '1px 0', fontWeight: 600 }}>
                      <span>Received Amount</span>
                      <span>{fmtTaxMoney(inv.paidAmount || 0)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#dc2626', padding: '1px 0', fontWeight: 700 }}>
                      <span>Balance Due</span>
                      <span>{fmtTaxMoney(Math.max(0, grandTotal - (inv.paidAmount || 0)))}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 7. Footer: Pay To on Left & Signatory on Right */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 36, paddingTop: 6 }}>
              {/* Pay To */}
              <div style={{ maxWidth: '55%', fontSize: 11.5, color: '#1e293b', lineHeight: 1.55 }}>
                {(org.bankName || org.bankAccountNo || org.bankIfsc || org.accountHolderName) ? (
                  <>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a', marginBottom: 4 }}>
                      Pay To:
                    </div>
                    {org.bankName && <div>Bank Name : {org.bankName}</div>}
                    {org.bankAccountNo && <div>Bank Account No. : {org.bankAccountNo}</div>}
                    {org.bankIfsc && <div>Bank IFSC code : {org.bankIfsc}</div>}
                    {org.accountHolderName && <div>Account holder's name : {org.accountHolderName}</div>}
                  </>
                ) : null}
              </div>

              {/* Signatory */}
              <div style={{ textAlign: 'center', minWidth: 160 }}>
                {org.name && (
                  <div style={{ fontSize: 11.5, color: '#0f172a', marginBottom: 6 }}>
                    For :{org.name}
                  </div>
                )}
                <div style={{ margin: '4px 0', minHeight: 46, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {org.signatureUrl ? (
                    <img src={org.signatureUrl} alt="Signature" style={{ maxHeight: 46, maxWidth: 140, objectFit: 'contain' }} />
                  ) : null}
                </div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0f172a', marginTop: 6 }}>
                  Authorized Signatory
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RecordPaymentModal({ inv, customers = [], onClose, onSaved }) {
  const total = Math.round((Number(inv.total) || 0) * 100) / 100;
  const alreadyPaid = Math.round((Number(inv.paidAmount) || 0) * 100) / 100;
  const currentPending = Math.max(0, Math.round((total - alreadyPaid) * 100) / 100);
  const custName = inv.customer?.name || customers.find(c => String(c.id) === String(inv.customerId))?.name || 'Customer';

  const [paymentAmount, setPaymentAmount] = useState(currentPending > 0 ? String(currentPending) : '');
  const [paymentMode, setPaymentMode] = useState(inv.paymentMode || '');
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState('');
  const [statusMode, setStatusMode] = useState('auto');
  const [saving, setSaving] = useState(false);

  const parsedAmount = parseFloat(paymentAmount) || 0;
  const newTotalPaid = Math.min(total, Math.max(0, Math.round((alreadyPaid + parsedAmount) * 100) / 100));
  const newPending = Math.max(0, Math.round((total - newTotalPaid) * 100) / 100);

  const autoStatus = newTotalPaid >= total && total > 0 ? 'Paid' : (newTotalPaid > 0 ? 'Partially Paid' : 'Pending');
  const finalStatus = statusMode === 'auto' ? autoStatus : statusMode;

  async function handleSave() {
    if (parsedAmount <= 0 && statusMode === 'auto' && alreadyPaid === 0) {
      return alert('Please enter a valid payment amount');
    }
    setSaving(true);
    try {
      let updatedNotes = inv.notes || '';
      if (reference.trim() || parsedAmount > 0) {
        const modeLabel = paymentMode ? ` via ${paymentMode}` : '';
        const paymentRecord = `[Payment: ₹${parsedAmount.toLocaleString('en-IN')} on ${paymentDate}${modeLabel}${reference.trim() ? ` (Ref: ${reference.trim()})` : ''}]`;
        updatedNotes = updatedNotes ? `${updatedNotes}\n${paymentRecord}` : paymentRecord;
      }

      await api.put(`/invoices/${inv.id}`, {
        paidAmount: newTotalPaid,
        status: finalStatus,
        paymentMode: paymentMode || inv.paymentMode || '',
        notes: updatedNotes
      });

      onSaved?.();
      onClose?.();
    } catch (err) {
      alert((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Error recording payment');
    }
    setSaving(false);
  }

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.65)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1050,
      padding: 16
    }}>
      <div style={{
        background: 'white',
        borderRadius: 14,
        maxWidth: 520,
        width: '100%',
        boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15), 0 8px 10px -6px rgba(0,0,0,0.1)',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '18px 24px',
          borderBottom: '1px solid #e2e8f0',
          background: '#f8fafc'
        }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>Record Payment</h3>
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 3 }}>
              Invoice #{inv.invoiceNo || '—'} • {custName}
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{ border: 'none', background: 'none', fontSize: 24, cursor: 'pointer', color: '#64748b', lineHeight: 1, padding: 4 }}
          >
            ×
          </button>
        </div>

        <div style={{ padding: '20px 24px' }}>
          {/* Summary Badges */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 12,
            marginBottom: 20,
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            padding: 14,
            borderRadius: 10
          }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Total Billed</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{fmtMoney(total)}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Already Paid</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#059669', marginTop: 2 }}>{fmtMoney(alreadyPaid)}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Pending Balance</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: currentPending > 0 ? '#dc2626' : '#059669', marginTop: 2 }}>
                {fmtMoney(currentPending)}
              </div>
            </div>
          </div>

          {/* Amount input */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>Payment Amount Received (₹) *</label>
              {currentPending > 0 && (
                <button
                  type="button"
                  onClick={() => setPaymentAmount(String(currentPending))}
                  style={{ fontSize: 12, color: '#00adef', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, padding: 0 }}
                >
                  Pay Full Balance (₹{currentPending.toLocaleString('en-IN')})
                </button>
              )}
            </div>
            <input
              type="number"
              step="any"
              min="0"
              max={total}
              value={paymentAmount}
              onChange={e => setPaymentAmount(e.target.value)}
              onFocus={e => e.target.select()}
              style={inp}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12 }}>
              <span style={{ color: '#64748b' }}>
                New Total Paid: <strong>{fmtMoney(newTotalPaid)}</strong>
              </span>
              <span style={{ color: newPending > 0 ? '#dc2626' : '#059669', fontWeight: 600 }}>
                Balance Remaining: <strong>{fmtMoney(newPending)}</strong>
              </span>
            </div>
          </div>

          {/* Payment Mode and Date */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 16 }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Payment Mode</label>
              <select value={paymentMode} onChange={e => setPaymentMode(e.target.value)} style={inp}>
                <option value="">Select payment mode</option>
                {PAYMENT_MODES.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Payment Date</label>
              <input type="date" value={paymentDate} onChange={e => setPaymentDate(e.target.value)} onClick={openDatePicker} onFocus={openDatePicker} style={inp} />
            </div>
          </div>

          {/* Reference / Notes */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Reference / Transaction ID (Optional)</label>
            <input
              value={reference}
              onChange={e => setReference(e.target.value)}
              style={inp}
            />
          </div>

          {/* Payment Status */}
          <div style={{ marginBottom: 20 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Invoice Payment Status</label>
            <select value={statusMode} onChange={e => setStatusMode(e.target.value)} style={inp}>
              <option value="auto">Auto-detect based on amount ({autoStatus})</option>
              <option value="Paid">Mark as Paid</option>
              <option value="Partially Paid">Mark as Partially Paid</option>
              <option value="Pending">Mark as Pending (Unpaid)</option>
            </select>
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              style={{ padding: '10px 18px', border: '1px solid #cbd5e1', borderRadius: 8, cursor: 'pointer', background: 'white', fontWeight: 600, fontSize: 14 }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              style={{
                padding: '10px 22px',
                background: '#059669',
                color: 'white',
                border: 'none',
                borderRadius: 8,
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: 14,
                boxShadow: '0 2px 4px rgba(5,150,105,0.25)'
              }}
            >
              {saving ? 'Saving...' : 'Record Payment'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const EMPTY_LINE_ITEM = {
  desc: '',
  hsn: '',
  qty: '',
  unit: '',
  price: '',
  gstRate: ''
};

const EMPTY_FORM = {
  invoiceNo: '',
  customerId: '',
  date: '',
  dueDate: '',
  placeOfSupply: '',
  gstRate: '',
  discountRate: '',
  status: 'Pending',
  paidAmount: '',
  paymentMode: '',
  notes: ''
};

export default function Accounts() {
  const [invoices,   setInvoices]   = useState([]);
  const [customers,  setCustomers]  = useState([]);
  const [activeTab,  setActiveTab]  = useState('all');
  const [showForm,   setShowForm]   = useState(false);
  const [editingId,  setEditingId]  = useState(null);
  const [preview,    setPreview]    = useState(null);
  const [paymentModalInv, setPaymentModalInv] = useState(null);
  const [loading,    setLoading]    = useState(false);

  const org = JSON.parse(localStorage.getItem('organization') || '{}');

  const [form, setForm] = useState(EMPTY_FORM);
  const [lineItems, setLineItems] = useState([{ ...EMPTY_LINE_ITEM }]);

  const load = () => {
    api.get('/invoices').then(r => setInvoices(Array.isArray(r.data) ? r.data : []));
    api.get('/customers').then(r => setCustomers(Array.isArray(r.data) ? r.data : []));
  };
  useEffect(() => { load(); }, []);

  function updItem(idx, f, v) {
    const next = [...lineItems];
    next[idx] = { ...next[idx], [f]: v };
    setLineItems(next);
  }

  function onCustomerChange(cId) {
    const found = customers.find(c => String(c.id) === String(cId));
    setForm(f => ({
      ...f,
      customerId: cId,
      placeOfSupply: found?.state || f.placeOfSupply || ''
    }));
  }

  const sub = lineItems.reduce((s, it) => {
    const q = it.qty === '' || it.qty === undefined ? (it.price ? 1 : 0) : (parseFloat(it.qty) || 0);
    const p = parseFloat(it.price) || 0;
    return s + (q * p);
  }, 0);
  const discRate = parseFloat(form.discountRate !== undefined && form.discountRate !== '' ? form.discountRate : form.discount) || 0;
  const discAmt = Math.round((sub * discRate) / 100);
  const taxable = Math.max(0, sub - discAmt);
  const defaultGstRate = parseFloat(form.gstRate) || 0;

  const totalGst = lineItems.reduce((s, it) => {
    const q = it.qty === '' || it.qty === undefined ? (it.price ? 1 : 0) : (parseFloat(it.qty) || 0);
    const p = parseFloat(it.price) || 0;
    const itemTax = q * p;
    const r = (it.gstRate !== undefined && it.gstRate !== null && it.gstRate !== '') ? parseFloat(it.gstRate) : defaultGstRate;
    return s + (itemTax * (r / 100));
  }, 0);

  const effectiveGst = discRate > 0 ? (totalGst * (1 - discRate / 100)) : totalGst;
  const total = Math.round((taxable + effectiveGst) * 100) / 100;

  async function save() {
    if (!form.customerId) return alert('Please select a customer');
    const validItems = lineItems.filter(it => it.desc && it.desc.trim());
    if (validItems.length === 0) return alert('Please enter at least one item description');
    setLoading(true);
    try {
      const selectedCust = customers.find(c => String(c.id) === String(form.customerId));
      const formattedItems = lineItems.map(it => ({
        desc: it.desc || '',
        hsn: it.hsn || '',
        qty: it.qty === '' || it.qty === undefined ? 1 : (parseFloat(it.qty) || 1),
        unit: it.unit || '',
        price: parseFloat(it.price) || 0,
        gstRate: (it.gstRate !== undefined && it.gstRate !== null && it.gstRate !== '') ? parseFloat(it.gstRate) : defaultGstRate
      }));

      let finalPaidAmount = 0;
      let finalStatus = form.status || 'Pending';

      if (finalStatus === 'Paid') {
        finalPaidAmount = total;
      } else if (finalStatus === 'Pending') {
        finalPaidAmount = 0;
      } else if (finalStatus === 'Partially Paid') {
        const entered = parseFloat(form.paidAmount);
        if (isNaN(entered) || entered <= 0) {
          finalPaidAmount = 0;
          finalStatus = 'Pending';
        } else if (entered >= total && total > 0) {
          finalPaidAmount = total;
          finalStatus = 'Paid';
        } else {
          finalPaidAmount = Math.round(entered * 100) / 100;
          finalStatus = 'Partially Paid';
        }
      } else {
        finalPaidAmount = Math.max(0, Math.min(total, parseFloat(form.paidAmount) || 0));
      }

      const payload = {
        ...form,
        invoiceNo: form.invoiceNo || '',
        customer: selectedCust,
        items: formattedItems,
        subtotal: sub,
        discountRate: discRate,
        discount: discAmt,
        gstRate: defaultGstRate,
        total,
        paidAmount: finalPaidAmount,
        status: finalStatus,
        date: form.date || new Date().toISOString().slice(0, 10),
        dueDate: form.dueDate || null,
        placeOfSupply: form.placeOfSupply || selectedCust?.state || '',
        paymentMode: form.paymentMode || '',
        notes: form.notes || '',
        bankName: org.bankName || '',
        bankAccountNo: org.bankAccountNo || '',
        bankIfsc: org.bankIfsc || '',
        accountHolderName: org.accountHolderName || ''
      };

      editingId ? await api.put(`/invoices/${editingId}`, payload) : await api.post('/invoices', payload);
      load();
      closeForm();
    } catch (err) {
      alert((err.isNetworkError ? 'Network error — check your connection' : (err.response?.data?.error?.message || err.response?.data?.error)) || 'Error saving invoice');
    }
    setLoading(false);
  }

  function openEdit(inv) {
    setEditingId(inv.id);
    const subtotal = inv.subtotal || (Array.isArray(inv.items) ? inv.items.reduce((s, it) => s + ((parseFloat(it.qty) || 0) * (parseFloat(it.price) || 0)), 0) : 0);
    const rate = inv.discountRate !== undefined
      ? inv.discountRate
      : (subtotal > 0 && inv.discount ? Math.round((inv.discount / subtotal) * 100) : (inv.discount || 0));

    const invoiceStatus = inv.status || (inv.paidAmount >= (inv.total || 0) && (inv.total || 0) > 0 ? 'Paid' : (inv.paidAmount > 0 ? 'Partially Paid' : 'Pending'));
    const invoicePaidAmount = inv.paidAmount !== undefined && inv.paidAmount !== null ? String(inv.paidAmount) : '';

    setForm({
      invoiceNo: inv.invoiceNo || '',
      customerId: inv.customerId || '',
      date: inv.date ? inv.date.slice(0, 10) : '',
      dueDate: inv.dueDate ? inv.dueDate.slice(0, 10) : '',
      placeOfSupply: inv.placeOfSupply || '',
      gstRate: inv.gstRate !== undefined && inv.gstRate !== null ? inv.gstRate : '',
      discountRate: rate || '',
      status: invoiceStatus,
      paidAmount: invoicePaidAmount,
      paymentMode: inv.paymentMode || '',
      notes: inv.notes || ''
    });

    const parsedItems = Array.isArray(inv.items) && inv.items.length > 0
      ? inv.items.map(it => ({
          desc: it.desc || it.name || '',
          hsn: it.hsn || '',
          qty: it.qty !== undefined ? it.qty : '',
          unit: it.unit || '',
          price: it.price !== undefined ? it.price : '',
          gstRate: it.gstRate !== undefined && it.gstRate !== null ? it.gstRate : (inv.gstRate || '')
        }))
      : [{ ...EMPTY_LINE_ITEM }];

    setLineItems(parsedItems);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setLineItems([{ ...EMPTY_LINE_ITEM }]);
  }

  async function del(id) {
    if (!confirm('Delete this invoice?')) return;
    await api.delete(`/invoices/${id}`).catch(e => alert((e.isNetworkError ? 'Network error — check your connection' : (e.response?.data?.error?.message || e.response?.data?.error)) || 'Cannot delete'));
    load();
  }

  function recordPayment(inv) {
    setPaymentModalInv(inv);
  }

  const totalBilled   = invoices.reduce((s, i) => s + (Number(i.total) || 0), 0);
  const totalReceived = invoices.reduce((s, i) => s + (Number(i.paidAmount) || 0), 0);
  const totalPending  = totalBilled - totalReceived;

  const visibleInvoices = invoices.filter(inv => {
    if (activeTab === 'paid') return inv.status === 'Paid';
    if (activeTab === 'pending') return inv.status !== 'Paid';
    return true;
  });

  const statusStyle = s => ({
    'Paid': ['#dcfce7', '#166534'],
    'Partially Paid': ['#fef3c7', '#92400e'],
    'Pending': ['#fee2e2', '#dc2626']
  }[s] || ['#f1f5f9', '#475569']);

  return (
    <div>
      {preview && <InvoicePrintModal inv={preview} customers={customers} onClose={() => setPreview(null)} />}
      {paymentModalInv && (
        <RecordPaymentModal
          inv={paymentModalInv}
          customers={customers}
          onClose={() => setPaymentModalInv(null)}
          onSaved={load}
        />
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>Accounts & GST Invoicing</h2>
          <p style={{ color: '#64748b', fontSize: 14, margin: '4px 0 0' }}>Generate official tax invoices matching Gujarat GST and commercial format standards.</p>
        </div>
        <button
          onClick={() => { closeForm(); setShowForm(true); }}
          style={{ padding: '10px 20px', background: '#00adef', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap', boxShadow: '0 2px 4px rgba(0,173,239,0.25)' }}
        >
          + Generate Tax Invoice
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginBottom: 24, width: '100%' }}>
        {[
          ['all', 'Total Billed', totalBilled, '#00adef', `${invoices.length} invoices issued`],
          ['paid', 'Total Received', totalReceived, '#059669', `${invoices.filter(i => i.status === 'Paid').length} cleared`],
          ['pending', 'Total Pending', totalPending, '#dc2626', `${invoices.filter(i => i.status !== 'Paid').length} outstanding`]
        ].map(([key, l, v, c, subLabel]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            style={{
              textAlign: 'left',
              background: 'white',
              border: '1px solid #e2e8f0',
              borderLeft: `5px solid ${c}`,
              borderRadius: 14,
              padding: '22px 24px',
              cursor: 'pointer',
              fontFamily: 'inherit',
              boxShadow: activeTab === key ? '0 4px 14px rgba(0,0,0,0.07)' : '0 1px 3px rgba(0,0,0,0.04)',
              transform: activeTab === key ? 'translateY(-1px)' : 'none',
              transition: 'all 0.15s ease',
              outline: 'none'
            }}
          >
            <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 8 }}>{l}</div>
            <div style={{ fontSize: 'clamp(22px, 2.2vw, 28px)', fontWeight: 800, color: '#0f172a', lineHeight: 1.1, marginBottom: 6, letterSpacing: '-0.02em', overflowWrap: 'break-word' }}>{fmtMoney(v)}</div>
            <div style={{ fontSize: 13, color: '#94a3b8' }}>{subLabel}</div>
          </button>
        ))}
      </div>

      {showForm && (
        <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 14, padding: 28, marginBottom: 24, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
            <h3 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: '#0f172a' }}>
              {editingId ? 'Edit Tax Invoice' : 'Generate Tax Invoice'}
            </h3>
            <span style={{ fontSize: 12, color: '#00adef', fontWeight: 600 }}>Standard Tax Invoice Format</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 18 }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Invoice Number</label>
              <input value={form.invoiceNo} onChange={e => setForm({ ...form, invoiceNo: e.target.value })} style={inp} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Customer *</label>
              <select value={form.customerId} onChange={e => onCustomerChange(e.target.value)} style={inp}>
                <option value="">Select customer</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Invoice Date</label>
              <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} onClick={openDatePicker} onFocus={openDatePicker} style={inp} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Place of Supply</label>
              <input value={form.placeOfSupply} onChange={e => setForm({ ...form, placeOfSupply: e.target.value })} style={inp} />
            </div>
          </div>

          {/* Line Items Table */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <label style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>Line Items</label>
              <button
                type="button"
                onClick={() => setLineItems([...lineItems, { ...EMPTY_LINE_ITEM, gstRate: form.gstRate || '' }])}
                style={{ fontSize: 13, color: '#00adef', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}
              >
                + Add Item
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2.5fr 110px 80px 80px 140px 90px 130px 32px', gap: 8, marginBottom: 6 }}>
              {['Item name *', 'HSN/ SAC', 'Qty', 'Unit', 'Price/ Unit (₹)', 'GST (%)', 'Amount (₹)', ''].map(h => (
                <div key={h} style={{ fontSize: 12, color: '#64748b', fontWeight: 600, padding: '0 4px', textAlign: h.includes('Price') || h.includes('Amount') ? 'right' : 'left' }}>
                  {h}
                </div>
              ))}
            </div>

            {lineItems.map((it, i) => {
              const itQty = it.qty === '' || it.qty === undefined ? 1 : (parseFloat(it.qty) || 0);
              const itPrice = parseFloat(it.price) || 0;
              const itTax = itQty * itPrice;
              const itR = (it.gstRate !== undefined && it.gstRate !== null && it.gstRate !== '') ? parseFloat(it.gstRate) : defaultGstRate;
              const itG = itTax * (itR / 100);
              const itAmt = itTax + itG;

              return (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: '2.5fr 110px 80px 80px 140px 90px 130px 32px', gap: 8, marginBottom: 8, alignItems: 'center' }}>
                  <input required value={it.desc} onChange={e => updItem(i, 'desc', e.target.value)} style={inp} />
                  <input value={it.hsn || ''} onChange={e => updItem(i, 'hsn', e.target.value)} style={{ ...inp, textAlign: 'center' }} />
                  <input type="number" min="1" value={it.qty} onChange={e => updItem(i, 'qty', e.target.value)} onFocus={e => e.target.select()} style={{ ...inp, textAlign: 'center' }} />
                  <input value={it.unit || ''} onChange={e => updItem(i, 'unit', e.target.value)} style={{ ...inp, textAlign: 'center' }} />
                  <input type="number" step="any" value={it.price} onChange={e => updItem(i, 'price', e.target.value)} onFocus={e => e.target.select()} style={{ ...inp, textAlign: 'right' }} />
                  <input type="number" step="any" value={it.gstRate} onChange={e => updItem(i, 'gstRate', e.target.value)} onFocus={e => e.target.select()} style={{ ...inp, textAlign: 'center' }} />
                  <div style={{ textAlign: 'right', fontWeight: 700, fontSize: 13, color: '#0f172a', paddingRight: 6 }}>
                    {itAmt > 0 ? `₹${itAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}` : ''}
                  </div>
                  <button
                    type="button"
                    onClick={() => lineItems.length > 1 && setLineItems(lineItems.filter((_, idx) => idx !== i))}
                    style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#dc2626', fontSize: 22, lineHeight: 1 }}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>

          {/* Tax Breakdown & Calculations */}
          <div style={{ display: 'grid', gridTemplateColumns: '140px 160px 1fr', gap: 16, marginBottom: 18, alignItems: 'end', borderTop: '1px solid #f1f5f9', paddingTop: 16 }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Default GST (%)</label>
              <input type="number" step="any" value={form.gstRate} onChange={e => setForm({ ...form, gstRate: e.target.value })} onFocus={e => e.target.select()} style={inp} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Discount (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={form.discountRate !== undefined ? form.discountRate : (form.discount || '')}
                onChange={e => setForm({ ...form, discountRate: e.target.value })}
                onFocus={e => e.target.select()}
                style={inp}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, paddingBottom: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', width: 260, fontSize: 13, color: '#64748b' }}>
                <span>Sub Total:</span>
                <span>₹{taxable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}</span>
              </div>
              {discAmt > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', width: 260, fontSize: 13, color: '#dc2626' }}>
                  <span>Discount ({discRate}%):</span>
                  <span>-₹{discAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', width: 260, fontSize: 13, color: '#64748b' }}>
                <span>SGST@{(defaultGstRate / 2).toFixed(1)}%:</span>
                <span>₹{(effectiveGst / 2).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', width: 260, fontSize: 13, color: '#64748b' }}>
                <span>CGST@{(defaultGstRate / 2).toFixed(1)}%:</span>
                <span>₹{(effectiveGst / 2).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', width: 260, fontSize: 16, fontWeight: 800, borderTop: '2px solid #e2e8f0', paddingTop: 6, marginTop: 4 }}>
                <span>Total:</span>
                <span style={{ color: '#00adef' }}>₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}</span>
              </div>
            </div>
          </div>

          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 16, marginBottom: 20 }}>
            <h4 style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: '0 0 12px 0' }}>Payment Details</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 14 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Payment Status *</label>
                <select
                  value={form.status}
                  onChange={e => {
                    const st = e.target.value;
                    setForm(f => ({
                      ...f,
                      status: st,
                      paidAmount: st === 'Paid' ? String(total) : (st === 'Pending' ? '0' : f.paidAmount)
                    }));
                  }}
                  style={inp}
                >
                  <option value="Pending">Pending (Unpaid)</option>
                  <option value="Partially Paid">Partially Paid (Advance / Partial)</option>
                  <option value="Paid">Paid (Full Payment)</option>
                </select>
              </div>

              {form.status === 'Partially Paid' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', margin: 0 }}>Amount Paid (₹) *</label>
                    <span style={{ fontSize: 12, color: '#dc2626', fontWeight: 600 }}>
                      Pending: ₹{Math.max(0, total - (parseFloat(form.paidAmount) || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    max={total}
                    value={form.paidAmount}
                    onChange={e => setForm({ ...form, paidAmount: e.target.value })}
                    onFocus={e => e.target.select()}
                    style={inp}
                  />
                </div>
              )}

              {form.status === 'Pending' && (
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 6 }}>Pending Amount</label>
                  <div style={{ padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, fontSize: 14, fontWeight: 700, color: '#dc2626' }}>
                    ₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Full payment pending)
                  </div>
                </div>
              )}

              {form.status === 'Paid' && (
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 6 }}>Paid Amount</label>
                  <div style={{ padding: '10px 12px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, fontSize: 14, fontWeight: 700, color: '#166534' }}>
                    ₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Full cleared)
                  </div>
                </div>
              )}

              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Payment Mode</label>
                <select value={form.paymentMode} onChange={e => setForm({ ...form, paymentMode: e.target.value })} style={inp}>
                  <option value="">Select payment mode</option>
                  {PAYMENT_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', display: 'block', marginBottom: 6 }}>Notes / Payment Terms</label>
              <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} style={{ ...inp, height: 60, resize: 'vertical' }} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={save} disabled={loading} style={{ padding: '10px 24px', background: '#00adef', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
              {loading ? 'Saving...' : editingId ? 'Update Invoice' : 'Save Invoice'}
            </button>
            <button onClick={closeForm} style={{ padding: '10px 18px', border: '1px solid #cbd5e1', borderRadius: 8, cursor: 'pointer', background: 'white', fontWeight: 500, fontSize: 14 }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Invoices List Table */}
      <div className="table-card">
        <div className="table-responsive">
          <table style={{ width: '100%', minWidth: 740, borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                {['Invoice No.', 'Customer', 'Date', 'Total', 'Paid', 'Status', 'Actions'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '14px 18px', color: '#64748b', fontWeight: 600, borderBottom: '1px solid #e2e8f0', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 50, color: '#94a3b8' }}>
                    {invoices.length === 0 ? 'No invoices generated yet.' : 'No invoices match this filter.'}
                  </td>
                </tr>
              ) : (
                visibleInvoices.map(inv => {
                  const [bg, color] = statusStyle(inv.status);
                  const custName = inv.customer?.name || customers.find(c => String(c.id) === String(inv.customerId))?.name || 'Customer';
                  return (
                    <tr key={inv.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '14px 18px', fontWeight: 800, color: '#0f172a' }}>
                        {inv.invoiceNo || '—'}
                        {inv.jobId && <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 600, color: '#64748b', background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>from job</span>}
                      </td>
                      <td style={{ padding: '14px 18px', fontWeight: 600, color: '#0f172a' }}>{custName}</td>
                      <td style={{ padding: '14px 18px', color: '#64748b' }}>{fmtBillDate(inv.date)}</td>
                      <td style={{ padding: '14px 18px', fontWeight: 800, color: '#0f172a' }}>{fmtMoney(inv.total)}</td>
                      <td style={{ padding: '14px 18px' }}>
                        <div style={{ color: '#059669', fontWeight: 600 }}>{fmtMoney(inv.paidAmount)}</div>
                        {inv.status !== 'Paid' && (
                          <div style={{ fontSize: 11.5, color: '#dc2626', fontWeight: 600, marginTop: 2 }}>
                            Pending: {fmtMoney(Math.max(0, (Number(inv.total) || 0) - (Number(inv.paidAmount) || 0)))}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '14px 18px' }}>
                        <span style={{ padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: bg, color }}>
                          {inv.status}
                        </span>
                      </td>
                      <td style={{ padding: '14px 18px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button onClick={() => setPreview(inv)} style={{ padding: '6px 14px', border: '1px solid #00adef', borderRadius: 7, cursor: 'pointer', fontSize: 13, background: '#f0f9ff', color: '#0284c7', fontWeight: 600 }}>
                          View Bill
                        </button>
                        <button onClick={() => openEdit(inv)} style={{ padding: '6px 14px', border: '1px solid #cbd5e1', borderRadius: 7, cursor: 'pointer', fontSize: 13, background: 'white', fontWeight: 500 }}>
                          Edit
                        </button>
                        {inv.status !== 'Paid' ? (
                          <button onClick={() => recordPayment(inv)} style={{ padding: '6px 14px', border: '1px solid #bbf7d0', borderRadius: 7, cursor: 'pointer', fontSize: 13, background: '#f0fdf4', color: '#166534', fontWeight: 600 }}>
                            Record payment
                          </button>
                        ) : (
                          <button onClick={() => recordPayment(inv)} style={{ padding: '6px 14px', border: '1px solid #e2e8f0', borderRadius: 7, cursor: 'pointer', fontSize: 13, background: '#f8fafc', color: '#475569', fontWeight: 500 }}>
                            Payment info
                          </button>
                        )}
                        <button onClick={() => del(inv.id)} style={{ padding: '6px 14px', border: '1px solid #fecaca', borderRadius: 7, cursor: 'pointer', fontSize: 13, background: '#fef2f2', color: '#dc2626', fontWeight: 500 }}>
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

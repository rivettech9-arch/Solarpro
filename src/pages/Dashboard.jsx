import { useEffect, useState } from 'react';
import api from '../api';

export default function Dashboard() {
  const [data, setData] = useState({ customers: [], jobs: [], stock: [], invoices: [] });
  const [loading, setLoading] = useState(true);

  const fetchDashboard = () => {
    Promise.all([api.get('/customers'), api.get('/jobs'), api.get('/stock'), api.get('/invoices')])
      .then(([c, j, s, i]) => {
        setData({
          customers: Array.isArray(c.data) ? c.data : [],
          jobs: Array.isArray(j.data) ? j.data : [],
          stock: Array.isArray(s.data) ? s.data : [],
          invoices: Array.isArray(i.data) ? i.data : []
        });
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    fetchDashboard();
    const handleSync = () => fetchDashboard();
    window.addEventListener('solarpro_stock_updated', handleSync);
    window.addEventListener('solarpro_customer_updated', handleSync);
    window.addEventListener('solarpro_jobs_updated', handleSync);
    window.addEventListener('solarpro_invoices_updated', handleSync);
    return () => {
      window.removeEventListener('solarpro_stock_updated', handleSync);
      window.removeEventListener('solarpro_customer_updated', handleSync);
      window.removeEventListener('solarpro_jobs_updated', handleSync);
      window.removeEventListener('solarpro_invoices_updated', handleSync);
    };
  }, []);

  if (loading) return <div style={{ textAlign: 'center', padding: 80, color: '#94a3b8', fontSize: 16 }}>Loading dashboard...</div>;

  const totalRevenue = data.invoices.reduce((s, i) => s + (i.total || 0), 0);
  const totalCollected = data.invoices.reduce((s, i) => s + (i.status === 'Paid' ? (i.total || 0) : (i.paidAmount || 0)), 0);
  const totalPending = data.invoices.filter(i => i.status !== 'Paid').reduce((s, i) => s + Math.max(0, (i.total || 0) - (i.paidAmount || 0)), 0);
  const activeJobs = data.jobs.filter(j => j.status === 'In progress' || j.status === 'Scheduled').length;
  const lowStock = data.stock.filter(s => s.qty < s.minQty).length;

  const statCards = [
    { label: 'Total customers', value: data.customers.length, sub: 'Across all stages', color: '#2563eb' },
    { label: 'Active jobs', value: activeJobs, sub: `${data.jobs.length} total jobs in pipeline`, color: '#7c3aed' },
    {
      label: 'Total revenue',
      value: `₹${Math.round(totalRevenue).toLocaleString('en-IN')}`,
      sub: (
        <>
          <div style={{ color: '#059669', fontWeight: 600 }}>₹{Math.round(totalCollected).toLocaleString('en-IN')} collected</div>
          <div>₹{Math.round(totalPending).toLocaleString('en-IN')} pending collection</div>
        </>
      ),
      color: '#059669'
    },
    { label: 'Low stock alerts', value: lowStock, sub: `${data.stock.length} total catalog items`, color: '#dc2626' },
  ];

  const stageBadge = s => {
    const map = {
      'Installed': ['#dcfce7', '#166534'],
      'In progress': ['#dbeafe', '#1d4ed8'],
      'Lead': ['#f1f5f9', '#475569'],
      'Quotation sent': ['#fef3c7', '#92400e'],
      'Done': ['#dcfce7', '#166534'],
      'Scheduled': ['#f1f5f9', '#475569'],
      'Pending': ['#fef3c7', '#92400e']
    };
    const [bg, color] = map[s] || ['#f1f5f9', '#475569'];
    return <span style={{ padding: '4px 10px', borderRadius: 20, fontSize: 12, background: bg, color, fontWeight: 600 }}>{s}</span>;
  };

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', margin: 0 }}>Dashboard Overview</h2>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14, marginBottom: 18, width: '100%' }}>
        {statCards.map(c => (
          <div key={c.label} style={{
            background: 'white',
            border: '1px solid #e2e8f0',
            borderRadius: 14,
            padding: '16px 18px',
            borderLeft: `5px solid ${c.color}`,
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            boxSizing: 'border-box'
          }}>
            <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>
              {c.label}
            </div>
            <div style={{ fontSize: 'clamp(20px, 2vw, 26px)', fontWeight: 800, color: '#0f172a', marginBottom: 4, lineHeight: 1.1, letterSpacing: '-0.02em', overflowWrap: 'break-word' }}>
              {c.value}
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8', fontWeight: 500 }}>
              {c.sub}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, width: '100%' }}>
        <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 14, padding: '16px 18px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)', boxSizing: 'border-box', overflow: 'hidden' }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12, color: '#0f172a' }}>Recent Customers</h3>
          {data.customers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 30, color: '#94a3b8', fontSize: 14 }}>No customers yet</div>
          ) : (
            <div className="table-responsive">
              <table style={{ width: '100%', minWidth: 300, borderCollapse: 'collapse', fontSize: 14 }}>
                <thead>
                  <tr>
                    {['Name', 'Phone', 'Stage'].map(h => (
                      <th key={h} style={{ textAlign: 'left', padding: '10px 12px', color: '#64748b', fontWeight: 600, borderBottom: '1px solid #f1f5f9', fontSize: 12, textTransform: 'uppercase' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.customers.slice(0, 6).map(c => (
                    <tr key={c.id} style={{ borderBottom: '1px solid #f8fafc' }}>
                      <td style={{ padding: '12px', fontWeight: 600, color: '#0f172a' }}>
                        {c.name}
                        {c.systemKw > 0 && <div style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>{c.systemKw} kW</div>}
                      </td>
                      <td style={{ padding: '12px', color: '#64748b' }}>{c.phone}</td>
                      <td style={{ padding: '12px' }}>{stageBadge(c.stage)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 14, padding: '16px 18px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)', boxSizing: 'border-box', overflow: 'hidden' }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12, color: '#0f172a' }}>Recent Jobs</h3>
          {data.jobs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 30, color: '#94a3b8', fontSize: 14 }}>No jobs yet</div>
          ) : (
            <div className="table-responsive">
              <table style={{ width: '100%', minWidth: 300, borderCollapse: 'collapse', fontSize: 14 }}>
                <thead>
                  <tr>
                    {['Customer', 'Tech', 'Status'].map(h => (
                      <th key={h} style={{ textAlign: 'left', padding: '10px 12px', color: '#64748b', fontWeight: 600, borderBottom: '1px solid #f1f5f9', fontSize: 12, textTransform: 'uppercase' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.jobs.slice(0, 6).map(j => {
                    const custName = j.customer?.name || data.customers.find(c => String(c.id) === String(j.customerId))?.name || 'Customer';
                    return (
                      <tr key={j.id} style={{ borderBottom: '1px solid #f8fafc' }}>
                        <td style={{ padding: '12px', fontWeight: 600, color: '#0f172a' }}>
                          {custName}
                          {j.systemSize > 0 && <div style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>{j.systemSize} kW</div>}
                        </td>
                        <td style={{ padding: '12px', color: '#64748b' }}>{j.techName}</td>
                        <td style={{ padding: '12px' }}>{stageBadge(j.status)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

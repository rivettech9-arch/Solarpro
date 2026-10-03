import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import adminApi from './adminApi';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function login() {
    setLoading(true); setError('');
    try {
      const res = await adminApi.post('/admin/login', { email: email.trim().toLowerCase(), password });
      sessionStorage.setItem('adminHasSession', 'true');
      sessionStorage.removeItem('hasSession');
      sessionStorage.removeItem('user');
      sessionStorage.setItem('adminUser', JSON.stringify(res.data.admin));
      localStorage.removeItem('adminHasSession');
      localStorage.removeItem('hasSession');
      localStorage.removeItem('user');
      localStorage.removeItem('adminUser');
      navigate('/admin');
    } catch (err) {
      if (err.isNetworkError) {
        setError('Could not reach the server. Check your connection and try again.');
      } else {
        setError(err.response?.data?.error?.message || err.response?.data?.error || 'Login failed.');
      }
    }
    setLoading(false);
  }

  const inp = { width:'100%', padding:'10px 12px', border:'1px solid #e2e8f0', borderRadius:8, fontSize:14, outline:'none', marginTop:5, fontFamily:'inherit' };

  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100%', minHeight:'100%', background:'#0f172a', overflowY:'auto', boxSizing:'border-box', padding:16 }}>
      <div style={{ background:'white', padding:36, borderRadius:16, width:380, boxShadow:'0 25px 50px rgba(0,0,0,0.4)' }}>
        <div style={{ textAlign:'center', marginBottom:28 }}>
          <div style={{ fontSize:36, marginBottom:8 }}>🔐</div>
          <h1 style={{ fontSize:20, fontWeight:700, color:'#0f172a' }}>SolarPro Admin</h1>
          <p style={{ color:'#64748b', fontSize:13, marginTop:4 }}>Platform owner access — manage licenses</p>
        </div>
        {error && <div style={{ background:'#fef2f2', border:'1px solid #fecaca', borderRadius:8, padding:'10px 14px', marginBottom:16, color:'#dc2626', fontSize:13 }}>{error}</div>}
        <div style={{ marginBottom:14 }}>
          <label style={{ fontSize:13, fontWeight:500, color:'#374151' }}>Email</label>
          <input value={email} onChange={e=>setEmail(e.target.value)} onKeyDown={e=>e.key==='Enter'&&login()} style={inp} />
        </div>
        <div style={{ marginBottom:22 }}>
          <label style={{ fontSize:13, fontWeight:500, color:'#374151' }}>Password</label>
          <input type="password" value={password} onChange={e=>setPassword(e.target.value)} onKeyDown={e=>e.key==='Enter'&&login()} style={inp} />
        </div>
        <button onClick={login} disabled={loading}
          style={{ width:'100%', padding:11, background:loading?'#93c5fd':'#0f172a', color:'white', border:'none', borderRadius:8, fontSize:14, fontWeight:600, cursor:loading?'not-allowed':'pointer' }}>
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </div>
    </div>
  );
}

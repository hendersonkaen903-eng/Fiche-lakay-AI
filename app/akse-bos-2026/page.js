'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

export default function AdminSecretPage() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminTab, setAdminTab] = useState('fich');
  const [tickets, setTickets] = useState([]);
  const [users, setUsers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [settings, setSettings] = useState({ moncash_number: '', natcash_number: '', whatsapp_vip_link: '' });
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setSession(data.session);
        loadAll();
      }
    });
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setStatusMsg(error.message);
    setSession(data.session);
    loadAll();
  }

  async function loadAll() {
    const today = new Date().toISOString().split('T')[0];
    const { data: tData } = await supabase
      .from('tickets')
      .select('*, ticket_matches(*)')
      .eq('play_date', today)
      .order('ticket_number', { ascending: true });
    setTickets(tData || []);

    const res = await fetch('/api/user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'admin_data' })
    });
    const info = await res.json();
    setUsers(info.users || []);
    setPayments(info.payments || []);
    if (info.settings) setSettings(info.settings);
  }

  async function runTicketAction(action) {
    setBusy(true);
    setStatusMsg(action === 'generate' ? 'Ap jenere 5 nouvo fich...' : 'Ap verifye rezilta WIN / LOST...');
    const res = await fetch('/api/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action })
    });
    const d = await res.json();
    setBusy(false);
    setStatusMsg(d.success ? 'Fini avèk siksè!' : (d.error || 'Erè'));
    loadAll();
  }

  async function saveSettings() {
    setBusy(true);
    await fetch('/api/user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'admin_update', settings })
    });
    setBusy(false);
    setStatusMsg('Paramèt sove!');
  }

  async function toggleBlock(u) {
    await fetch('/api/user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'admin_update', toggleBlockId: u.id, is_blocked: !u.is_blocked })
    });
    loadAll();
  }

  if (!session) {
    return (
      <div style={{ maxWidth: 400, margin: '60px auto', padding: 20 }}>
        <form onSubmit={handleLogin} style={{ background: '#111827', border: '1px solid #334155', borderRadius: 18, padding: 24 }}>
          <h2 style={{ color: '#FBBF24', marginTop: 0 }}>AKSÈ ADMINISTRATÈ</h2>
          <input type="email" placeholder="Imèl Administratè" value={email} onChange={e => setEmail(e.target.value)}
            style={{ width: '100%', padding: 12, marginBottom: 12, borderRadius: 10, border: '1px solid #334155', background: '#090D16', color: '#fff', boxSizing: 'border-box' }} />
          <input type="password" placeholder="Modpas Prive" value={password} onChange={e => setPassword(e.target.value)}
            style={{ width: '100%', padding: 12, marginBottom: 14, borderRadius: 10, border: '1px solid #334155', background: '#090D16', color: '#fff', boxSizing: 'border-box' }} />
          {statusMsg && <p style={{ color: '#EF4444', fontSize: 13 }}>{statusMsg}</p>}
          <button type="submit" disabled={busy} style={{ width: '100%', padding: 14, borderRadius: 12, border: 'none', background: '#FBBF24', color: '#090D16', fontWeight: 'bold' }}>
            {busy ? 'Ap konekte...' : 'Ouvri Tablo Administratè'}
          </button>
        </form>
      </div>
    );
  }

  const totalRevenue = payments.reduce((sum, p) => sum + (p.amount_htg || 0), 0);

  return (
    <div style={{ maxWidth: 540, margin: '0 auto', padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <strong style={{ color: '#FBBF24', fontSize: 18 }}>ADMIN • FICH LAKAY AI</strong>
        <button onClick={() => supabase.auth.signOut().then(() => setSession(null))} style={{ background: '#1E293B', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: 8 }}>Soti</button>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <div style={{ flex: 1, background: '#111827', padding: 12, borderRadius: 12 }}>
          <div style={{ fontSize: 11, color: '#94A3B8' }}>Total Enskri</div>
          <strong style={{ fontSize: 18 }}>{users.length}</strong>
        </div>
        <div style={{ flex: 1, background: '#111827', padding: 12, borderRadius: 12 }}>
          <div style={{ fontSize: 11, color: '#94A3B8' }}>Revenu Total</div>
          <strong style={{ fontSize: 18, color: '#22C55E' }}>{totalRevenue} HTG</strong>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <button onClick={() => setAdminTab('fich')} style={{ flex: 1, padding: 10, borderRadius: 10, border: 'none', background: adminTab === 'fich' ? '#FBBF24' : '#1E293B', color: adminTab === 'fich' ? '#000' : '#fff', fontWeight: 'bold' }}>5 Fich Debloke</button>
        <button onClick={() => setAdminTab('users')} style={{ flex: 1, padding: 10, borderRadius: 10, border: 'none', background: adminTab === 'users' ? '#FBBF24' : '#1E293B', color: adminTab === 'users' ? '#000' : '#fff', fontWeight: 'bold' }}>Moun Enskri</button>
        <button onClick={() => setAdminTab('config')} style={{ flex: 1, padding: 10, borderRadius: 10, border: 'none', background: adminTab === 'config' ? '#FBBF24' : '#1E293B', color: adminTab === 'config' ? '#000' : '#fff', fontWeight: 'bold' }}>Nimewo & VIP</button>
      </div>
      {statusMsg && <div style={{ background: '#1E293B', padding: 10, borderRadius: 10, marginBottom: 12, fontSize: 13, color: '#38BDF8' }}>{statusMsg}</div>}
      {adminTab === 'fich' && (
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            <button onClick={() => runTicketAction('generate')} disabled={busy} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', background: '#22C55E', color: '#052E16', fontWeight: 'bold' }}>Jenere 5 Nouvo Fich</button>
            <button onClick={() => runTicketAction('verify')} disabled={busy} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', background: '#38BDF8', color: '#082F49', fontWeight: 'bold' }}>Verifye WIN / LOST</button>
          </div>
          {tickets.map(t => (
            <div key={t.id} style={{ background: '#111827', border: '1px solid #1E293B', borderRadius: 14, padding: 14, marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong>FICH #{t.ticket_number} ({t.ticket_matches?.length || 0} Matchs) • Cote {t.total_odds}</strong>
                <span style={{ color: t.status === 'WIN' ? '#22C55E' : (t.status === 'LOST' ? '#EF4444' : '#FBBF24'), fontWeight: 'bold' }}>{t.status}</span>
              </div>
              {(t.ticket_matches || []).map(m => (
                <div key={m.id} style={{ fontSize: 12, borderTop: '1px solid #1E293B', padding: '6px 0', display: 'flex', justifyContent: 'space-between' }}>
                  <span>[{m.match_code}] {m.home_team} - {m.away_team} (<b>{m.pick_label}</b> @ {m.odds})</span>
                  <span style={{ color: m.status === 'WIN' ? '#22C55E' : (m.status === 'LOST' ? '#EF4444' : '#94A3B8') }}>{m.final_score || m.status}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {adminTab === 'users' && (
        <div>
          {users.map(u => (
            <div key={u.id} style={{ background: '#111827', border: '1px solid #1E293B', borderRadius: 12, padding: 12, marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong>{u.name} ({u.phone})</strong>
                <button onClick={() => toggleBlock(u)} style={{ background: u.is_blocked ? '#22C55E' : '#EF4444', color: '#fff', border: 'none', borderRadius: 6, padding: '4px 8px', fontSize: 11 }}>
                  {u.is_blocked ? 'Debloke' : 'Bloke'}
                </button>
              </div>
              <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 6 }}>
                Plan: <b>{u.active_plan}</b> • Envite Peye: <b>{u.paid_referrals_count || 0}</b> • Plan 50 HTG: <b>{u.plan_50_count || 0}</b>
                {u.paid_referrals_count >= 10 && <span style={{ color: '#38BDF8', marginLeft: 8 }}>[10+ Envite]</span>}
                {u.plan_50_count >= 25 && <span style={{ color: '#22C55E', marginLeft: 8 }}>[VIP 25+ Plan 50]</span>}
              </div>
            </div>
          ))}
        </div>
      )}
      {adminTab === 'config' && (
        <div style={{ background: '#111827', border: '1px solid #1E293B', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 12, color: '#94A3B8' }}>Nimewo MonCash Ou</div>
          <input value={settings.moncash_number || ''} onChange={e => setSettings({ ...settings, moncash_number: e.target.value })}
            style={{ width: '100%', padding: 10, margin: '6px 0 12px', borderRadius: 8, border: '1px solid #334155', background: '#090D16', color: '#fff', boxSizing: 'border-box' }} />
          <div style={{ fontSize: 12, color: '#94A3B8' }}>Nimewo Natcash Ou</div>

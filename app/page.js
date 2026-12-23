'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export default function HomePage() {
  const [user, setUser] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [refCode, setRefCode] = useState('');
  const [tab, setTab] = useState('lakay');
  const [tickets, setTickets] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [settings, setSettings] = useState({ moncash_number: '3700-0000', natcash_number: '4000-0000', whatsapp_vip_link: '' });
  const [selectedPlan, setSelectedPlan] = useState('PLAN_50');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) localStorage.setItem('fl_ref', ref);
    setRefCode(localStorage.getItem('fl_ref') || '');

    const savedPhone = localStorage.getItem('fl_phone');
    if (savedPhone) loginUser('', savedPhone);
    loadTickets();
  }, []);

  useEffect(() => {
    if (!user?.plan_expires_at) return;
    const iv = setInterval(() => {
      const diff = new Date(user.plan_expires_at) - new Date();
      if (diff <= 0) {
        setTimeLeft('');
        setUser(prev => ({ ...prev, active_plan: 'NONE' }));
      } else {
        const h = Math.floor(diff / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        setTimeLeft(`${h}h ${m}m`);
      }
    }, 10000);
    return () => clearInterval(iv);
  }, [user]);

  async function loadTickets() {
    const { data: tData } = await supabase
      .from('tickets')
      .select('*, ticket_matches(*)')
      .order('play_date', { ascending: false })
      .order('ticket_number', { ascending: true })
      .limit(35);
    setTickets(tData || []);

    const { data: sData } = await supabase.from('app_settings').select('*').eq('id', 1).maybeSingle();
    if (sData) setSettings(sData);
  }

  async function loginUser(uName, uPhone) {
    setLoading(true);
    const res = await fetch('/api/user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'auth', name: uName, phone: uPhone, ref: refCode })
    });
    const data = await res.json();
    setLoading(false);
    if (data.user) {
      localStorage.setItem('fl_phone', data.user.phone);
      setUser(data.user);
    } else if (data.error) {
      setMsg(data.error);
    }
  }

  async function handleUploadReceipt(e) {
    e.preventDefault();
    if (!file) return setMsg('Chwazi foto resi MonCash / Natcash ou anvan.');
    setLoading(true);
    setMsg('');
    const fd = new FormData();
    fd.append('receipt', file);
    fd.append('phone', user.phone);
    const res = await fetch('/api/payment', { method: 'POST', body: fd });
    const data = await res.json();
    setLoading(false);
    if (data.success) {
      setMsg(`Plan ${data.amount} HTG aktive avèk siksè!`);
      loginUser(user.name, user.phone);
      setTab('lakay');
    } else {
      setMsg(data.error || 'Erè nan verifikasyon resi a.');
    }
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const todayTickets = tickets.filter(t => t.play_date === todayStr);
  const pastTickets = tickets.filter(t => t.play_date !== todayStr);
  const finishedPast = pastTickets.filter(t => t.status !== 'PENDING');
  const winRate = finishedPast.length > 0
    ? Math.round((finishedPast.filter(t => t.status === 'WIN').length / finishedPast.length) * 100)
    : 0;

  const isPlanActive = user && user.active_plan !== 'NONE' && user.plan_expires_at && new Date(user.plan_expires_at) > new Date();
  const canViewTicket = (num) => {
    if (!isPlanActive) return false;
    if (user.active_plan === 'PLAN_25') return num <= 2;
    return true;
  };

  if (!user) {
    return (
      <div style={{ maxWidth: 420, margin: '40px auto', padding: 20 }}>
        <div style={{ background: '#111827', border: '1px solid #1E293B', borderRadius: 20, padding: 24 }}>
          <h2 style={{ color: '#22C55E', marginTop: 0 }}>FICH LAKAY AI</h2>
          <p style={{ color: '#94A3B8', fontSize: 14 }}>Kreye kont gratis ou nan 10 segonn pou w swiv 5 lis fich jounen an.</p>
          <input placeholder="Non oswa Ti Non Ou" value={name} onChange={e => setName(e.target.value)}
            style={{ width: '100%', padding: 12, marginBottom: 12, borderRadius: 10, border: '1px solid #334155', background: '#090D16', color: '#fff', boxSizing: 'border-box' }} />
          <input placeholder="Nimewo Telefòn (MonCash / Natcash)" value={phone} onChange={e => setPhone(e.target.value)}
            style={{ width: '100%', padding: 12, marginBottom: 16, borderRadius: 10, border: '1px solid #334155', background: '#090D16', color: '#fff', boxSizing: 'border-box' }} />
          {msg && <p style={{ color: '#EF4444', fontSize: 13 }}>{msg}</p>}
          <button onClick={() => loginUser(name, phone)} disabled={loading}
            style={{ width: '100%', padding: 14, borderRadius: 12, border: 'none', background: '#22C55E', color: '#052E16', fontWeight: 'bold', fontSize: 16 }}>
            {loading ? 'Ap konekte...' : 'Kreye Kont Mwen & Antre'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', padding: '14px 14px 90px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <strong style={{ fontSize: 18, color: '#22C55E' }}>FICH LAKAY AI</strong>
          <div style={{ fontSize: 12, color: '#94A3B8' }}>Bonjou, {user.name}</div>
        </div>
        {finishedPast.length > 0 && (
          <span style={{ background: '#052E16', color: '#22C55E', padding: '5px 10px', borderRadius: 99, fontSize: 12, fontWeight: 'bold' }}>
            {winRate}% WIN
          </span>
        )}
      </div>

      {isPlanActive ? (
        <div style={{ background: '#052E16', border: '1px solid #22C55E', padding: 12, borderRadius: 12, marginBottom: 14, fontSize: 13, color: '#86EFAC' }}>
          PLAN AKTIF ({user.active_plan}) • Ekspire nan {timeLeft || 'Minwi (00:00)'}
        </div>
      ) : (
        <div onClick={() => setTab('peman')} style={{ background: '#1E293B', border: '1px solid #F59E0B', padding: 12, borderRadius: 12, marginBottom: 14, fontSize: 13, cursor: 'pointer' }}>
          <strong style={{ color: '#FBBF24' }}>Plan Fèmen :</strong> Tape la pou w aktive <b>25 HTG (2 Fich)</b> oswa <b>50 HTG (5 Fich)</b> jiska minwi.
        </div>
      )}

      {tab === 'lakay' && !selectedTicket && (
        <div>
          {todayTickets.length === 0 && <p style={{ color: '#94A3B8', textAlign: 'center', padding: 30 }}>5 lis fich jodi a ap prepare...</p>}
          {todayTickets.map(t => {
            const unlocked = canViewTicket(t.ticket_number);
            return (
              <div key={t.id} onClick={() => unlocked ? setSelectedTicket(t) : setTab('peman')}
                style={{ background: '#111827', border: '1px solid #1E293B', borderRadius: 16, padding: 16, marginBottom: 12, cursor: 'pointer' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 16 }}>FICH #{t.ticket_number} ({t.ticket_matches?.length || 0} Matchs)</strong>
                  {t.status !== 'PENDING' ? (
                    <span style={{ background: t.status === 'WIN' ? '#052E16' : '#450A0A', color: t.status === 'WIN' ? '#22C55E' : '#EF4444', padding: '4px 10px', borderRadius: 8, fontSize: 12, fontWeight: 'bold' }}>
                      {t.status === 'WIN' ? 'FICHE PASE • WIN' : 'PA PASE • LOST'}
                    </span>
                  ) : (
                    <span style={{ color: unlocked ? '#22C55E' : '#F59E0B', fontSize: 13, fontWeight: 'bold' }}>
                      {unlocked ? 'Wè Ekip Yo →' : 'Fèmen (Debloke)'}
                    </span>
                  )}
                </div>
                <div style={{ marginTop: 8, fontSize: 13, color: '#94A3B8' }}>Cote Totale : <b style={{ color: '#FBBF24' }}>{t.total_odds}</b></div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'lakay' && selectedTicket && (
        <div>
          <button onClick={() => setSelectedTicket(null)} style={{ background: '#1E293B', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: 10, marginBottom: 12 }}>
            ← Tout 5 Fich Yo
          </button>
          <div style={{ background: '#111827', border: '1px solid #1E293B', borderRadius: 16, padding: 16 }}>
            <h3 style={{ marginTop: 0 }}>FICH #{selectedTicket.ticket_number} • Cote {selectedTicket.total_odds}</h3>
            {(selectedTicket.ticket_matches || []).map(m => (
              <div key={m.id} style={{ borderBottom: '1px solid #1E293B', padding: '10px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 11, color: '#64748B' }}>[{m.match_code}] {m.league_name}</div>
                  <div style={{ fontSize: 14, fontWeight: 'bold' }}>{m.home_team} - {m.away_team}</div>
                  <div style={{ fontSize: 13, color: '#38BDF8' }}>Pronostik : <b>{m.pick_label}</b> (Cote {m.odds})</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  {m.final_score && <div style={{ fontSize: 12, color: '#94A3B8' }}>{m.final_score}</div>}
                  <span style={{ fontSize: 12, fontWeight: 'bold', color: m.status === 'WIN' ? '#22C55E' : (m.status === 'LOST' ? '#EF4444' : '#94A3B8') }}>
                    {m.status === 'WIN' ? 'WIN' : (m.status === 'LOST' ? 'LOST' : 'An kou')}
                  </span>
                </div>

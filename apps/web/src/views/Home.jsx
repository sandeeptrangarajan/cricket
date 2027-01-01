import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { PlayerCard } from '../components/bits.jsx';
import Gallery from '../components/Gallery.jsx';

export default function Home({ session, invite, signIn, onEnter }) {
  const [name, setName] = useState(session?.user.username || '');
  const [form, setForm] = useState({ pool: 'quick', budget: 100, timerSeconds: 6, increment: 0.25, maxTeams: 8, isPublic: true, approval: false });
  const [joinCode, setJoinCode] = useState(invite || '');
  const [rooms, setRooms] = useState([]);
  const [stars, setStars] = useState([]);
  const [count, setCount] = useState({ full: '', ipl: '' });
  const [gallery, setGallery] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  useEffect(() => {
    const load = () => api('/api/rooms').then(setRooms).catch(() => {});
    load(); const t = setInterval(load, 8000);
    api('/api/players').then(p => { setCount({ full: p.length, ipl: p.filter(x => x.ipl).length }); setStars([...p].sort((a, b) => b.rating - a.rating)
      .filter((x, i, a) => a.findIndex(y => y.role === x.role) === i).slice(0, 3)); }).catch(() => {});
    return () => clearInterval(t);
  }, []);

  const run = async (fn) => {
    if (!name.trim()) { setError('Enter your name first.'); document.getElementById('name').focus(); return; }
    setError(''); setBusy(true);
    try { await fn(await signIn(name)); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  const join = (code) => run(async (s) => {
    await api(`/api/rooms/${code}`, { token: s.token });
    onEnter(code);
  });
  const create = () => run(async (s) => {
    const { code } = await api('/api/rooms', { method: 'POST', token: s.token, body: {
      ...form, budget: Number(form.budget), timerSeconds: Number(form.timerSeconds),
      increment: Number(form.increment), maxTeams: Number(form.maxTeams) } });
    onEnter(code);
  });

  return (
    <main className="home">
      <section className="hero">
        <h1>Global T20 Auction</h1>
        <p>Bid against your friends for {count.full} international and IPL cricketers. The strongest XI wins the night.</p>
        <div className="fan">{stars.map(p => <PlayerCard key={p.id} player={p} />)}</div>
        <button className="ghost" onClick={() => setGallery(true)}>See all players</button>
      </section>

      <section className="panel">
        <label htmlFor="name">Your name</label>
        <input id="name" value={name} maxLength={24} autoComplete="nickname" placeholder="What should others call you?" onChange={(e) => setName(e.target.value)} />
        {error && <p className="error" role="alert">{error}</p>}

        <form className="joinrow" onSubmit={(e) => { e.preventDefault(); if (joinCode.length === 6) join(joinCode); }}>
          <input aria-label="Room code" inputMode="numeric" placeholder="6-digit room code" value={joinCode} onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          <button className={invite ? 'primary' : ''} disabled={busy || joinCode.length !== 6}>Join room</button>
        </form>

        {rooms.length > 0 && (
          <div className="rooms">
            <h3>Open rooms</h3>
            {rooms.map(r => (
              <button key={r.code} className="roomrow" onClick={() => join(r.code)}>
                <b>{r.name}</b><span>{r.teams} of {r.maxTeams} teams</span>
              </button>
            ))}
          </div>
        )}

        <h2>Host a new auction</h2>
        <form onSubmit={(e) => { e.preventDefault(); create(); }}>
          <div className="fields">
            <label>Length
              <select value={form.pool} onChange={set('pool')}>
                <option value="quick">Quick, 30 players</option>
                <option value="standard">Standard, 60 players</option>
                <option value="large">Large, 120 players</option>
                <option value="ipl">IPL squads, {count.ipl} players</option>
                <option value="full">Everyone, {count.full} players</option>
              </select></label>
            <label>Purse per team (₹ Cr)
              <input type="number" min={50} max={120} value={form.budget} onChange={set('budget')} /></label>
            <label>Bidding timer
              <select value={form.timerSeconds} onChange={set('timerSeconds')}>
                {[6, 10, 15, 20].map(s => <option key={s} value={s}>{s} seconds</option>)}
              </select></label>
            <label>Bid step
              <select value={form.increment} onChange={set('increment')}>
                {[0.25, 0.5, 1].map(s => <option key={s} value={s}>₹{s} Cr</option>)}
              </select></label>
            <label>Most teams
              <select value={form.maxTeams} onChange={set('maxTeams')}>
                {[2, 4, 6, 8, 10].map(s => <option key={s} value={s}>{s}</option>)}
              </select></label>
          </div>
          <label className="check"><input type="checkbox" checked={form.isPublic} onChange={set('isPublic')} /> List under open rooms</label>
          <label className="check"><input type="checkbox" checked={form.approval} onChange={set('approval')} /> I approve each player who joins</label>
          <button className="primary wide" disabled={busy}>{busy ? 'Working…' : 'Create room'}</button>
        </form>
      </section>
      {gallery && <Gallery onClose={() => setGallery(false)} />}
    </main>
  );
}

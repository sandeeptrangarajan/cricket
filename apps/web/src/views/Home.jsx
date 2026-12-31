import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Home({ session, onEnter }) {
  const [form, setForm] = useState({ name: '', budget: 100, timerSeconds: 20, increment: 0.25, maxTeams: 8, isPublic: true });
  const [joinCode, setJoinCode] = useState('');
  const [publicRooms, setPublicRooms] = useState([]);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  useEffect(() => { api('/api/rooms').then(setPublicRooms).catch(() => {}); }, []);

  const create = async (e) => {
    e.preventDefault(); setError('');
    try {
      const { code } = await api('/api/rooms', { method: 'POST', token: session.token, body: {
        ...form, budget: Number(form.budget), timerSeconds: Number(form.timerSeconds),
        increment: Number(form.increment), maxTeams: Number(form.maxTeams) } });
      onEnter(code);
    } catch (err) { setError(err.message); }
  };

  const join = async (e) => {
    e.preventDefault(); setError('');
    try { await api('/api/rooms/' + joinCode, { token: session.token }); onEnter(joinCode); }
    catch (err) { setError(err.message); }
  };

  return (
    <main className="grid2">
      <form className="card" onSubmit={create}>
        <h2>Host an auction</h2>
        <label>Auction name<input required value={form.name} onChange={set('name')} /></label>
        <label>Team budget (₹ Cr, 50–120)
          <input type="number" min={50} max={120} step={1} value={form.budget} onChange={set('budget')} /></label>
        <label>Bidding timer
          <select value={form.timerSeconds} onChange={set('timerSeconds')}>
            {[10, 15, 20, 30, 45, 60].map(s => <option key={s} value={s}>{s} seconds</option>)}
          </select></label>
        <label>Minimum increment (₹ Cr)
          <select value={form.increment} onChange={set('increment')}>
            {[0.1, 0.25, 0.5, 1].map(s => <option key={s} value={s}>₹{s} Cr</option>)}
          </select></label>
        <label>Maximum teams (2–20)
          <input type="number" min={2} max={20} value={form.maxTeams} onChange={set('maxTeams')} /></label>
        <label className="check"><input type="checkbox" checked={form.isPublic} onChange={set('isPublic')} /> Public room</label>
        <button className="primary" type="submit">Create room</button>
      </form>

      <div className="stack">
        <form className="card" onSubmit={join}>
          <h2>Join with room code</h2>
          <input placeholder="6-digit code" maxLength={6} value={joinCode} onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, ''))} />
          <button className="primary" type="submit" disabled={joinCode.length !== 6}>Join</button>
        </form>
        <div className="card">
          <h2>Public rooms</h2>
          {publicRooms.length === 0 && <p className="muted">No public rooms right now.</p>}
          {publicRooms.map(r => (
            <button key={r.code} className="roomrow" onClick={() => onEnter(r.code)}>
              <span>{r.name}</span><span className="muted">{r.code} · {r.teams}/{r.maxTeams} teams · {r.status}</span>
            </button>
          ))}
        </div>
      </div>
      {error && <div className="error span2">{error}</div>}
    </main>
  );
}

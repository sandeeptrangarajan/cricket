import React, { useEffect, useState } from 'react';
import { API } from '../api.js';

const when = (t) => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const saved = () => { try { return sessionStorage.getItem('t20admin') || ''; } catch { return ''; } };

export default function Admin() {
  const [key, setKey] = useState(saved);
  const [typed, setTyped] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!key) return;
    let live = true;
    const load = async () => {
      try {
        const res = await fetch(API + '/api/admin/stats', { headers: { 'x-admin-key': key } });
        const body = await res.json();
        if (!live) return;
        if (!res.ok) {
          setError(body.error);
          if (res.status === 401) { setKey(''); setData(null); }
          return;
        }
        setData(body); setError('');
        try { sessionStorage.setItem('t20admin', key); } catch { /* private mode */ }
      } catch { if (live) setError('Cannot reach the server. Retrying.'); }
    };
    load(); const timer = setInterval(load, 10000);
    return () => { live = false; clearInterval(timer); };
  }, [key]);

  if (!data) return (
    <main className="intro">
      <h2>Admin</h2>
      <form className="joinrow" onSubmit={(e) => { e.preventDefault(); setError(''); setKey(typed.trim()); }}>
        <input type="password" aria-label="Admin password" placeholder="Admin password" autoComplete="current-password" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button className="primary">Open</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </main>
  );

  return (
    <main className="room admin">
      <h1>Admin</h1>
      <p className="muted">{data.saved ? 'Saved entries since' : 'Not saved yet. Counted since the server last started,'} {when(data.since)}. Refreshes every 10 seconds.</p>
      {data.problem && <p className="error">{data.problem}</p>}
      {error && <p className="error">{error}</p>}
      <div className="totals">
        {[['Online in rooms', data.online.length], ['Players entered', data.total], ['Active rooms', data.rooms.length]].map(([label, n]) => (
          <div className="box" key={label}><strong>{n}</strong><span>{label}</span></div>
        ))}
      </div>
      <section className="box">
        <h3>Rooms</h3>
        {!data.rooms.length && <p className="muted">No rooms yet.</p>}
        {data.rooms.map(r => (
          <p key={r.code}><b>{r.name}</b> ({r.code}), {r.status}. Online: {r.online.join(', ') || 'nobody'}. Teams: {r.teams.join(', ') || 'none'}.</p>
        ))}
      </section>
      <section className="box">
        <h3>Players</h3>
        {!data.players.length && <p className="muted">Nobody has entered yet.</p>}
        {data.players.length > 0 && (
          <div className="scroll"><table>
            <thead><tr><th>Name</th><th>First entry</th><th>Last seen</th></tr></thead>
            <tbody>{data.players.map(p => <tr key={p.id}><td>{p.name}</td><td>{when(p.first)}</td><td>{when(p.last)}</td></tr>)}</tbody>
          </table></div>
        )}
      </section>
    </main>
  );
}

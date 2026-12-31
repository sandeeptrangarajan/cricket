import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, API, fmt } from '../api.js';

export default function Room({ code, session, onLeave }) {
  const [state, setState] = useState(null);
  const [conn, setConn] = useState('connecting');
  const [toast, setToast] = useState('');
  const [teamName, setTeamName] = useState('');
  const [chatText, setChatText] = useState('');
  const [bidText, setBidText] = useState('');
  const [result, setResult] = useState(null);
  const [now, setNow] = useState(Date.now());
  const sockRef = useRef(null);

  useEffect(() => {
    const s = io(API, { auth: { token: session.token }, transports: ['websocket'], reconnection: true });
    sockRef.current = s;
    s.on('connect', () => { setConn('live'); s.emit('join_room', { code }); });
    s.on('disconnect', () => setConn('reconnecting'));
    s.on('state', setState);
    s.on('chat', (m) => setState(prev => prev && { ...prev, chat: [...prev.chat, m].slice(-100) }));
    s.on('bid_accepted', ({ teamName, amount }) => flash(`${teamName} bid ${fmt(amount)}`));
    s.on('block_result', (r) => { setResult(r); setTimeout(() => setResult(null), 2400); });
    s.on('error_msg', (e) => flash(e.message));
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => { clearInterval(t); s.disconnect(); };
  }, [code, session.token]);

  const flash = (m) => { setToast(m); setTimeout(() => setToast(''), 2600); };
  const emit = (ev, data) => sockRef.current.emit(ev, data);

  if (!state) return <div className="center muted">Connecting to room {code}…</div>;

  const me = state.teams.find(t => t.isMine);
  const mePart = state.participants.find(p => p.id === session.user.id);
  const cur = state.current;
  const remaining = cur ? Math.max(0, cur.endsAt - now) : 0;
  const secs = Math.ceil(remaining / 1000);
  const minBid = cur ? (cur.bidderId ? cur.bid + state.config.increment : cur.base) : 0;
  const highest = cur && state.teams.find(t => t.id === cur.bidderId);

  return (
    <main className="room">
      <div className={`conn ${conn}`}>● {conn === 'live' ? 'Connected' : 'Reconnecting…'}</div>
      {toast && <div className="toast">{toast}</div>}
      <section className="hero card">
        <div>
          <div className="muted">Room {state.code} · {state.status.toUpperCase()}</div>
          <h2>{state.name}</h2>
          <div className="muted">Budget {fmt(state.config.budget)} · Timer {state.config.timerSeconds}s · Increment {fmt(state.config.increment)} · Squad {state.config.squadMin}–{state.config.squadMax}</div>
        </div>
        {state.isHost && <span className="badge gold">HOST</span>}
      </section>

      {state.status === 'lobby' && (
        <section className="grid2">
          <div className="card">
            <h3>Lobby · {state.teams.length}/{state.config.maxTeams} teams</h3>
            {state.isHost && state.participants.map(p => (
              <div key={p.id} className="row">
                <span>{p.username} {p.online ? '🟢' : '⚪'}</span>
                <span>
                  {p.approved ? <span className="badge">Approved</span> :
                    <button className="small" onClick={() => emit('approve', { userId: p.id })}>Approve</button>}
                  {p.id !== session.user.id && <button className="small danger" onClick={() => emit('remove_participant', { userId: p.id })}>Remove</button>}
                </span>
              </div>
            ))}
            {!state.isHost && mePart && !mePart.approved && <p className="muted">Waiting for host approval…</p>}
            {state.isHost && <button className="primary" disabled={state.teams.length < 2} onClick={() => emit('start')}>Start auction</button>}
            {state.isHost && state.teams.length < 2 && <p className="muted">At least 2 teams needed to start.</p>}
          </div>
          <div className="card">
            <h3>Teams</h3>
            {state.teams.map(t => <div key={t.id} className="row"><span>{t.name}</span><span className="muted">{fmt(t.purse)}</span></div>)}
            {mePart?.approved && !me && (
              <form onSubmit={(e) => { e.preventDefault(); emit('claim_team', { name: teamName }); }}>
                <input placeholder="Your franchise name" value={teamName} onChange={(e) => setTeamName(e.target.value)} maxLength={40} />
                <button className="primary" type="submit">Create my franchise</button>
              </form>
            )}
          </div>
        </section>
      )}

      {(state.status === 'live' || state.status === 'paused') && (
        <section className="auction">
          <div className="card block">
            {result && <div className={`stamp ${result.type}`}>{result.type === 'sold' ? `SOLD · ${fmt(result.price)}` : 'UNSOLD'}</div>}
            {cur ? (
              <>
                <div className="pname">{cur.player.name}</div>
                <div className="muted">{cur.player.country} · {cur.player.role} · {cur.player.overseas ? 'Overseas' : 'Domestic'}</div>
                {cur.player.sample && <div className="badge warn">SAMPLE DATA</div>}
                <div className="stats">
                  <div><span>Base</span><b>{fmt(cur.base)}</b></div>
                  <div><span>Current</span><b className="gold">{cur.bidderId ? fmt(cur.bid) : '—'}</b></div>
                  <div><span>Highest</span><b className={highest ? 'hl' : ''}>{highest ? highest.name : '—'}</b></div>
                  <div><span>Time</span><b className={secs <= 5 ? 'danger-t' : ''}>{state.status === 'paused' ? 'PAUSED' : secs + 's'}</b></div>
                </div>
              </>
            ) : <div className="muted">Between players…</div>}
          </div>

          <div className="card">
            <h3>Your bid</h3>
            {me ? (
              <>
                <div className="muted">Purse {fmt(me.purse)} · Squad {me.count}</div>
                <div className="bidrow">
                  <button className="primary" disabled={!cur || state.status !== 'live'} onClick={() => emit('bid', { amount: minBid })}>
                    Bid {cur ? fmt(minBid) : ''}
                  </button>
                </div>
                <form className="bidrow" onSubmit={(e) => { e.preventDefault(); emit('bid', { amount: Number(bidText) }); setBidText(''); }}>
                  <input type="number" step="0.05" min={minBid} placeholder={`min ${minBid.toFixed(2)}`} value={bidText} onChange={(e) => setBidText(e.target.value)} />
                  <button type="submit" disabled={!cur || state.status !== 'live'}>Custom bid</button>
                </form>
              </>
            ) : <p className="muted">You are spectating. Create a franchise in the lobby to bid.</p>}
          </div>

          {state.isHost && (
            <div className="card host">
              <h3>Host controls</h3>
              <div className="btnrow">
                {state.status === 'live'
                  ? <button onClick={() => emit('pause')}>Pause</button>
                  : <button onClick={() => emit('resume')}>Resume</button>}
                <button onClick={() => emit('skip')}>Skip</button>
                <button onClick={() => emit('mark_sold')}>Mark sold</button>
                <button onClick={() => emit('mark_unsold')}>Mark unsold</button>
                <button onClick={() => emit('reauction')}>Re-auction unsold</button>
                <button className="danger" onClick={() => confirm('End the auction?') && emit('end')}>End auction</button>
              </div>
            </div>
          )}
        </section>
      )}

      {state.status === 'finished' && state.summary && (
        <section className="card">
          <h2>Results</h2>
          <div className="stats">
            <div><span>Sold</span><b>{state.summary.sold}</b></div>
            <div><span>Unsold</span><b>{state.summary.unsold}</b></div>
            <div><span>Total spend</span><b>{fmt(state.summary.total)}</b></div>
            <div><span>Highest</span><b>{state.summary.highest ? fmt(state.summary.highest.price) : '—'}</b></div>
          </div>
          <table>
            <thead><tr><th>Team</th><th>Players</th><th>Spent</th><th>Remaining</th></tr></thead>
            <tbody>{state.summary.teams.map(t => (
              <tr key={t.id}><td>{t.name}</td><td>{t.count}</td><td>{fmt(t.spent)}</td><td>{fmt(t.purse)}</td></tr>
            ))}</tbody>
          </table>
        </section>
      )}

      <section className="grid2">
        <div className="card">
          <h3>Squads</h3>
          {state.teams.map(t => (
            <div key={t.id} className="squad">
              <div className="row"><b>{t.name}</b><span className="muted">{t.count} players · {fmt(t.purse)} left</span></div>
              <div className="meter"><div style={{ width: `${((state.config.budget - t.purse) / state.config.budget) * 100}%` }} /></div>
              {t.squad.map((p, i) => <div key={i} className="row small-t"><span>{p.name} <span className="muted">{p.role}</span></span><span>{fmt(p.price)}</span></div>)}
            </div>
          ))}
        </div>
        <div className="card chat">
          <h3>Room chat</h3>
          <div className="chatlog">
            {state.chat.map((m, i) => <div key={i}><b>{m.from}:</b> {m.text}</div>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if (chatText.trim()) { emit('chat', { text: chatText }); setChatText(''); } }}>
            <input placeholder="Message…" value={chatText} onChange={(e) => setChatText(e.target.value)} maxLength={300} />
            <button type="submit">Send</button>
          </form>
        </div>
      </section>

      <button className="link" onClick={onLeave}>← Back to home</button>
    </main>
  );
}

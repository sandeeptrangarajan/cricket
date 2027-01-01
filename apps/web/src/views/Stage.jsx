import React, { useEffect, useRef, useState } from 'react';
import { fmt } from '../api.js';
import Portrait from '../components/Portrait.jsx';
import { Crest, PlayerCard } from '../components/bits.jsx';
import Chat from './Chat.jsx';

export default function Stage({ state, emit, offset, play }) {
  const [now, setNow] = useState(Date.now());
  const [open, setOpen] = useState(null);
  const beeped = useRef(0);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(t); }, []);

  const cur = state.current;
  if (!cur) return null;
  const me = state.teams.find(t => t.isMine);
  const leader = state.teams.find(t => t.id === cur.bidderId);
  const serverNow = now + offset.current;
  const paused = state.status === 'paused';
  const breakLeft = paused ? 0 : cur.opensAt - serverNow;
  const total = state.config.timerSeconds * 1000;
  const left = Math.min(total, Math.max(0, paused ? cur.remainingMs : cur.endsAt - serverNow));
  const secs = Math.ceil(left / 1000);
  if (!paused && breakLeft <= 0 && secs <= 3 && secs > 0 && beeped.current !== secs) { beeped.current = secs; play('tick'); }
  if (secs > 3) beeped.current = 0;

  const step = state.config.increment;
  const min = cur.bidderId ? cur.bid + step : cur.base;
  const overseas = me ? me.squad.filter(p => p.overseas).length : 0;
  const indians = me ? me.squad.length - overseas : 0;
  const blocked = !me ? '' : me.squad.length >= state.config.squadMax ? 'Your squad is full'
    : cur.player.overseas && overseas >= state.config.overseasMax ? `You already have ${overseas} overseas players`
    : !cur.player.overseas && indians >= state.config.indianMax ? `You already have ${indians} Indian players`
    : min > me.purse ? 'Not enough purse for this bid' : leader?.isMine ? 'You are leading' : '';
  const canBid = me && !paused && breakLeft <= 0 && !blocked;
  const bid = (amount) => emit('bid', { amount: Math.round(amount * 100) / 100 });
  const res = state.lastResult;
  const showResult = res && breakLeft > 0;
  const winner = showResult && state.teams.find(t => t.id === res.teamId);

  return (
    <>
      <div className="stage">
        <section className="box action">
          <h2 className="pname">{cur.player.name}</h2>
          <p className="muted">{cur.player.role}, {cur.player.country}{cur.player.overseas ? ' (overseas)' : ''}{cur.player.ipl ? `, IPL: ${cur.player.ipl}` : ''}</p>
          <div className="lot" key={cur.player.id}>
            <Portrait player={cur.player} />
          </div>

          <div className="price">
            <div>
              <span className="leader">{leader ? <><Crest team={leader} size={28} /> <b>{leader.name}</b> {leader.isMine ? '(you) ' : ''}leading</> : 'No bids yet'}</span>
              <strong key={cur.bid}>{fmt(leader ? cur.bid : cur.base)}</strong>
              {!leader && <small>Base price</small>}
            </div>
            <div className={`clock ${secs <= 3 && !paused ? 'hot' : ''}`} style={{ '--p': left / total }} role="timer">
              <span className={paused || breakLeft > 0 ? 'word' : ''}>{paused ? 'Paused' : breakLeft > 0 ? 'Ready' : secs}</span>
            </div>
          </div>

          {me ? (
            <div className="bids">
              <button className="bidmain" disabled={!canBid} onClick={() => bid(min)}>Bid {fmt(min)}</button>
              <button disabled={!canBid || min + step * 3 > me.purse} onClick={() => bid(min + step * 3)}>Jump to {fmt(min + step * 3)}</button>
              <p className="quota">Squad {me.squad.length}/{state.config.squadMax}, Indian {indians}/{state.config.indianMax}, overseas {overseas}/{state.config.overseasMax}</p>
              <p className="muted">{blocked || `You have ${fmt(me.purse)}.`}</p>
            </div>
          ) : <p className="muted">You're watching this auction.</p>}

          {state.isHost && (
            <div className="hostbar">
              <button onClick={() => emit(paused ? 'resume' : 'pause')}>{paused ? 'Resume' : 'Pause'}</button>
              <button disabled={paused} onClick={() => emit('skip')}>Skip for now</button>
              <button disabled={paused || !leader} onClick={() => emit('mark_sold')}>Sell now</button>
              <button disabled={paused} onClick={() => emit('mark_unsold')}>Mark unsold</button>
              <button className="danger" onClick={() => confirm('End the auction and show results?') && emit('end')}>End auction</button>
            </div>
          )}
        </section>

        <div className="side">
          <section className="box purses">
            <h3>Purses</h3>
            <ul className="teamlist">
              {state.teams.map(t => (
                <li key={t.id} className={t.id === cur.bidderId ? 'leading' : ''}>
                  <button className="teamrow" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)}>
                    <Crest team={t} size={34} />
                    <span><b>{t.name}</b><small>{t.squad.length}/{state.config.squadMax}, overseas {t.squad.filter(p => p.overseas).length}/{state.config.overseasMax}{t.online ? '' : ', away'}</small></span>
                    <em>{fmt(t.purse)}</em>
                  </button>
                  <div className="meter"><i style={{ width: `${(t.purse / state.config.budget) * 100}%`, background: t.colour }} /></div>
                </li>
              ))}
            </ul>
            <p className="muted">{state.queueLength} players still to come{state.secondRound ? ' in the second chance round' : ''}.</p>
          </section>
          <Chat state={state} emit={emit} />
        </div>

        {showResult && (
          <div className={`result ${res.type}`} role="status">
            <Portrait player={res.player} />
            <div>
              <strong>{res.type === 'sold' ? 'Sold' : 'Unsold'}</strong>
              <b>{res.player.name}</b>
              {winner && <span><Crest team={winner} size={28} /> {winner.name}, {fmt(res.price)}</span>}
            </div>
          </div>
        )}
      </div>

      <div className="below">
        <section className="box">
          {(() => {
            const team = state.teams.find(t => t.id === open) || me || state.teams[0];
            return team && (
              <>
                <h3>{team.name} squad</h3>
                {!team.squad.length && <p className="muted">No players yet.</p>}
                <div className="gallery small">{team.squad.map(p => <PlayerCard key={p.id} player={p} price={p.price} />)}</div>
              </>
            );
          })()}
        </section>
      </div>
    </>
  );
}

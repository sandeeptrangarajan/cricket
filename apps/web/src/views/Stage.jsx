import React, { useEffect, useRef, useState } from 'react';
import { fmt } from '../api.js';
import Portrait from '../components/Portrait.jsx';
import { Crest, PlayerCard } from '../components/bits.jsx';
import Chat from './Chat.jsx';

const LABELS = { matches: 'Matches', runs: 'Runs', strikeRate: 'Strike rate', wickets: 'Wickets', economy: 'Economy' };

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
  const blocked = !me ? '' : me.squad.length >= state.config.squadMax ? 'Your squad is full'
    : cur.player.overseas && overseas >= state.config.overseasMax ? 'You have no overseas places left'
      : min > me.purse ? 'Not enough purse for this bid' : leader?.isMine ? 'You hold the highest bid' : '';
  const canBid = me && !paused && breakLeft <= 0 && !blocked;
  const bid = (amount) => emit('bid', { amount: Math.round(amount * 100) / 100 });
  const res = state.lastResult;
  const showResult = res && breakLeft > 0;
  const winner = showResult && state.teams.find(t => t.id === res.teamId);

  return (
    <>
      <div className="stage">
        <div className="lot" key={cur.player.id}>
          <Portrait player={cur.player} />
          <span className="rating">{cur.player.rating}</span>
        </div>

        <section className="box action">
          <h2 className="pname">{cur.player.name}</h2>
          <p className="muted">{cur.player.role} from {cur.player.country}{cur.player.overseas ? ' (overseas)' : ''}</p>
          <dl className="stats">
            {Object.entries(cur.player.stats || {}).map(([k, v]) => <div key={k}><dt>{LABELS[k] || k}</dt><dd>{v}</dd></div>)}
          </dl>

          <div className="price">
            <div>
              <small>{leader ? 'Highest bid' : 'Base price'}</small>
              <strong key={cur.bid}>{fmt(leader ? cur.bid : cur.base)}</strong>
              <span className="leader">{leader ? <><Crest team={leader} size={28} /> {leader.name}</> : 'No bids yet'}</span>
            </div>
            <div className={`clock ${secs <= 5 && !paused ? 'hot' : ''}`} style={{ '--p': left / total }} role="timer">
              <span className={paused || breakLeft > 0 ? 'word' : ''}>{paused ? 'Paused' : breakLeft > 0 ? 'Ready' : secs}</span>
            </div>
          </div>
          <div className="timebar"><i style={{ width: `${(left / total) * 100}%` }} /></div>

          {me ? (
            <div className="bids">
              <button className="bidmain" disabled={!canBid} onClick={() => bid(min)}>Bid {fmt(min)}</button>
              <button disabled={!canBid || min + step * 3 > me.purse} onClick={() => bid(min + step * 3)}>Jump to {fmt(min + step * 3)}</button>
              <p className="muted">{blocked || `You have ${fmt(me.purse)}, $squad size {me.squad.length}, ${overseas} overseas.`}</p>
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

        <section className="box purses">
          <h3>Purses</h3>
          <ul className="teamlist">
            {state.teams.map(t => (
              <li key={t.id} className={t.id === cur.bidderId ? 'leading' : ''}>
                <button className="teamrow" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)}>
                  <Crest team={t} size={34} />
                  <span><b>{t.name}</b><small>{t.squad.length} {t.squad.length === 1 ? 'player' : 'players'}{t.online ? '' : ', away'}</small></span>
                  <em>{fmt(t.purse)}</em>
                </button>
                <div className="meter"><i style={{ width: `${(t.purse / state.config.budget) * 100}%`, background: t.colour }} /></div>
              </li>
            ))}
          </ul>
          <p className="muted">{state.queueLength} players still to come{state.secondRound ? ' in the second chance round' : ''}.</p>
        </section>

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
        <Chat state={state} emit={emit} />
      </div>
    </>
  );
}

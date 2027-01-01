import React from 'react';
import { fmt } from '../api.js';
import { Crest, PlayerCard } from '../components/bits.jsx';
import XIPicker from './XIPicker.jsx';
import Chat from './Chat.jsx';

export default function Results({ state, emit }) {
  const table = state.summary?.teams || []; // only the host receives this
  const { mine: saved, waiting } = state.xi;
  const complete = waiting.length === 0;
  const full = (id) => state.teams.find(t => t.id === id);
  const mine = state.teams.find(t => t.isMine);
  const win = table[0];
  return (
    <div className="results">
      {!complete && mine && mine.squad.length > 0 && (
        <XIPicker team={mine} maxOverseas={state.config.xiOverseas} saved={saved} emit={emit} />
      )}
      {!complete && (
        <section className="box">
          <h3>Waiting for playing XIs</h3>
          <p className="muted">{waiting.join(', ')}</p>
          {state.isHost && <button onClick={() => confirm('Pick the remaining XIs automatically and show results?') && emit('auto_xi')}>Finish for everyone</button>}
        </section>
      )}
      {complete && !state.isHost && (
        <section className="winner">
          <h2>All playing XIs are in</h2>
          <p>The host has the final results.</p>
        </section>
      )}
      {complete && state.isHost && win && (
        <>
          <section className="winner">
            <Crest team={full(win.id)} size={96} />
            <h2>{win.name} is the best team</h2>
            <p>{win.score} points</p>
            <button className="primary" onClick={() => emit('rematch')}>Play again with these teams</button>
          </section>
          <section className="box">
            <h3>Team rankings</h3>
            <ol className="ranking">
              {table.map((t, i) => (
                <li key={t.id} className="standing">
                  <b className="place">{i + 1}</b>
                  <Crest team={full(t.id)} />
                  <span><b>{t.name}</b></span>
                  <em>{t.score} points</em>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}

      {complete && state.isHost && table.map((t, i) => {
        const squad = full(t.id).squad;
        const xi = squad.filter(p => t.xi.includes(p.id));
        const bench = squad.filter(p => !t.xi.includes(p.id));
        return (
          <section className="box" key={t.id}>
            <header className="standing">
              <b className="place">{i + 1}</b>
              <Crest team={full(t.id)} />
              <span><b>{t.name}</b><small>{t.count} players, {fmt(t.spent)} spent</small></span>
              <em>{t.score} points</em>
            </header>
            <h3>Playing XI</h3>
            <div className="gallery small">{xi.map(p => <PlayerCard key={p.id} player={p} price={p.price} />)}</div>
            {bench.length > 0 && <>
              <h3 className="benchhead">Bench</h3>
              <div className="gallery small">{bench.map(p => <PlayerCard key={p.id} player={p} price={p.price} inXI={false} />)}</div>
            </>}
          </section>
        );
      })}
      <Chat state={state} emit={emit} />
    </div>
  );
}

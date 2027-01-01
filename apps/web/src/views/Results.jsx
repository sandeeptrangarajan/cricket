import React from 'react';
import { fmt } from '../api.js';
import { Crest, PlayerCard } from '../components/bits.jsx';
import XIPicker from './XIPicker.jsx';
import Chat from './Chat.jsx';

export default function Results({ state, emit }) {
  const { teams: table, complete } = state.summary;
  const full = (id) => state.teams.find(t => t.id === id);
  const mine = state.teams.find(t => t.isMine);
  const win = table[0];
  const waiting = table.filter(t => t.score === null);
  return (
    <div className="results">
      {complete && win ? (
        <section className="winner">
          <Crest team={full(win.id)} size={96} />
          <h2>{win.name} win the auction</h2>
          <p>Team score {win.score}</p>
          {state.isHost && <button className="primary" onClick={() => emit('rematch')}>Play again with these teams</button>}
        </section>
      ) : (
        <>
          {mine && mine.squad.length > 0 && (
            <XIPicker team={mine} maxOverseas={state.config.xiOverseas} saved={table.find(t => t.id === mine.id)?.xi || []} emit={emit} />
          )}
          <section className="box">
            <h3>Waiting for playing XIs</h3>
            <p className="muted">{waiting.map(t => t.name).join(', ')}</p>
            {state.isHost && <button onClick={() => confirm('Pick the remaining XIs automatically and show results?') && emit('auto_xi')}>Finish for everyone</button>}
          </section>
        </>
      )}

      {complete && table.map((t, i) => {
        const squad = full(t.id).squad;
        const xi = squad.filter(p => t.xi.includes(p.id));
        const bench = squad.filter(p => !t.xi.includes(p.id));
        return (
          <section className="box" key={t.id}>
            <header className="standing">
              <b className="place">{i + 1}</b>
              <Crest team={full(t.id)} />
              <span><b>{t.name}</b><small>{t.count} players, {fmt(t.spent)} spent</small></span>
              <em>{t.score}</em>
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

import React from 'react';
import { fmt } from '../api.js';
import { Crest, PlayerCard } from '../components/bits.jsx';
import Chat from './Chat.jsx';

export default function Results({ state, emit }) {
  const table = state.summary.teams;
  const full = (id) => state.teams.find(t => t.id === id);
  const win = table[0];
  return (
    <div className="results">
      {win && (
        <section className="winner">
          <Crest team={full(win.id)} size={96} />
          <h2>{win.name} win the auction</h2>
          <p>Squad score {win.score}</p>
          {state.isHost && <button className="primary" onClick={() => emit('rematch')}>Play again with these teams</button>}
        </section>
      )}
      <p className="muted">The score adds the ratings of your best XI (at most 4 overseas), plus 25 for a wicketkeeper and 25 for five bowling options. Faded cards are outside the XI.</p>
      {table.map((t, i) => (
        <section className="box" key={t.id}>
          <header className="standing">
            <b className="place">{i + 1}</b>
            <Crest team={full(t.id)} />
            <span><b>{t.name}</b><small>{t.count} {t.count === 1 ? 'player' : 'players'}, {fmt(t.spent)} spent</small></span>
            <em>{t.score}</em>
          </header>
          <div className="gallery small">
            {[...full(t.id).squad].sort((a, b) => b.rating - a.rating).map(p => <PlayerCard key={p.id} player={p} price={p.price} inXI={t.xi.includes(p.id)} />)}
          </div>
        </section>
      ))}
      <Chat state={state} emit={emit} />
    </div>
  );
}

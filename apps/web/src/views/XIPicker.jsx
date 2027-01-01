import React, { useState } from 'react';
import Portrait from '../components/Portrait.jsx';

const ORDER = ['Wicketkeeper', 'Batter', 'All-rounder', 'Bowler'];

export default function XIPicker({ team, maxOverseas, saved, emit }) {
  const [picked, setPicked] = useState(saved);
  const squad = [...team.squad].sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role) || a.name.localeCompare(b.name));
  const abroad = squad.filter(p => p.overseas).length;
  const size = Math.min(11, squad.length - abroad + Math.min(abroad, maxOverseas));
  const chosen = squad.filter(p => picked.includes(p.id));
  const overseas = chosen.filter(p => p.overseas).length;
  const keeper = chosen.some(p => p.role === 'Wicketkeeper');
  const bowling = chosen.filter(p => p.role === 'Bowler' || p.role === 'All-rounder').length;
  const unchanged = saved.length === picked.length && saved.every(id => picked.includes(id));
  const toggle = (id) => setPicked(picked.includes(id) ? picked.filter(x => x !== id) : [...picked, id]);

  return (
    <section className="box picker">
      <h2>Pick your playing {size}</h2>
      <p className="muted">At most {maxOverseas} overseas players. A wicketkeeper and five bowling options (bowlers or all-rounders) earn a bonus.</p>
      <div className="picks">
        {squad.map(p => {
          const on = picked.includes(p.id);
          const full = !on && (chosen.length >= size || (p.overseas && overseas >= maxOverseas));
          return (
            <button key={p.id} className="pick" aria-pressed={on} disabled={full} onClick={() => toggle(p.id)}>
              <Portrait player={p} />
              <b>{p.name}</b>
              <span>{p.role}</span>
              <span>{p.overseas ? `Overseas, ${p.country}` : 'India'}</span>
            </button>
          );
        })}
      </div>
      <div className="pickbar">
        <span>{chosen.length}/{size} picked, overseas {overseas}/{maxOverseas}, {keeper ? 'keeper in' : 'no keeper'}, {bowling} bowling options</span>
        <button className="primary" disabled={chosen.length !== size || (saved.length > 0 && unchanged)} onClick={() => emit('set_xi', { ids: picked })}>
          {saved.length && unchanged ? 'Saved' : 'Confirm XI'}
        </button>
      </div>
    </section>
  );
}

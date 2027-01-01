import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { PlayerCard } from './bits.jsx';

const ROLES = ['All', 'Batter', 'Wicketkeeper', 'All-rounder', 'Fast bowler', 'Spin bowler'];

export default function Gallery({ onClose }) {
  const [players, setPlayers] = useState(null);
  const [role, setRole] = useState('All');
  const [error, setError] = useState('');
  useEffect(() => { api('/api/players').then(setPlayers).catch(e => setError(e.message)); }, []);
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc); document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [onClose]);
  const list = (players || []).filter(p => role === 'All' || p.role === role).sort((a, b) => b.rating - a.rating);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Player pool">
      <div className="overlay-head">
        <h2>Player pool</h2>
        <button onClick={onClose}>Close</button>
      </div>
      <p className="muted">Names, countries and roles are from the 2026 T20 World Cup squads. Points and base prices are game values, not real statistics.</p>
      <div className="chips">{ROLES.map(r => <button key={r} className={r === role ? 'on' : ''} onClick={() => setRole(r)}>{r}</button>)}</div>
      {error && <p className="error">{error}</p>}
      {!players && !error && <p className="muted">Loading players…</p>}
      <div className="gallery">{list.map(p => <PlayerCard key={p.id} player={p} />)}</div>
    </div>
  );
}

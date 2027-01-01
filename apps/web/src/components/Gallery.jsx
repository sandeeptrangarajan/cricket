import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { PlayerCard } from './bits.jsx';

const ROLES = ['All', 'Batter', 'Wicketkeeper', 'All-rounder', 'Bowler'];

export default function Gallery({ onClose }) {
  const [players, setPlayers] = useState(null);
  const [role, setRole] = useState('All');
  const [error, setError] = useState('');
  const [country, setCountry] = useState('All countries');
  const [query, setQuery] = useState('');
  const [ipl, setIpl] = useState('All IPL and non-IPL');
  useEffect(() => { api('/api/players').then(setPlayers).catch(e => setError(e.message)); }, []);
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc); document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [onClose]);
  const countries = ['All countries', ...new Set((players || []).map(p => p.country))];
  const teams = ['All IPL and non-IPL', ...[...new Set((players || []).map(p => p.ipl).filter(Boolean))].sort()];
  const list = (players || []).filter(p => (role === 'All' || p.role === role)
    && (country === 'All countries' || p.country === country)
    && (ipl === teams[0] || p.ipl === ipl)
    && p.name.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => b.rating - a.rating);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Player pool">
      <div className="overlay-head">
        <h2>Player pool</h2>
        <button onClick={onClose}>Close</button>
      </div>
      <p className="muted">Names, countries and roles are from the 2026 T20 World Cup and IPL 2027 squad lists. Points and base prices are game values, not real statistics.</p>
      <div className="chips">{ROLES.map(r => <button key={r} className={r === role ? 'on' : ''} onClick={() => setRole(r)}>{r}</button>)}</div>
      <div className="filters">
        <input aria-label="Search by name" placeholder="Search by name" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label="Country" value={country} onChange={(e) => setCountry(e.target.value)}>{countries.map(c => <option key={c}>{c}</option>)}</select>
        <select aria-label="IPL team" value={ipl} onChange={(e) => setIpl(e.target.value)}>{teams.map(c => <option key={c}>{c}</option>)}</select>
      </div>
      <p className="muted">{list.length} players</p>
      {error && <p className="error">{error}</p>}
      {!players && !error && <p className="muted">Loading players…</p>}
      <div className="gallery">{list.map(p => <PlayerCard key={p.id} player={p} />)}</div>
    </div>
  );
}

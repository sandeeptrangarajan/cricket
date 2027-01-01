import React from 'react';
import Portrait from './Portrait.jsx';
import { fmt } from '../api.js';

export const COLOURS = ['#e0334c', '#f28c18', '#f2c12e', '#1fa86b', '#14a6b8', '#2f6fed', '#8652d9', '#d94a9c'];

export function Crest({ team, size = 40 }) {
  const initials = team.name.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className="crest" aria-hidden="true">
      <path d="M24 2 L44 9 V24 Q43 39 24 46 Q5 39 4 24 V9 Z" fill={team.colour} />
      <path d="M24 6 L40 12 V24 Q39 36 24 42 Q9 36 8 24 V12 Z" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" />
      <text x="24" y="30" textAnchor="middle" fontSize="16" fontWeight="800" fill="#fff" style={{ paintOrder: 'stroke' }} stroke="#000" strokeOpacity=".25" strokeWidth="3">{initials}</text>
    </svg>
  );
}

export const isOverseas = (p) => p.country !== 'India';

export function PlayerCard({ player, price, inXI }) {
  return (
    <figure className={`pcard ${inXI === false ? 'bench' : ''}`}>
      <Portrait player={player} />
      {isOverseas(player) && <span className="tag">Overseas</span>}
      <figcaption>
        <b>{player.name}</b>
        <span>{player.role}</span>
        <span>{player.country}{player.ipl ? `, ${player.ipl}` : ''}</span>
        <strong>{price != null ? fmt(price) : `Base ${fmt(player.basePrice)}`}</strong>
      </figcaption>
    </figure>
  );
}

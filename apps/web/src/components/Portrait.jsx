import React, { useState } from 'react';

const KITS = {
  'India': '#1f4fd1', 'Australia': '#b58a00', 'England': '#a82236', 'South Africa': '#0f7a4a',
  'New Zealand': '#2a2f3a', 'West Indies': '#7d1f3f', 'Sri Lanka': '#173f8f', 'Afghanistan': '#1668c7',
  'Pakistan': '#0b6b45', 'Bangladesh': '#0a5c43', 'Ireland': '#12885a', 'Zimbabwe': '#a8321f', 'Netherlands': '#c65a12', 'Nepal': '#b01f3c',
  'Scotland': '#27418f', 'USA': '#243a6e', 'Canada': '#b5202c', 'Namibia': '#1d4f9e', 'UAE': '#4b4f58', 'Oman': '#a1232b', 'Italy': '#1f6fb2',
};

// The player's photo (never cropped). Without one, a plain name card: no drawn faces.
export default function Portrait({ player, className = '' }) {
  const [broken, setBroken] = useState(null);
  const photo = player.image && broken !== player.image;
  const initials = player.name.split(' ').map(w => w[0]).join('').slice(0, 3).toUpperCase();
  return (
    <div className={`portrait ${className}`}>
      {photo
        ? <img src={player.image} alt={player.name} loading="lazy" onError={() => setBroken(player.image)} />
        : (
          <svg viewBox="0 0 240 300" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`${player.name}, photo not added`}>
            <rect width="240" height="300" fill={KITS[player.country] || '#353d85'} />
            <circle cx="120" cy="150" r="82" fill="#0d1138" opacity=".45" />
            <text x="120" y="172" textAnchor="middle" fontSize="64" fontWeight="800" fill="#fff" fontFamily="'Bricolage Grotesque', sans-serif">{initials}</text>
            <text x="120" y="272" textAnchor="middle" fontSize="20" fill="#fff" opacity=".85">{player.country}</text>
          </svg>
        )}
    </div>
  );
}

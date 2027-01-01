import React, { useState } from 'react';

// Original illustrated portraits, drawn from the player's id, country and role.
const KITS = {
  'India': ['#1f4fd1', '#ff8c2b'], 'Australia': ['#f4c20d', '#0b6b3a'], 'England': ['#c92a3e', '#132257'],
  'South Africa': ['#0f7a4a', '#f4c20d'], 'New Zealand': ['#20242c', '#19b5c8'], 'West Indies': ['#7d1f3f', '#f4c20d'],
  'Sri Lanka': ['#173f8f', '#f4c20d'], 'Afghanistan': ['#1668c7', '#d6283b'],
};
const SKIN = ['#f1c7a3', '#dca47a', '#c08259', '#9c6440', '#74452b'];
const HAIR = ['#1c1412', '#2b1b12', '#4a2c17', '#111318', '#6b4322'];
const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 2166136261);

function Art({ player }) {
  const h = hash(player.id + player.name);
  const n = (shift, mod) => (h >>> shift) % mod;
  const [kit, trim] = KITS[player.country] || ['#444b6e', '#e9c98a'];
  const fair = ['England', 'Australia', 'New Zealand'].includes(player.country);
  const skin = SKIN[fair ? n(3, 2) : 1 + n(3, 4)];
  const hair = HAIR[n(7, HAIR.length)];
  const role = player.role;
  const helmet = role === 'Wicketkeeper' || (role === 'Batter' && n(11, 2) === 0);
  const beard = n(13, 3), style = n(17, 3), number = 1 + n(19, 98);
  const uid = 'bg' + player.id;
  const bat = (
    <g transform="rotate(34 188 150)">
      <rect x="182" y="42" width="11" height="52" rx="5" fill="#2a2f45" />
      <path d="M174 92 h27 l3 14 v112 q-16 9 -33 0 V106 Z" fill="#e9c98a" stroke="#a9803f" strokeWidth="2.5" />
      <path d="M187 100 v112" stroke="#c9a15f" strokeWidth="3" />
    </g>
  );
  const ball = (x, y) => (
    <g>
      <circle cx={x} cy={y} r="23" fill="#c8243b" />
      <path d={`M${x - 9} ${y - 21} q14 21 0 42 M${x + 3} ${y - 23} q14 23 0 46`} stroke="#fff" strokeWidth="2" strokeDasharray="3 3" fill="none" />
    </g>
  );
  return (
    <svg viewBox="0 0 240 300" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Illustration of ${player.name}`}>
      <defs>
        <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={kit} stopOpacity=".55" /><stop offset="1" stopColor="#0d1138" />
        </linearGradient>
      </defs>
      <rect width="240" height="300" fill="#0d1138" /><rect width="240" height="300" fill={`url(#${uid})`} />
      <path d="M0 0 L95 300 H35 L0 190 Z M240 0 L145 300 h60 l35 -110 Z" fill="#fff" opacity=".06" />
      <text x="120" y="92" textAnchor="middle" fontSize="92" fontWeight="800" fill="#fff" opacity=".09" fontFamily="'Bricolage Grotesque', sans-serif">{number}</text>
      {(role === 'Batter' || role === 'All-rounder') && bat}
      {/* torso */}
      <path d="M28 300 q4 -74 56 -90 l20 -10 h32 l20 10 q52 16 56 90 Z" fill={kit} />
      <path d="M84 210 l36 34 36 -34 -20 -10 h-32 Z" fill={trim} />
      <path d="M46 300 q2 -40 20 -62 M194 300 q-2 -40 -20 -62" stroke={trim} strokeWidth="7" fill="none" />
      <path d="M104 172 h32 v32 q-16 18 -32 0 Z" fill={skin} />
      <path d="M104 184 q16 14 32 0 v-12 h-32 Z" fill="#000" opacity=".14" />
      {/* head */}
      {style === 2 && !helmet && <path d="M76 122 q-8 52 10 62 l8 -40 Z M164 122 q8 52 -10 62 l-8 -40 Z" fill={hair} />}
      <ellipse cx="78" cy="134" rx="8" ry="12" fill={skin} /><ellipse cx="162" cy="134" rx="8" ry="12" fill={skin} />
      <path d="M80 118 q0 -44 40 -44 t40 44 v18 q-3 46 -40 50 q-37 -4 -40 -50 Z" fill={skin} />
      {beard === 1 && <path d="M81 138 q4 52 39 52 t39 -52 q-8 26 -22 24 q-17 -9 -34 0 q-14 2 -22 -24 Z" fill={hair} />}
      {beard === 2 && <path d="M100 160 q20 -10 40 0 q-20 -3 -40 0 Z" stroke={hair} strokeWidth="4" fill={hair} />}
      <path d="M93 122 q10 -6 20 0 M127 122 q10 -6 20 0" stroke={hair} strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="103" cy="134" r="4" fill="#1b1b24" /><circle cx="137" cy="134" r="4" fill="#1b1b24" />
      <path d="M120 134 q-2 14 -6 18 q6 4 12 0" stroke="#000" strokeOpacity=".22" strokeWidth="3" fill="none" />
      <path d="M106 167 q14 9 28 0" stroke="#6d2f2f" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      {helmet ? (
        <g>
          <path d="M72 118 q-2 -62 48 -62 t48 62 q-48 -16 -96 0 Z" fill={kit} stroke={trim} strokeWidth="3" />
          <path d="M75 122 v34 q45 34 90 0 v-34 M76 150 q44 26 88 0 M80 166 q40 24 80 0" stroke="#c9ceda" strokeWidth="3.5" fill="none" />
        </g>
      ) : style === 0 ? (
        <g>
          <path d="M76 112 q0 -52 44 -52 t44 52 q-44 -14 -88 0 Z" fill={kit} />
          <path d="M76 108 q44 -18 88 0 q14 8 8 14 q-52 -22 -104 0 q-6 -6 8 -14 Z" fill={trim} />
        </g>
      ) : (
        <path d={style === 1 ? 'M77 122 q-8 -62 48 -60 q46 2 38 60 q-8 -30 -22 -34 q-28 14 -56 6 q-6 10 -8 28 Z'
          : 'M76 130 q-10 -72 44 -70 q54 -2 44 70 q-6 -34 -16 -42 q-30 -14 -58 2 q-10 14 -14 40 Z'} fill={hair} />
      )}
      {(role === 'Fast bowler' || role === 'Spin bowler' || role === 'All-rounder') && (
        <g>{ball(role === 'All-rounder' ? 58 : 182, 244)}<path d={role === 'All-rounder' ? 'M36 256 q22 24 46 2' : 'M160 256 q22 24 46 2'} stroke={skin} strokeWidth="17" strokeLinecap="round" fill="none" /></g>
      )}
      {role === 'Wicketkeeper' && [62, 178].map(x => (
        <g key={x} fill={trim} stroke="#fff" strokeWidth="2.5">
          <path d={`M${x - 26} 266 v-28 q0 -10 8 -10 t8 10 v-8 q0 -10 10 -10 t10 10 v8 q0 -10 8 -10 t8 10 v28 q-26 22 -52 0 Z`} />
        </g>
      ))}
    </svg>
  );
}

// A player's own photo (never cropped) with the illustration as fallback.
export default function Portrait({ player, className = '' }) {
  const [broken, setBroken] = useState(null);
  const photo = player.image && broken !== player.image;
  return (
    <div className={`portrait ${className}`}>
      {photo
        ? <img src={player.image} alt={player.name} loading="lazy" onError={() => setBroken(player.image)} />
        : <Art player={player} />}
    </div>
  );
}

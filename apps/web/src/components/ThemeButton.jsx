import React, { useState } from 'react';

const read = () => document.documentElement.dataset.theme || 'blue';

// Remember each viewer's background choice on their own device.
export function loadTheme() {
  try { document.documentElement.dataset.theme = localStorage.getItem('t20theme') === 'white' ? 'white' : 'blue'; }
  catch { document.documentElement.dataset.theme = 'blue'; }
}

export default function ThemeButton() {
  const [theme, setTheme] = useState(read);
  const pick = (t) => {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('t20theme', t); } catch { /* private mode */ }
    setTheme(t);
  };
  return (
    <div className="themes" role="group" aria-label="Background colour">
      {['blue', 'white'].map(t => (
        <button type="button" key={t} aria-pressed={theme === t} onClick={() => pick(t)}>{t === 'blue' ? 'Blue' : 'White'}</button>
      ))}
    </div>
  );
}

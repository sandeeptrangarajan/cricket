import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import Auth from './views/Auth.jsx';
import Home from './views/Home.jsx';
import Room from './views/Room.jsx';

export default function App() {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem('t20session')); } catch { return null; }
  });
  const [code, setCode] = useState(null);

  const save = (s) => { setSession(s); s ? localStorage.setItem('t20session', JSON.stringify(s)) : localStorage.removeItem('t20session'); };
  const logout = () => { save(null); setCode(null); };

  if (!session) return <Auth onAuthed={save} />;
  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand" onClick={() => setCode(null)}>GLOBAL <span>T20</span> AUCTION</div>
        <div className="userbox">
          <span>{session.user.username}</span>
          <button className="ghost" onClick={logout}>Log out</button>
        </div>
      </header>
      {code
        ? <Room code={code} session={session} onLeave={() => setCode(null)} />
        : <Home session={session} onEnter={setCode} />}
    </div>
  );
}

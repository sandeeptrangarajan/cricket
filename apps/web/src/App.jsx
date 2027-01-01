import React, { useCallback, useState } from 'react';
import { api, store } from './api.js';
import Home from './views/Home.jsx';
import Admin from './views/Admin.jsx';
import Room from './views/Room.jsx';
import Intro from './components/Intro.jsx';

const roomFromUrl = () => new URLSearchParams(location.search).get('room')?.match(/^\d{6}$/)?.[0] || null;

export default function App() {
  const [session, setSession] = useState(store.get);
  const [code, setCode] = useState(roomFromUrl);

  const [entered, setEntered] = useState(false);

  const save = (s) => { setSession(s); store.set(s); };
  const go = useCallback((c) => {
    setCode(c);
    history.replaceState(null, '', c ? `?room=${c}` : location.pathname);
  }, []);
  const expired = useCallback(() => { setSession(null); store.set(null); }, []);

  // Keep the same identity (and team) across refreshes unless the name changes.
  const signIn = async (name) => {
    if (session && session.user.username === name.trim()) return session;
    const s = await api('/api/session', { method: 'POST', body: { name } });
    save(s);
    return s;
  };

  if (location.pathname === '/admin') return <Admin />;
  if (!entered) return <Intro onDone={() => setEntered(true)} />;
  if (code && session) return <Room code={code} session={session} onLeave={() => go(null)} onExpired={expired} />;
  return <Home session={session} invite={code} signIn={signIn} onEnter={go} />;
}

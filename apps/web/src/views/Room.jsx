import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API, fmt } from '../api.js';
import { beep } from '../sound.js';
import Lobby from './Lobby.jsx';
import Stage from './Stage.jsx';
import Results from './Results.jsx';
import ThemeButton from '../components/ThemeButton.jsx';
import Gallery from '../components/Gallery.jsx';

export default function Room({ code, session, onLeave, onExpired }) {
  const [state, setState] = useState(null);
  const [online, setOnline] = useState(false);
  const [toast, setToast] = useState('');
  const [fatal, setFatal] = useState('');
  const [gallery, setGallery] = useState(false);
  const [muted, setMuted] = useState(false);
  const sock = useRef(null);
  const offset = useRef(0); // server clock minus this device's clock
  const mutedRef = useRef(false);
  const last = useRef({});
  mutedRef.current = muted;
  const play = useCallback((k) => { if (!mutedRef.current) beep(k); }, []);
  const flash = useCallback((m) => {
    setToast(m); clearTimeout(last.current.toast);
    last.current.toast = setTimeout(() => setToast(''), 2800);
  }, []);

  useEffect(() => {
    const s = io(API || undefined, { auth: { token: session.token } });
    sock.current = s;
    s.on('connect', () => { setOnline(true); s.emit('join_room', { code }, (a) => a?.error && setFatal(a.error)); });
    s.on('disconnect', () => setOnline(false));
    s.on('connect_error', (e) => e.message === 'auth' && onExpired());
    s.on('state', (next) => {
      offset.current = next.serverTime - Date.now();
      const bid = next.current?.bid ? `${next.current.player.id}:${next.current.bid}` : null;
      if (bid && bid !== last.current.bid) play('bid');
      if (next.lastResult && next.lastResult.at !== last.current.result && next.serverTime - next.lastResult.at < 1500) play(next.lastResult.type);
      last.current.bid = bid; last.current.result = next.lastResult?.at;
      setState(next);
    });
    s.on('removed', () => setFatal('The host removed you from this room.'));
    s.on('error_msg', (e) => flash(e.message));
    return () => s.disconnect();
  }, [code, session.token, onExpired, flash, play]);

  const emit = useCallback((ev, data = {}) => sock.current?.emit(ev, data), []);
  const closeGallery = useCallback(() => setGallery(false), []);

  if (fatal) return <div className="center"><p>{fatal}</p><button className="primary" onClick={onLeave}>Back to home</button></div>;
  if (!state) return <div className="center"><p>Joining room {code}…</p><button onClick={onLeave}>Cancel</button></div>;

  const props = { state, emit, session, offset, play, flash };
  return (
    <div className="room">
      <header className="topbar">
        <div className="title"><h1>{state.name}</h1><span className="muted">Room {state.code}{!online && <b className="error"> Reconnecting…</b>}</span></div>
        <div className="tools">
          <ThemeButton />
          <button onClick={() => setGallery(true)}>Players</button>
          <button onClick={() => setMuted(!muted)} aria-pressed={muted}>{muted ? 'Sound off' : 'Sound on'}</button>
          <button onClick={onLeave}>Leave</button>
        </div>
      </header>
      {state.status === 'lobby' && <Lobby {...props} />}
      {(state.status === 'live' || state.status === 'paused') && <Stage {...props} />}
      {state.status === 'finished' && <Results {...props} />}
      {toast && <div className="toast" role="status">{toast}</div>}
      {gallery && <Gallery onClose={closeGallery} />}
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';

export default function Chat({ state, emit }) {
  const [text, setText] = useState('');
  const log = useRef(null);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [state.chat.length]);
  return (
    <section className="box chat">
      <h3>Room chat</h3>
      <div className="chatlog" ref={log}>
        {!state.chat.length && <p className="muted">Say hello to the room.</p>}
        {state.chat.map((m, i) => <p key={i}><b>{m.from}</b> {m.text}</p>)}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { emit('chat', { text }); setText(''); } }}>
        <input aria-label="Message" placeholder="Message" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} />
        <button>Send</button>
      </form>
    </section>
  );
}

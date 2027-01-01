import React, { useState } from 'react';
import { fmt } from '../api.js';
import { Crest } from '../components/bits.jsx';
import FRANCHISES from '../../../../seed/franchises.json';
import Chat from './Chat.jsx';

export default function Lobby({ state, emit, session, flash }) {
  const [name, setName] = useState('');
  const me = state.teams.find(t => t.isMine);
  const mine = state.participants.find(p => p.id === session.user.id);
  const taken = state.teams.map(t => t.name.toLowerCase());
  const link = `${location.origin}${location.pathname}?room=${state.code}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); flash('Invite link copied'); }
    catch { flash('Select the link and copy it'); }
  };
  const full = state.teams.length >= state.config.maxTeams;

  return (
    <div className="lobby">
      <section className="box invite">
        <h2>Invite your rivals</h2>
        <div className="code">{state.code}</div>
        <div className="joinrow">
          <input readOnly value={link} aria-label="Invite link" onFocus={(e) => e.target.select()} />
          <button className="primary" onClick={copy}>Copy link</button>
        </div>
        <p className="muted">{fmt(state.config.budget)} per team, {state.config.timerSeconds}-second timer. Build a squad of {state.config.squadMax}: up to {state.config.indianMax} Indian and {state.config.overseasMax} overseas. Then pick your playing XI with at most {state.config.xiOverseas} overseas.</p>
      </section>

      <section className="box">
        <h2>Teams ({state.teams.length} of {state.config.maxTeams})</h2>
        <ul className="teamlist">
          {state.teams.map(t => (
            <li key={t.id}>
              <Crest team={t} />
              <span><b>{t.name}</b><small>{t.isBot ? 'Computer' : t.isMine ? 'You' : t.online ? 'Online' : 'Away'}</small></span>
              {state.isHost && t.isBot && <button onClick={() => emit('remove_bot', { teamId: t.id })}>Remove</button>}
            </li>
          ))}
        </ul>

        {!me && mine?.approved && !full && (
          <div className="claim">
            <h3>Pick an IPL team</h3>
            <div className="franchises">
              {FRANCHISES.map(f => {
                const used = taken.includes(f.name.toLowerCase());
                return (
                  <button type="button" key={f.abbr} disabled={used} onClick={() => emit('claim_team', { franchise: f.abbr })}>
                    <Crest team={f} size={34} />
                    <span>{f.name}{used && <small>Taken</small>}</span>
                  </button>
                );
              })}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); emit('claim_team', { name }); }}>
              <label htmlFor="tname">Or use your own team name</label>
              <input id="tname" value={name} maxLength={28} placeholder={`${session.user.username} XI`} onChange={(e) => setName(e.target.value)} />
              <button className="primary wide">Create my team</button>
            </form>
          </div>
        )}
        {!mine?.approved && <p>Waiting for the host to let you in.</p>}

        {state.isHost && (
          <div className="hostbar">
            <button disabled={full} onClick={() => emit('add_bot')}>Add computer team</button>
            <button className="primary" disabled={state.teams.length < 2} onClick={() => emit('start')}>Start auction</button>
            {state.teams.length < 2 && <p className="muted">You need 2 teams to start. Invite a friend or add a computer team.</p>}
          </div>
        )}
        {!state.isHost && me && <p className="muted">You're in. The host starts the auction.</p>}
      </section>

      <section className="box">
        <h3>In the room</h3>
        <ul className="people">
          {state.participants.map(p => (
            <li key={p.id}>
              <i className={p.online ? 'dot on' : 'dot'} title={p.online ? 'Online' : 'Away'} />
              <span>{p.username}</span>
              {state.isHost && !p.approved && <button onClick={() => emit('approve', { userId: p.id })}>Approve</button>}
              {state.isHost && p.id !== session.user.id && <button className="danger" onClick={() => emit('remove_participant', { userId: p.id })}>Remove</button>}
            </li>
          ))}
        </ul>
      </section>
      <Chat state={state} emit={emit} />
    </div>
  );
}

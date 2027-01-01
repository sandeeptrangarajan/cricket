import React from 'react';
import { playAnthem } from '../anthem.js';

// Browsers only allow sound after a tap, so the app opens with an entry screen.
export default function Intro({ onDone }) {
  return (
    <main className="intro">
      <h1>Global T20 Auction</h1>
      <p>250 international cricketers. Your purse. Their price.</p>
      <button className="primary" autoFocus onClick={() => { playAnthem(); onDone(); }}>Enter the auction</button>
      <button className="link" onClick={onDone}>Enter without music</button>
    </main>
  );
}

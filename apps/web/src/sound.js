let ctx;
export function beep(kind) {
  try {
    ctx ||= new AudioContext();
    const tone = (freq, at, len, type = 'sine', vol = 0.12) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
    };
    if (kind === 'bid') tone(660, 0, 0.12);
    if (kind === 'tick') tone(990, 0, 0.06, 'square', 0.05);
    if (kind === 'sold') { tone(180, 0, 0.18, 'square'); tone(180, 0.2, 0.3, 'square'); tone(880, 0.45, 0.4); }
    if (kind === 'unsold') tone(160, 0, 0.45, 'sawtooth', 0.07);
  } catch { /* audio unavailable */ }
}

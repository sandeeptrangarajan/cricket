// Entry music: an original tune played with Web Audio. If you add your own licensed
// file at apps/web/public/entry.mp3, that plays instead.
let ctx, audio;

function synth() {
  const t0 = ctx.currentTime + 0.05, beat = 0.25;
  const out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
  const note = (midi, at, len, type, vol) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + at * beat;
    o.type = type; o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len * beat);
    o.connect(g).connect(out); o.start(t); o.stop(t + len * beat + 0.05);
  };
  const melody = [[67,0,1],[72,1,1],[76,2,1],[79,3,2],[76,5,1],[79,6,2],[81,8,1.5],[79,9.5,.5],[77,10,1],[76,11,1],[74,12,2],[79,14,2],
    [76,16,1],[76,17,.5],[77,17.5,.5],[79,18,2],[84,20,1],[83,21,1],[81,22,2],[79,24,1],[81,25,1],[83,26,2],[84,28,4]];
  melody.forEach(([m, at, len]) => { note(m, at, len, 'square', 0.12); note(m - 12, at, len, 'triangle', 0.16); });
  [48,48,53,43,48,53,43,48].forEach((m, bar) => [0, 2].forEach(b => note(m, bar * 4 + b, 1.6, 'triangle', 0.3)));
  for (let i = 0; i < 28; i++) note(i % 2 ? 50 : 31, i, 0.35, i % 2 ? 'sawtooth' : 'sine', i % 2 ? 0.07 : 0.5);
}

export function playAnthem() {
  try { ctx ||= new AudioContext(); ctx.resume(); } catch { return; }
  audio = new Audio('/entry.mp3');
  audio.play().catch(synth);
}

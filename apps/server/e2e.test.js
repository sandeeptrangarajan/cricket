// End-to-end: real HTTP + Socket.IO, multiple users, host-only enforcement, bidding, sale.
const { spawn } = require('child_process');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { io } = require('socket.io-client');
const PORT = 4321, BASE = `http://localhost:${PORT}`;

const post = (path, body, token) => fetch(BASE + path, { method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
  body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));

const wait = (ms) => new Promise(r => setTimeout(r, ms));
const once = (sock, ev, pred = () => true) => new Promise(res => {
  const h = (d) => { if (pred(d)) { sock.off(ev, h); res(d); } };
  sock.on(ev, h);
});

test('full multiplayer flow', async () => {
  const srv = spawn('node', ['index.js'], { cwd: __dirname, env: { ...process.env, PORT } });
  srv.stderr.on('data', d => process.stderr.write(d));
  await wait(800);
  try {
    const host = await post('/api/auth/register', { email: 'h@x.io', username: 'Host', password: 'password123' });
    const a = await post('/api/auth/register', { email: 'a@x.io', username: 'Alice', password: 'password123' });
    const b = await post('/api/auth/register', { email: 'b@x.io', username: 'Bob', password: 'password123' });
    const c = await post('/api/auth/register', { email: 'c@x.io', username: 'Cara', password: 'password123' });

    const room = await post('/api/rooms', { name: 'Test', budget: 100, timerSeconds: 1, increment: 0.5, maxTeams: 4 }, host.body.token);
    assert.match(room.body.code, /^\d{6}$/);
    const code = room.body.code;

    const socks = {};
    for (const [k, u] of Object.entries({ host, a, b, c })) {
      socks[k] = io(BASE, { auth: { token: u.body.token }, transports: ['websocket'] });
      await once(socks[k], 'connect');
      socks[k].emit('join_room', { code });
      await once(socks[k], 'state');
    }
    // Host approves Alice and Bob; Cara stays unapproved.
    socks.host.emit('approve', { userId: a.body.user.id });
    socks.host.emit('approve', { userId: b.body.user.id });
    await wait(100);
    socks.a.emit('claim_team', { name: 'Alpha' });
    socks.b.emit('claim_team', { name: 'Beta' });
    socks.c.emit('claim_team', { name: 'Gamma' });
    await wait(100);

    // Non-host cannot start or approve.
    const forbidden = once(socks.a, 'error_msg');
    socks.a.emit('start');
    assert.equal((await forbidden).code, 'FORBIDDEN');

    // Cara was not approved: no team created.
    const view = await fetch(`${BASE}/api/rooms/${code}`, { headers: { Authorization: 'Bearer ' + host.body.token } }).then(r => r.json());
    assert.equal(view.teams.length, 2);

    socks.host.emit('start');
    const live = await once(socks.a, 'state', s => s.status === 'live' && s.current);
    assert.equal(live.current.bid, 0);

    // Alice bids base; Bob bids base + increment; Alice cannot bid below minimum.
    socks.a.emit('bid', { amount: live.current.base });
    await wait(50);
    socks.b.emit('bid', { amount: live.current.base });   // too low: must be base+increment
    const bobErr = await once(socks.b, 'error_msg');
    assert.equal(bobErr.code, 'LOW_BID');

    socks.b.emit('bid', { amount: live.current.base + 0.5 });
    await wait(50);

    // Cara (no team) bids: rejected.
    socks.c.emit('bid', { amount: 99 });
    const cErr = await once(socks.c, 'error_msg');
    assert.equal(cErr.code, 'NO_TEAM');

    // Time expires; server settles and sells to Bob.
    const sold = await once(socks.host, 'block_result', r => r.type === 'sold', );
    assert.equal(sold.teamId, 't_' + b.body.user.id);

    // Reconnect restores state for the returning owner.
    socks.b.disconnect();
    socks.b = io(BASE, { auth: { token: b.body.token }, transports: ['websocket'] });
    await once(socks.b, 'connect');
    socks.b.emit('join_room', { code });
    const restored = await once(socks.b, 'state');
    const mine = restored.teams.find(t => t.isMine);
    assert.equal(mine.count, 1);
    assert.equal(mine.purse, 100 - (live.current.base + 0.5));

    Object.values(socks).forEach(s => s.disconnect());
  } finally {
    srv.kill();
  }
});

// End-to-end: real HTTP + Socket.IO, several players and a computer team.
const { spawn } = require('child_process');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { io } = require('socket.io-client');
const PORT = 4321, BASE = `http://localhost:${PORT}`;

const post = (path, body, token) => fetch(BASE + path, { method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
  body: JSON.stringify(body) }).then(r => r.json());
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const until = (sock, pred) => new Promise(res => {
  const h = (d) => { if (pred(d)) { sock.off('state', h); res(d); } };
  sock.on('state', h);
});
const send = (sock, ev, data = {}) => new Promise(res => sock.emit(ev, data, res));

test('full multiplayer flow', { timeout: 30000 }, async () => {
  const srv = spawn('node', ['index.js'], { cwd: __dirname, env: { ...process.env, PORT, BREAK_MS: '0', ADMIN_KEY: 'test-key' } });
  srv.stderr.on('data', d => process.stderr.write(d));
  await wait(800);
  const socks = [];
  const connect = async (u) => {
    const s = io(BASE, { auth: { token: u.token }, transports: ['websocket'] });
    socks.push(s);
    await new Promise(r => s.once('connect', r));
    return s;
  };
  try {
    const [h, a, b] = await Promise.all(['Host', 'Alice', 'Bob'].map(name => post('/api/session', { name })));
    const { code } = await post('/api/rooms', { budget: 100, timerSeconds: 2, increment: 0.5 }, h.token);
    assert.match(code, /^\d{6}$/);
    const stats = (key) => fetch(BASE + '/api/admin/stats', { headers: { 'x-admin-key': key } });
    assert.equal((await stats('nope')).status, 401);
    assert.equal((await (await stats('test-key')).json()).players.length, 3);

    const host = await connect(h), alice = await connect(a), bob = await connect(b);
    for (const s of [host, alice, bob]) assert.ok((await send(s, 'join_room', { code })).ok);
    assert.ok((await send(alice, 'claim_team', { name: 'Alpha' })).ok);
    assert.match((await send(bob, 'claim_team', { name: 'alpha' })).error, /already has that name/);
    assert.ok((await send(bob, 'claim_team', { name: 'Beta' })).ok);
    assert.ok((await send(alice, 'start')).error, 'only the host can start');
    assert.ok((await send(alice, 'add_bot')).error, 'only the host can add bots');
    host.emit('join_room', null); // malformed input must not crash the server

    const liveP = until(alice, s => s.status === 'live' && s.current);
    assert.ok((await send(host, 'start')).ok);
    const live = await liveP;
    assert.ok((await send(alice, 'bid', { amount: live.current.base })).ok);
    assert.match((await send(bob, 'bid', { amount: live.current.base })).error, /Minimum bid/);
    assert.ok((await send(bob, 'bid', { amount: live.current.base + 0.5 })).ok);
    assert.match((await send(host, 'bid', { amount: 50 })).error, /do not have a team/);

    const sold = await until(host, s => s.lastResult?.type === 'sold');
    assert.equal(sold.lastResult.teamName, 'Beta');

    bob.disconnect();
    const bob2 = await connect(b);
    const restoredP = until(bob2, () => true);
    await send(bob2, 'join_room', { code });
    const mine = (await restoredP).teams.find(t => t.isMine);
    assert.equal(mine.squad.length, 1);
    assert.equal(mine.purse, 100 - (live.current.base + 0.5));

    const doneP = until(host, s => s.status === 'finished');
    await send(host, 'end');
    const done = await doneP;
    assert.equal(done.summary.complete, false);
    assert.ok(done.teams.every(t => t.squad.every(p => !('rating' in p))), 'ratings are never sent');
    const bought = done.teams.find(t => t.name === 'Beta').squad;
    assert.ok((await send(bob2, 'set_xi', { ids: [] })).error, 'XI must be complete');
    assert.ok((await send(bob2, 'set_xi', { ids: bought.map(p => p.id) })).ok);
    const rankedP = until(host, s => s.summary?.complete);
    const guestP = until(bob2, s => s.xi && !s.xi.waiting.length);
    assert.ok((await send(host, 'auto_xi')).ok);
    assert.equal((await rankedP).summary.teams[0].name, 'Beta');
    assert.equal((await guestP).summary, null, 'only the host gets rankings');

    const lobbyP = until(host, s => s.status === 'lobby');
    await send(host, 'rematch');
    assert.equal((await lobbyP).teams.length, 2);

    // A computer team bids on its own.
    await send(host, 'add_bot');
    const botP = until(host, s => s.current?.bidderId?.startsWith('bot_'));
    await send(host, 'start');
    await botP;
  } finally {
    socks.forEach(s => s.disconnect());
    srv.kill();
  }
});

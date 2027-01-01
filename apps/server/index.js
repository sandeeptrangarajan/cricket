require('./dotenv-safe-noop');
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const E = require('@t20/engine');
const FRANCHISES = require('../../seed/franchises.json');
// Photos dropped into the web app's public/players folder are picked up at startup.
const PHOTO_DIR = path.join(__dirname, '../web/public/players');
const PHOTOS = fs.existsSync(PHOTO_DIR) ? fs.readdirSync(PHOTO_DIR) : [];
const PLAYERS = require('../../seed/players.json').map(p => {
  const file = PHOTOS.find(f => /\.(jpe?g|png|webp)$/i.test(f) && f.replace(/\.[^.]+$/, '').toLowerCase() === p.id);
  return { ...p, overseas: p.country !== 'India', ...(file && { image: `/players/${encodeURIComponent(file)}` }) };
});

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
// The server also serves the built web app, so CORS only matters in local dev.
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const BREAK_MS = Number(process.env.BREAK_MS ?? 3000);
const SQUAD = { size: 18, indian: 13, overseas: 5 };
const COLOURS = ['#e0334c', '#f28c18', '#f2c12e', '#1fa86b', '#14a6b8', '#2f6fed', '#8652d9', '#d94a9c'];
const BOT_NAMES = ['Harbour Hawks', 'Desert Comets', 'Monsoon Kings', 'Summit Rhinos', 'Delta Sharks',
  'Ember Foxes', 'Northern Owls', 'Coastal Cobras', 'Granite Bulls', 'Velvet Panthers'];

// ---- Storage is in memory: rooms are lost when the server restarts. ----
const rooms = new Map();

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json({ limit: '20kb' }));

const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const clamp = (v, lo, hi, dflt) => Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : dflt;

const auth = (req, res, next) => {
  try { req.user = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Enter your name to continue' }); }
};

app.get('/api/health', (_, res) => res.json({ ok: true }));

// ---- Admin: who has played since the server started (in memory only). ----
const startedAt = Date.now();
const seen = new Map(); // user id -> { id, name, first, last }
function track(user) {
  const now = Date.now();
  const entry = seen.get(user.id);
  if (entry) { entry.last = now; return; }
  if (seen.size >= 10000) seen.delete(seen.keys().next().value);
  seen.set(user.id, { id: user.id, name: user.username, first: now, last: now });
}

const digest = (v) => crypto.createHash('sha256').update(String(v)).digest();
let failures = [];
app.get('/api/admin/stats', (req, res) => {
  const key = process.env.ADMIN_KEY;
  if (!key) return res.status(404).json({ error: 'The admin page is not set up' });
  failures = failures.filter(t => Date.now() - t < 60_000);
  const ok = crypto.timingSafeEqual(digest(req.headers['x-admin-key'] || ''), digest(key));
  // A long random key makes guessing impractical; this just slows attempts down.
  if (!ok) {
    if (failures.length >= 20) return res.status(429).json({ error: 'Too many wrong attempts. Wait a minute.' });
    failures.push(Date.now());
    return res.status(401).json({ error: 'Wrong password' });
  }
  const list = [...rooms.values()].map(r => ({
    code: r.code, name: r.state.name, status: r.state.status,
    online: [...r.participants.values()].filter(p => p.online).map(p => p.username),
    teams: Object.values(r.state.teams).map(t => t.name),
  }));
  res.set('Cache-Control', 'no-store').json({
    since: startedAt, rooms: list,
    online: list.flatMap(r => r.online),
    players: [...seen.values()].sort((a, b) => b.last - a.last),
  });
});

// Guest sign-in: a display name is all a player needs.
app.post('/api/session', (req, res) => {
  const username = clean(req.body?.name, 24);
  if (!username) return res.status(400).json({ error: 'Enter your name' });
  const user = { id: 'u_' + crypto.randomBytes(8).toString('hex'), username };
  track(user);
  res.json({ token: jwt.sign(user, JWT_SECRET, { expiresIn: '7d' }), user });
});

// Ratings stay on the server: players never receive them.
const pub = ({ rating, ...player }) => player;
app.get('/api/players', (_, res) => res.json(PLAYERS.map(pub)));

// Best players go first in every pool, shuffled within each tier.
// The list is sized to the number of teams: enough Indian and overseas players for
// every squad plus spares. Who is picked and the order they appear are fully random.
function buildQueue(teams) {
  const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const draw = (overseas, count) => shuffle(PLAYERS.filter(p => p.overseas === overseas)).slice(0, count);
  const chosen = [...draw(false, Math.ceil(teams * SQUAD.indian * 1.25)), ...draw(true, Math.ceil(teams * SQUAD.overseas * 1.6))];
  return shuffle(chosen).map(p => ({ ...p }));
}

function makeState(cfg) {
  return E.createAuctionState({ ...cfg, minTeams: 2, squadMin: SQUAD.size, squadMax: SQUAD.size,
    overseasMax: SQUAD.overseas, domesticMax: SQUAD.indian });
}

app.post('/api/rooms', auth, (req, res) => {
  const b = req.body || {};
  if (rooms.size >= 500) return res.status(503).json({ error: 'The server is full. Try again later.' });
  try {
    let code;
    do { code = String(crypto.randomInt(100000, 1000000)); } while (rooms.has(code));
    const cfg = {
      name: clean(b.name, 60) || `${req.user.username}'s auction`,
      budget: Number(b.budget ?? 100),
      timerSeconds: clamp(b.timerSeconds, 1, 60, 6),
      increment: clamp(b.increment, 0.1, 5, 0.25),
      maxTeams: Math.round(clamp(b.maxTeams, 2, 10, 8)),
    };
    rooms.set(code, { code, cfg, hostId: req.user.id, isPublic: b.isPublic !== false, approval: !!b.approval,
      state: makeState(cfg), participants: new Map(), bots: new Map(), banned: new Set(), chat: [],
      lastResult: null, secondRound: false, xi: new Map(), tick: null, idleSince: Date.now() });
    res.json({ code });
  } catch (e) { res.status(400).json({ error: e.message, code: e.code }); }
});

app.get('/api/rooms/:code', auth, (req, res) => {
  const r = rooms.get(req.params.code);
  if (!r) return res.status(404).json({ error: 'No room with that code. Check it with your host.' });
  res.json({ code: r.code });
});

app.get('/api/rooms', (_, res) => {
  res.json([...rooms.values()]
    .filter(r => r.isPublic && r.state.status === 'lobby' && [...r.participants.values()].some(p => p.online))
    .slice(0, 20)
    .map(r => ({ code: r.code, name: r.state.name, teams: Object.keys(r.state.teams).length, maxTeams: r.state.maxTeams })));
});

function view(r, viewerId) {
  const s = r.state, c = s.current;
  return {
    code: r.code, name: s.name, status: s.status, isHost: r.hostId === viewerId, approval: r.approval,
    config: { budget: s.budget, timerSeconds: s.timerSeconds, increment: s.increment, maxTeams: s.maxTeams,
      squadMax: s.squadMax, overseasMax: s.overseasMax, indianMax: s.domesticMax, xiOverseas: E.XI_OVERSEAS },
    teams: Object.values(s.teams).map(t => ({ id: t.id, name: t.name, colour: t.colour, abbr: t.abbr, purse: t.purse,
      squad: t.squad.map(pub), isMine: t.ownerId === viewerId, isBot: r.bots.has(t.id),
      online: r.bots.has(t.id) || !!r.participants.get(t.ownerId)?.online })),
    participants: [...r.participants.values()].map(p => ({ id: p.id, username: p.username, approved: p.approved, online: p.online })),
    current: c && { player: pub(c.player), base: c.base, bid: c.bid, bidderId: c.bidderId, opensAt: c.opensAt,
      endsAt: c.endsAt, remainingMs: c.remainingMs, bids: c.bids.slice(-6) },
    queueLength: s.queue.length, secondRound: r.secondRound, lastResult: r.lastResult && { ...r.lastResult, player: pub(r.lastResult.player) },
    // Rankings and scores go to the host only.
    summary: s.status === 'finished' && r.hostId === viewerId ? E.summary(s, r.xi) : null,
    xi: s.status === 'finished' ? {
      mine: r.xi.get(Object.values(s.teams).find(t => t.ownerId === viewerId)?.id) || [],
      waiting: Object.values(s.teams).filter(t => !r.xi.has(t.id)).map(t => t.name),
    } : null,
    chat: r.chat.slice(-60), serverTime: Date.now(),
  };
}

const httpServer = http.createServer(app);
const io = new Server(httpServer, { cors: { origin: CLIENT_ORIGIN }, maxHttpBufferSize: 1e4 });

io.use((socket, next) => {
  try { socket.user = jwt.verify(socket.handshake.auth?.token, JWT_SECRET); next(); }
  catch { next(new Error('auth')); }
});

const socketsIn = (code) => [...io.of('/').sockets.values()].filter(s => s.data.room === code);
const broadcast = (r) => socketsIn(r.code).forEach(s => s.emit('state', view(r, s.user.id)));

function finish(r) {
  E.finish(r.state);
  // Computer teams choose their XI straight away.
  for (const id of r.bots.keys()) if (r.state.teams[id]) r.xi.set(id, E.scoreSquad(r.state.teams[id].squad).xi);
  clearInterval(r.tick); r.tick = null;
}

// Record a settlement and move to the next lot (or end the auction).
function afterSettle(r, outcome, player) {
  const s = r.state;
  r.lastResult = { ...outcome, player, at: Date.now(), teamName: s.teams[outcome.teamId]?.name };
  const teams = Object.values(s.teams);
  if (teams.every(t => t.squad.length >= s.squadMax)) return finish(r);
  // One second chance for unsold players while any squad is short of an XI.
  if (!s.queue.length && !r.secondRound && s.unsold.length && teams.some(t => t.squad.length < s.squadMin)) {
    E.reAuction(s); r.secondRound = true;
  }
  if (!s.queue.length) return finish(r);
  E.nextPlayer(s, Date.now(), BREAK_MS);
}

// Computer franchises value each lot once, then bid up to that value.
function planBots(r) {
  const c = r.state.current;
  if (!c || r.state.status !== 'live') return;
  const now = Date.now();
  for (const [id, bot] of r.bots) {
    const t = r.state.teams[id];
    if (!t) continue;
    if (bot.lot !== c.player.id) {
      const perSlot = t.purse / Math.max(1, r.state.squadMax - t.squad.length);
      const quality = Math.pow(Math.max(0, c.player.rating - 60) / 30, 1.6);
      bot.lot = c.player.id;
      bot.limit = Math.min(t.purse, Math.max(c.base * (1 + Math.random()), perSlot * quality * (0.8 + Math.random() * 1.4)));
      bot.at = 0;
    }
    const min = c.bidderId ? c.bid + r.state.increment : c.base;
    if (c.bidderId === id || min > bot.limit) { bot.at = 0; continue; }
    const window = Math.min(3500, r.state.timerSeconds * 600);
    if (!bot.at) { bot.at = Math.max(now, c.opensAt) + 500 + Math.random() * window; continue; }
    if (now < bot.at) continue;
    bot.at = 0;
    try { E.placeBid(r.state, { teamId: id, amount: min }, now); broadcast(r); return; }
    catch { bot.limit = 0; } // squad full, overseas limit, etc.
  }
}

// Server-authoritative clock.
function startTick(r) {
  if (r.tick) return;
  r.tick = setInterval(() => {
    try {
      const player = r.state.current?.player;
      const out = E.settleIfExpired(r.state, Date.now());
      if (out) { afterSettle(r, out, player); broadcast(r); }
      else planBots(r);
    } catch (e) { console.error('tick', e); }
  }, 200);
}

const err = (code, message) => { throw new E.AuctionError(code, message); };

io.on('connection', (socket) => {
  const uid = socket.user.id;
  const room = () => rooms.get(socket.data.room);

  // Every handler goes through here: bad input can never crash the server.
  const on = (event, fn, { host } = {}) => socket.on(event, (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    try {
      const r = room();
      if (!r) err('NO_ROOM', 'Join a room first');
      if (host && r.hostId !== uid) err('FORBIDDEN', 'Only the host can do that');
      fn(r, payload || {});
      broadcast(r);
      reply({ ok: true });
    } catch (e) {
      socket.emit('error_msg', { message: e.message, code: e.code || 'ERROR' });
      reply({ error: e.message });
    }
  });

  socket.on('join_room', (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const r = rooms.get(String(payload?.code));
    if (!r) return reply({ error: 'Room not found. It may have closed.' });
    if (r.banned.has(uid)) return reply({ error: 'The host removed you from this room.' });
    socket.join(r.code);
    track(socket.user);
    socket.data.room = r.code;
    const p = r.participants.get(uid);
    if (p) p.online = true;
    else r.participants.set(uid, { id: uid, username: socket.user.username, approved: !r.approval || uid === r.hostId, online: true });
    reply({ ok: true });
    broadcast(r);
  });

  socket.on('disconnect', () => {
    const r = room();
    if (!r) return;
    track(socket.user);
    const p = r.participants.get(uid);
    if (p) p.online = socketsIn(r.code).some(s => s.user.id === uid);
    if (![...r.participants.values()].some(x => x.online)) r.idleSince = Date.now();
    broadcast(r);
  });

  const addTeam = (r, id, name, ownerId, look = {}) => {
    const teams = Object.values(r.state.teams);
    if (teams.some(t => t.name.toLowerCase() === name.toLowerCase())) err('NAME_TAKEN', 'Another team already has that name');
    const free = COLOURS.filter(c => !teams.some(t => t.colour === c));
    E.addTeam(r.state, { id, name, ownerId });
    Object.assign(r.state.teams[id], { colour: look.colour || free[0] || COLOURS[teams.length % COLOURS.length], abbr: look.abbr });
  };

  // Either an IPL franchise (by short code) or a team name of the player's own.
  on('claim_team', (r, { name, franchise }) => {
    const p = r.participants.get(uid);
    if (!p?.approved) err('NOT_APPROVED', 'Waiting for the host to let you in');
    const f = FRANCHISES.find(x => x.abbr === franchise);
    addTeam(r, 't_' + uid, f ? f.name : clean(name, 28) || `${p.username} XI`, uid, f);
  });

  on('add_bot', (r) => {
    const used = Object.values(r.state.teams).map(t => t.name);
    const name = BOT_NAMES.find(n => !used.includes(n));
    if (!name) err('FULL', 'No more computer teams available');
    const id = 'bot_' + crypto.randomBytes(4).toString('hex');
    addTeam(r, id, name, id);
    r.bots.set(id, {});
  }, { host: true });

  on('remove_bot', (r, { teamId }) => {
    if (r.state.status !== 'lobby' || !r.bots.delete(teamId)) err('STATE', 'That team cannot be removed');
    E.removeTeam(r.state, teamId);
  }, { host: true });

  on('approve', (r, { userId }) => {
    const p = r.participants.get(userId);
    if (!p) err('NO_USER', 'Player not found');
    p.approved = true;
  }, { host: true });

  on('remove_participant', (r, { userId }) => {
    if (userId === r.hostId) err('FORBIDDEN', 'The host cannot be removed');
    if (!r.participants.delete(userId)) err('NO_USER', 'Player not found');
    r.banned.add(userId);
    E.removeTeam(r.state, 't_' + userId);
    for (const s of socketsIn(r.code)) if (s.user.id === userId) {
      s.emit('removed'); s.leave(r.code); s.data.room = null;
    }
  }, { host: true });

  on('start', (r) => {
    if (r.state.status !== 'lobby') err('STATE', 'The auction has already started');
    r.state.queue = buildQueue(Object.keys(r.state.teams).length);
    E.startAuction(r.state);
    Object.assign(r.state.current, { opensAt: Date.now() + BREAK_MS, endsAt: Date.now() + BREAK_MS + r.state.timerSeconds * 1000 });
    startTick(r);
  }, { host: true });

  on('bid', (r, { amount }) => {
    // The team comes from the session, never from the client.
    const team = Object.values(r.state.teams).find(t => t.ownerId === uid);
    if (!team) err('NO_TEAM', 'You do not have a team in this room');
    E.placeBid(r.state, { teamId: team.id, amount }, Date.now());
  });

  const force = (fn) => (r) => {
    if (r.state.status !== 'live') err('STATE', 'Resume the auction first');
    const player = r.state.current?.player;
    afterSettle(r, fn(r.state, Date.now()), player);
  };
  on('mark_sold', force(E.markSold), { host: true });
  on('mark_unsold', force(E.markUnsold), { host: true });
  on('pause', (r) => E.pause(r.state, Date.now()), { host: true });
  on('resume', (r) => E.resume(r.state, Date.now()), { host: true });
  on('skip', (r) => {
    if (r.state.status !== 'live') err('STATE', 'Resume the auction first');
    E.skip(r.state, Date.now());
  }, { host: true });
  on('end', (r) => { if (r.state.status === 'lobby') err('STATE', 'Not started yet'); finish(r); }, { host: true });

  on('rematch', (r) => {
    if (r.state.status !== 'finished') err('STATE', 'Finish this auction first');
    const old = Object.values(r.state.teams);
    r.state = makeState(r.cfg);
    r.lastResult = null; r.secondRound = false; r.xi = new Map();
    r.bots.forEach((_, id) => r.bots.set(id, {}));
    old.forEach(t => addTeam(r, t.id, t.name, t.ownerId, { colour: t.colour, abbr: t.abbr }));
  }, { host: true });

  const needXI = (r) => {
    if (r.state.status !== 'finished') err('STATE', 'Finish the auction first');
    if (Object.keys(r.state.teams).every(id => r.xi.has(id))) err('LOCKED', 'Results are already in');
  };
  on('set_xi', (r, { ids }) => {
    needXI(r);
    const team = Object.values(r.state.teams).find(t => t.ownerId === uid);
    if (!team) err('NO_TEAM', 'You do not have a team in this room');
    E.checkXI(team.squad, ids);
    r.xi.set(team.id, ids);
  });
  on('auto_xi', (r) => {
    needXI(r);
    for (const t of Object.values(r.state.teams)) if (!r.xi.has(t.id)) r.xi.set(t.id, E.scoreSquad(t.squad).xi);
  }, { host: true });

  on('chat', (r, { text }) => {
    const msg = clean(text, 200);
    if (!msg) return;
    const now = Date.now();
    if (now - (socket.data.lastChat || 0) < 500) err('SLOW', 'Slow down a little');
    socket.data.lastChat = now;
    r.chat.push({ from: socket.user.username, text: msg, at: now });
    if (r.chat.length > 100) r.chat.shift();
  });
});

// Drop rooms nobody has been in for an hour.
setInterval(() => {
  for (const [code, r] of rooms) {
    if (![...r.participants.values()].some(p => p.online) && Date.now() - r.idleSince > 3600_000) {
      clearInterval(r.tick); rooms.delete(code);
    }
  }
}, 600_000).unref();

const WEB = path.join(__dirname, '../web/dist');
if (fs.existsSync(WEB)) {
  app.use(express.static(WEB));
  app.get(/^\/(?!api|socket\.io).*/, (_, res) => res.sendFile(path.join(WEB, 'index.html')));
}

httpServer.listen(PORT, () => console.log(`Listening on :${PORT}`));

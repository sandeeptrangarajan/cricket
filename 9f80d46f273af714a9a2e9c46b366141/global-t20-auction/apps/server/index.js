require('./dotenv-safe-noop');
const http = require('http');
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Server } = require('socket.io');
const E = require('@t20/engine');
const seedPlayers = require('../../seed/players.sample.json');

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

// ---- Storage. In-memory for this build; swap for Mongoose models (see README). ----
const users = new Map();     // email -> { id, email, username, hash }
const rooms = new Map();     // code -> { code, hostId, isPublic, state, participants: Map(userId -> {...}), chat: [], muted: Set }

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

const auth = (req, res, next) => {
  const h = req.headers.authorization || '';
  try { req.user = jwt.verify(h.replace('Bearer ', ''), JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Login required' }); }
};

app.get('/api/health', (_, res) => res.json({ ok: true }));

app.post('/api/auth/register', async (req, res) => {
  const { email, username, password } = req.body || {};
  if (!email || !username || !password || password.length < 8)
    return res.status(400).json({ error: 'Email, username and 8+ character password required' });
  if (users.has(email)) return res.status(409).json({ error: 'Email already registered' });
  const id = 'u_' + Math.random().toString(36).slice(2, 10);
  users.set(email, { id, email, username, hash: await bcrypt.hash(password, 10) });
  res.json({ token: sign(id, username), user: { id, username } });
});

app.post('/api/auth/login', async (req, res) => {
  const u = users.get((req.body || {}).email);
  if (!u || !(await bcrypt.compare(req.body.password, u.hash)))
    return res.status(401).json({ error: 'Invalid credentials' });
  res.json({ token: sign(u.id, u.username), user: { id: u.id, username: u.username } });
});

function sign(id, username) { return jwt.sign({ id, username }, JWT_SECRET, { expiresIn: '7d' }); }

// Six-digit room codes, unique among live rooms.
function newCode() {
  let c;
  do { c = String(100000 + Math.floor(Math.random() * 900000)); } while (rooms.has(c));
  return c;
}

app.post('/api/rooms', auth, (req, res) => {
  const b = req.body || {};
  try {
    const code = newCode();
    const state = E.createAuctionState({
      name: String(b.name || 'Untitled Auction').slice(0, 80),
      budget: Number(b.budget ?? 100),
      timerSeconds: Number(b.timerSeconds ?? 20),
      increment: Number(b.increment ?? 0.25),
      maxTeams: Number(b.maxTeams ?? 8),
      minTeams: 2,
      squadMax: Number(b.squadMax ?? 25),
      squadMin: Number(b.squadMin ?? 18),
      overseasMax: Number(b.overseasMax ?? 8),
      rtm: !!b.rtm,
      players: seedPlayers.map(p => ({ ...p })),
    });
    rooms.set(code, { code, hostId: req.user.id, isPublic: b.isPublic !== false, state,
      participants: new Map(), chat: [], muted: new Set(), tick: null });
    res.json({ code });
  } catch (e) { res.status(400).json({ error: e.message, code: e.code }); }
});

app.get('/api/rooms/:code', auth, (req, res) => {
  const r = rooms.get(req.params.code);
  if (!r) return res.status(404).json({ error: 'Room not found' });
  res.json(publicView(r, req.user.id));
});

app.get('/api/rooms', (_, res) => {
  res.json([...rooms.values()].filter(r => r.isPublic).map(r => ({
    code: r.code, name: r.state.name, status: r.state.status,
    teams: Object.keys(r.state.teams).length, maxTeams: r.state.maxTeams,
  })));
});

// Views are per-viewer: no one sees other owners' private data.
function publicView(r, viewerId) {
  const s = r.state;
  const c = s.current;
  return {
    code: r.code, name: s.name, status: s.status, isHost: r.hostId === viewerId,
    config: { budget: s.budget, timerSeconds: s.timerSeconds, increment: s.increment,
      maxTeams: s.maxTeams, squadMin: s.squadMin, squadMax: s.squadMax, overseasMax: s.overseasMax, rtm: s.rtm },
    teams: Object.values(s.teams).map(t => ({ id: t.id, name: t.name, ownerId: t.ownerId,
      purse: t.purse, count: t.squad.length, squad: t.squad,
      isMine: t.ownerId === viewerId })),
    participants: [...r.participants.values()].map(p => ({ id: p.id, username: p.username, approved: p.approved, online: p.online })),
    current: c && { player: c.player, base: c.base, bid: c.bid, bidderId: c.bidderId,
      endsAt: c.endsAt, remainingMs: Math.max(0, c.endsAt - Date.now()) },
    queueLength: s.queue.length, unsoldCount: s.unsold.length,
    history: s.history.slice(-50), summary: s.status === 'finished' ? E.summary(s) : null,
    chat: r.chat.slice(-100),
    serverTime: Date.now(),
  };
}

// ---- Realtime ----
const httpServer = http.createServer(app);
const io = new Server(httpServer, { cors: { origin: CLIENT_ORIGIN } });

io.use((socket, next) => {
  try { socket.user = jwt.verify(socket.handshake.auth.token, JWT_SECRET); next(); }
  catch { next(new Error('auth')); }
});

function broadcast(r) {
  io.to(r.code).emit('state', publicView(r, null));
}
// Per-viewer emit so isMine/isHost stay correct.
function broadcastAll(r) {
  for (const [sid, sock] of io.of('/').sockets) {
    if (sock.data.room === r.code) sock.emit('state', publicView(r, sock.user.id));
  }
}
function fail(socket, msg, code) { socket.emit('error_msg', { message: msg, code }); }

// Server-authoritative clock: settles expired blocks and advances the queue.
function startTick(r) {
  if (r.tick) return;
  r.tick = setInterval(() => {
    try {
      const now = Date.now();
      const out = E.settleIfExpired(r.state, now);
      if (out) {
        io.to(r.code).emit('block_result', out);
        if (r.state.queue.length === 0) E.finish(r.state);
        else E.nextPlayer(r.state, now + 2500); // brief SOLD/UNSOLD display pause
        broadcastAll(r);
      }
      if (r.state.status === 'finished') { clearInterval(r.tick); r.tick = null; }
    } catch (e) { console.error('tick', e); }
  }, 250);
}

io.on('connection', (socket) => {
  socket.on('join_room', ({ code }, ack) => {
    const r = rooms.get(String(code));
    if (!r) return ack?.({ error: 'Room not found' });
    socket.join(r.code);
    socket.data.room = r.code;
    const uid = socket.user.id;
    if (!r.participants.has(uid)) {
      r.participants.set(uid, { id: uid, username: socket.user.username, approved: uid === r.hostId, online: true });
    } else {
      r.participants.get(uid).online = true; // reconnect: restore identity and state
    }
    broadcastAll(r);
    ack?.({ ok: true });
  });

  socket.on('disconnect', () => {
    const r = rooms.get(socket.data.room);
    if (!r) return;
    const p = r.participants.get(socket.user.id);
    if (p) p.online = false;
    broadcastAll(r);
  });

  const withRoom = (fn) => (payload, ack) => {
    const r = rooms.get(socket.data.room);
    if (!r) return fail(socket, 'Join a room first', 'NO_ROOM');
    try { fn(r, payload || {}, ack); broadcastAll(r); }
    catch (e) { fail(socket, e.message, e.code || 'ERROR'); }
  };
  const isHost = (r) => r.hostId === socket.user.id ? null : (() => { throw new E.AuctionError('FORBIDDEN', 'Host only'); })();

  socket.on('claim_team', withRoom((r, { name, colour }) => {
    const p = r.participants.get(socket.user.id);
    if (!p || !p.approved) throw new E.AuctionError('NOT_APPROVED', 'Waiting for host approval');
    E.addTeam(r.state, { id: 't_' + socket.user.id, name: String(name || '').trim().slice(0, 40) || p.username, ownerId: socket.user.id });
    r.state.teams['t_' + socket.user.id].colour = colour || '#1e90ff';
  }));

  socket.on('approve', withRoom((r, { userId }) => {
    isHost(r);
    const p = r.participants.get(userId);
    if (!p) throw new E.AuctionError('NO_USER', 'Participant not found');
    p.approved = true;
  }));

  socket.on('remove_participant', withRoom((r, { userId }) => {
    isHost(r);
    if (userId === r.hostId) throw new E.AuctionError('FORBIDDEN', 'Cannot remove host');
    r.participants.delete(userId);
    delete r.state.teams['t_' + userId];
    for (const [sid, sock] of io.of('/').sockets) if (sock.user.id === userId && sock.data.room === r.code) sock.leave(r.code);
  }));

  socket.on('start', withRoom((r, _, ack) => {
    isHost(r);
    E.startAuction(r.state);
    startTick(r);
  }));

  socket.on('bid', withRoom((r, { amount }) => {
    // Team is resolved from the authenticated user, never from the client.
    const team = Object.values(r.state.teams).find(t => t.ownerId === socket.user.id);
    if (!team) throw new E.AuctionError('NO_TEAM', 'You do not own a team');
    E.placeBid(r.state, { teamId: team.id, amount }, Date.now());
    io.to(r.code).emit('bid_accepted', { teamName: team.name, amount: r.state.current.bid });
  }));

  socket.on('pause', withRoom((r) => { isHost(r); E.pause(r.state, Date.now()); }));
  socket.on('resume', withRoom((r) => { isHost(r); E.resume(r.state, Date.now()); }));
  socket.on('skip', withRoom((r) => { isHost(r); E.skip(r.state, Date.now()); }));
  const settleByHost = (r, outcome) => {
    io.to(r.code).emit('block_result', outcome);
    if (r.state.queue.length === 0) E.finish(r.state);
    else E.nextPlayer(r.state, Date.now() + 2500);
  };
  socket.on('mark_sold', withRoom((r) => { isHost(r); settleByHost(r, E.markSold(r.state, Date.now())); }));
  socket.on('mark_unsold', withRoom((r) => { isHost(r); settleByHost(r, E.markUnsold(r.state, Date.now())); }));
  socket.on('reauction', withRoom((r) => { isHost(r); E.reAuction(r.state); }));
  socket.on('end', withRoom((r) => { isHost(r); E.finish(r.state); }));

  socket.on('chat', withRoom((r, { text }) => {
    if (r.muted.has(socket.user.id)) throw new E.AuctionError('MUTED', 'You are muted');
    const msg = { from: socket.user.username, text: String(text || '').slice(0, 300), at: Date.now() };
    r.chat.push(msg);
    io.to(r.code).emit('chat', msg);
  }));
});

const port = PORT;
httpServer.listen(port, () => console.log(`API + realtime on :${port}`));

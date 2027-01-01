// Who has entered the game. Saved in Postgres when DATABASE_URL is set,
// otherwise kept in memory until the server restarts.
const startedAt = Date.now();
const memory = new Map();
let pool = null;
let ready = null;

if (process.env.DATABASE_URL) {
  const { Pool } = require('pg');
  pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, connectionTimeoutMillis: 5000 });
  pool.on('error', (e) => console.error('database', e.message));
}

// Creates the table once; tries again later if the database was unavailable.
function setup() {
  ready ||= pool.query(`CREATE TABLE IF NOT EXISTS visitors (
    id text PRIMARY KEY, name text NOT NULL,
    first_seen timestamptz NOT NULL DEFAULT now(), last_seen timestamptz NOT NULL DEFAULT now())`)
    .catch((e) => { ready = null; throw e; });
  return ready;
}

// Never blocks or breaks the game if saving fails.
function track(user) {
  const now = Date.now();
  const entry = memory.get(user.id);
  if (entry) entry.last = now;
  else {
    if (memory.size >= 10000) memory.delete(memory.keys().next().value);
    memory.set(user.id, { id: user.id, name: user.username, first: now, last: now });
  }
  if (!pool) return;
  setup()
    .then(() => pool.query(`INSERT INTO visitors (id, name) VALUES ($1, $2)
      ON CONFLICT (id) DO UPDATE SET last_seen = now()`, [user.id, user.username]))
    .catch((e) => console.error('could not save visitor:', e.message));
}

const fromMemory = (saved) => {
  const players = [...memory.values()].sort((a, b) => b.last - a.last);
  return { saved, since: startedAt, total: players.length, players };
};

async function history() {
  if (!pool) return fromMemory(false);
  try {
    await setup();
    const { rows: [t] } = await pool.query('SELECT count(*)::int AS total, min(first_seen) AS since FROM visitors');
    const { rows } = await pool.query('SELECT id, name, first_seen, last_seen FROM visitors ORDER BY last_seen DESC LIMIT 1000');
    return { saved: true, since: t.since ? t.since.getTime() : startedAt, total: t.total,
      players: rows.map(r => ({ id: r.id, name: r.name, first: r.first_seen.getTime(), last: r.last_seen.getTime() })) };
  } catch (e) {
    console.error('could not read visitors:', e.message);
    return { ...fromMemory(false), problem: 'The database cannot be reached' };
  }
}

module.exports = { track, history };

// Pure, framework-free auction engine. The server is the only authority:
// every mutation goes through these functions and returns a new state or an error.
const MIN_BUDGET = 50;   // ₹ Crore
const MAX_BUDGET = 120;

class AuctionError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

function createAuctionState({ name, budget, timerSeconds = 20, increment = 0.25,
  maxTeams = 10, minTeams = 2, squadMax = 25, squadMin = 18,
  overseasMax = 8, domesticMax = Infinity, rtm = false, players = [] }) {
  if (budget < MIN_BUDGET || budget > MAX_BUDGET)
    throw new AuctionError('BUDGET_RANGE', `Budget must be between ₹${MIN_BUDGET} and ₹${MAX_BUDGET} Cr`);
  if (maxTeams < minTeams || maxTeams > 20 || minTeams < 2)
    throw new AuctionError('TEAM_RANGE', 'Teams must be between 2 and 20');
  if (increment <= 0) throw new AuctionError('INCREMENT', 'Increment must be positive');
  return {
    name, budget, timerSeconds, increment, maxTeams, minTeams, squadMax, squadMin, overseasMax, rtm,
    status: 'lobby',            // lobby | live | paused | finished
    domesticMax,
    teams: {},                  // teamId -> { id, name, ownerId, purse, squad: [] }
    queue: players.map(p => ({ ...p })),
    unsold: [],
    current: null,              // { player, base, bid, bidderId, endsAt, bids: [] }
    history: [],
    seq: 0,
  };
}

function addTeam(state, { id, name, ownerId }) {
  if (state.status !== 'lobby') throw new AuctionError('LOCKED', 'Teams can only change in lobby');
  if (Object.keys(state.teams).length >= state.maxTeams) throw new AuctionError('FULL', 'Room is full');
  if (Object.values(state.teams).some(t => t.name.toLowerCase() === name.toLowerCase()))
    throw new AuctionError('NAME_TAKEN', 'Team name already used');
  if (Object.values(state.teams).some(t => t.ownerId === ownerId))
    throw new AuctionError('OWNER_HAS_TEAM', 'You already own a team in this room');
  state.teams[id] = { id, name, ownerId, purse: state.budget, squad: [] };
  return state;
}

function startAuction(state, now = Date.now()) {
  if (state.status !== 'lobby' && state.status !== 'paused') throw new AuctionError('STATE', 'Cannot start');
  if (Object.keys(state.teams).length < state.minTeams) throw new AuctionError('TEAMS', 'Not enough teams');
  state.status = 'live';
  return nextPlayer(state, now);
}

function pause(state, now) {
  if (state.status !== 'live') throw new AuctionError('STATE', 'Not live');
  state.status = 'paused';
  if (state.current) {
    state.current.remainingMs = Math.max(0, state.current.endsAt - now);
    state.current.breakMs = Math.max(0, state.current.opensAt - now);
  }
  return state;
}

function resume(state, now) {
  if (state.status !== 'paused') throw new AuctionError('STATE', 'Not paused');
  state.status = 'live';
  if (state.current) {
    state.current.endsAt = now + (state.current.remainingMs ?? state.timerSeconds * 1000);
    state.current.opensAt = now + (state.current.breakMs ?? 0);
  }
  return state;
}

// delayMs is a short break (to show SOLD / UNSOLD) before bidding opens.
function nextPlayer(state, now = Date.now(), delayMs = 0) {
  if (state.current) throw new AuctionError('BUSY', 'A player is already on the block');
  if (state.queue.length === 0) return finish(state);
  const player = state.queue.shift();
  state.current = {
    player, base: player.basePrice, bid: 0, bidderId: null,
    opensAt: now + delayMs, endsAt: now + delayMs + state.timerSeconds * 1000, bids: [],
  };
  return state;
}

// Bid validation: every rule the spec lists, checked on the server.
function placeBid(state, { teamId, amount }, now) {
  if (state.status !== 'live') throw new AuctionError('NOT_LIVE', 'Auction is not live');
  const c = state.current;
  if (!c) throw new AuctionError('NO_PLAYER', 'No player on the block');
  const team = state.teams[teamId];
  if (!team) throw new AuctionError('NO_TEAM', 'Unknown team');
  if (now < c.opensAt) throw new AuctionError('NOT_OPEN', 'Bidding opens in a moment');
  if (now >= c.endsAt) throw new AuctionError('EXPIRED', 'Bidding window has closed');
  if (c.bidderId === teamId) throw new AuctionError('ALREADY_HIGHEST', 'Your team is already the highest bidder');
  if (team.squad.length >= state.squadMax) throw new AuctionError('SQUAD_FULL', 'Squad is full');
  if (c.player.overseas && team.squad.filter(p => p.overseas).length >= state.overseasMax)
    throw new AuctionError('OVERSEAS_LIMIT', 'Overseas limit reached');
  if (!c.player.overseas && team.squad.filter(p => !p.overseas).length >= state.domesticMax)
    throw new AuctionError('INDIAN_LIMIT', 'Indian player limit reached');
  const minBid = c.bidderId ? c.bid + state.increment : c.base;
  // Amount is validated against the server's own minimum; client value is only a request.
  const amt = Math.round(Number(amount) * 100) / 100;
  if (!Number.isFinite(amt) || amt < minBid - 1e-9)
    throw new AuctionError('LOW_BID', `Minimum bid is ₹${minBid.toFixed(2)} Cr`);
  if (amt > team.purse + 1e-9) throw new AuctionError('INSUFFICIENT_PURSE', 'Exceeds remaining purse');
  // Keep at least enough purse to fill the minimum squad at base price.
  const reserve = Math.max(0, state.squadMin - team.squad.length - 1) * (state.minBasePrice ?? 0.5);
  if (team.purse - amt < reserve - 1e-9) throw new AuctionError('RESERVE', 'Bid would leave too little for squad minimum');
  c.bid = amt;
  c.bidderId = teamId;
  c.bids.push({ teamId, amount: amt, at: now });
  c.endsAt = now + state.timerSeconds * 1000; // timer resets on valid bid
  state.seq += 1;
  return state;
}

// Called by the server clock. Returns the outcome if the block closed, else null.
function settleIfExpired(state, now) {
  const c = state.current;
  if (state.status !== 'live' || !c || now < c.endsAt) return null;
  return settle(state, now);
}

function settle(state, now) {
  const c = state.current;
  if (!c) throw new AuctionError('NO_PLAYER', 'Nothing to settle');
  if (c.bidderId) {
    const team = state.teams[c.bidderId];
    team.purse = Math.round((team.purse - c.bid) * 100) / 100;
    team.squad.push({ ...c.player, price: c.bid });
    state.history.push({ type: 'sold', player: c.player.name, teamId: team.id, price: c.bid, at: now });
    state.current = null;
    return { type: 'sold', teamId: team.id, price: c.bid };
  }
  state.unsold.push(c.player);
  state.history.push({ type: 'unsold', player: c.player.name, at: now });
  state.current = null;
  return { type: 'unsold' };
}

// Host forced actions
// Host overrides return the settlement outcome, not the state.
function markSold(state, now) {
  if (!state.current || !state.current.bidderId)
    throw new AuctionError('NO_BID', 'Cannot mark sold without a bid; use mark unsold');
  return settle(state, now);
}
function markUnsold(state, now) {
  if (!state.current) throw new AuctionError('NO_PLAYER', 'Nothing on the block');
  state.current.bidderId = null;
  state.current.bid = 0;
  return settle(state, now);
}
function reBid(state, now) {
  // Restart the bidding window for the current player with no bids.
  if (!state.current) throw new AuctionError('NO_PLAYER', 'Nothing on the block');
  Object.assign(state.current, { bid: 0, bidderId: null, bids: [], endsAt: now + state.timerSeconds * 1000 });
  return state;
}
function skip(state, now) {
  if (!state.current) throw new AuctionError('NO_PLAYER', 'Nothing on the block');
  state.queue.push(state.current.player);
  state.current = null;
  return nextPlayer(state, now);
}
function reAuction(state) {
  if (state.current) throw new AuctionError('BUSY', 'Finish current player first');
  state.queue.push(...state.unsold);
  state.unsold = [];
  return state;
}
function finish(state) {
  state.status = 'finished';
  state.current = null;
  return state;
}

// Removing a franchise voids its standing bid.
function removeTeam(state, teamId) {
  delete state.teams[teamId];
  if (state.current && state.current.bidderId === teamId) Object.assign(state.current, { bid: 0, bidderId: null });
  return state;
}

// ---- Playing XI ----
const XI_OVERSEAS = 4;
const isBowler = (p) => /bowler|All-rounder/i.test(p.role || '');

// Eleven players, or fewer only when the squad cannot field eleven.
function xiSize(squad) {
  const overseas = squad.filter(p => p.overseas).length;
  return Math.min(11, squad.length - overseas + Math.min(overseas, XI_OVERSEAS));
}

// Team score for a chosen XI: game ratings plus keeper and bowling bonuses.
function rateXI(xi) {
  const keeper = xi.some(p => p.role === 'Wicketkeeper');
  const bowling = xi.filter(isBowler).length;
  const score = xi.reduce((n, p) => n + (p.rating || 0), 0) + (keeper ? 25 : 0) + (bowling >= 5 ? 25 : 0);
  return { score, xi: xi.map(p => p.id), keeper, bowling };
}

function checkXI(squad, ids) {
  const chosen = [...new Set(Array.isArray(ids) ? ids : [])].map(id => squad.find(p => p.id === id));
  if (chosen.some(p => !p)) throw new AuctionError('XI_UNKNOWN', 'Pick players from your own squad');
  if (chosen.length !== xiSize(squad)) throw new AuctionError('XI_SIZE', `Pick exactly ${xiSize(squad)} players`);
  if (chosen.filter(p => p.overseas).length > XI_OVERSEAS)
    throw new AuctionError('XI_OVERSEAS', `Only ${XI_OVERSEAS} overseas players can be in the XI`);
  return rateXI(chosen);
}

// Best legal XI, used for computer teams and players who do not choose.
function scoreSquad(squad) {
  const pool = [...squad].sort((a, b) => (b.rating || 0) - (a.rating || 0));
  const xi = [];
  const take = (match, count) => {
    for (const p of pool) {
      if (count <= 0 || xi.length >= 11) return;
      if (xi.includes(p) || !match(p)) continue;
      if (p.overseas && xi.filter(x => x.overseas).length >= XI_OVERSEAS) continue;
      xi.push(p); count--;
    }
  };
  take(p => p.role === 'Wicketkeeper', 1);
  take(isBowler, 4);
  take(() => true, 11);
  return rateXI(xi);
}

// chosen: Map(teamId -> XI ids). Teams without a choice are unranked (score null).
function summary(state, chosen) {
  const teams = Object.values(state.teams).map(t => ({
    id: t.id, name: t.name, purse: t.purse,
    spent: Math.round((state.budget - t.purse) * 100) / 100, count: t.squad.length,
    ...(!chosen ? scoreSquad(t.squad) : chosen.has(t.id) ? checkXI(t.squad, chosen.get(t.id)) : { score: null, xi: [] }),
  })).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.purse - a.purse);
  const sold = state.history.filter(h => h.type === 'sold');
  const prices = sold.map(h => h.price);
  return {
    teams,
    complete: teams.every(t => t.score !== null),
    sold: sold.length,
    unsold: state.unsold.length,
    total: prices.reduce((a, b) => a + b, 0),
    highest: sold.reduce((m, h) => (!m || h.price > m.price ? h : m), null),
    average: prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : 0,
  };
}

module.exports = {
  AuctionError, MIN_BUDGET, MAX_BUDGET, createAuctionState, addTeam, startAuction,
  pause, resume, nextPlayer, placeBid, settleIfExpired, settle, markSold, markUnsold,
  reBid, skip, reAuction, finish, summary, removeTeam, scoreSquad, xiSize, checkXI, XI_OVERSEAS,
};

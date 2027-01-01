const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./index');

const players = [
  { id: 'p1', name: 'Sample A', basePrice: 1, overseas: false },
  { id: 'p2', name: 'Sample B', basePrice: 2, overseas: true },
];
const setup = () => {
  let s = E.createAuctionState({ name: 't', budget: 100, timerSeconds: 10, increment: 0.5, players, squadMin: 1 });
  E.addTeam(s, { id: 'a', name: 'Alpha', ownerId: 'u1' });
  E.addTeam(s, { id: 'b', name: 'Beta', ownerId: 'u2' });
  return s;
};

test('rejects budget outside 50-120 Cr', () => {
  assert.throws(() => E.createAuctionState({ name: 'x', budget: 49 }), { code: 'BUDGET_RANGE' });
  assert.throws(() => E.createAuctionState({ name: 'x', budget: 121 }), { code: 'BUDGET_RANGE' });
});

test('one owner cannot own two teams', () => {
  const s = setup();
  assert.throws(() => E.addTeam(s, { id: 'c', name: 'Gamma', ownerId: 'u1' }), { code: 'OWNER_HAS_TEAM' });
});

test('bids must meet base then increment', () => {
  const s = setup(); E.startAuction(s, 0);
  assert.throws(() => E.placeBid(s, { teamId: 'a', amount: 0.5 }, 0), { code: 'LOW_BID' });
  E.placeBid(s, { teamId: 'a', amount: 1 }, 0);
  assert.throws(() => E.placeBid(s, { teamId: 'b', amount: 1.25 }, 0), { code: 'LOW_BID' });
  E.placeBid(s, { teamId: 'b', amount: 1.5 }, 0);
  assert.equal(s.current.bidderId, 'b');
});

test('highest bidder cannot raise own bid', () => {
  const s = setup(); E.startAuction(s, 0);
  E.placeBid(s, { teamId: 'a', amount: 1 }, 0);
  assert.throws(() => E.placeBid(s, { teamId: 'a', amount: 1.5 }, 0), { code: 'ALREADY_HIGHEST' });
});

test('bid after server deadline is rejected even if client thinks it is open', () => {
  const s = setup(); E.startAuction(s, 0);
  assert.throws(() => E.placeBid(s, { teamId: 'a', amount: 1 }, 10_000), { code: 'EXPIRED' });
});

test('valid bid resets the countdown', () => {
  const s = setup(); E.startAuction(s, 0);
  E.placeBid(s, { teamId: 'a', amount: 1 }, 9_000);
  assert.equal(s.current.endsAt, 19_000);
});

test('cannot exceed purse', () => {
  const s = setup(); E.startAuction(s, 0);
  s.teams.a.purse = 3;
  assert.throws(() => E.placeBid(s, { teamId: 'a', amount: 3.5 }, 0), /INSUFFICIENT_PURSE|purse/);
});

test('sold deducts purse exactly once and assigns player', () => {
  const s = setup(); E.startAuction(s, 0);
  E.placeBid(s, { teamId: 'a', amount: 1.5 }, 0);
  const out = E.settleIfExpired(s, 10_000);
  assert.deepEqual(out, { type: 'sold', teamId: 'a', price: 1.5 });
  assert.equal(s.teams.a.purse, 98.5);
  assert.equal(s.teams.a.squad.length, 1);
  assert.equal(s.current, null);
});

test('no bids yields unsold and player goes to unsold pool', () => {
  const s = setup(); E.startAuction(s, 0);
  assert.deepEqual(E.settleIfExpired(s, 10_000), { type: 'unsold' });
  E.nextPlayer(s, 10_000);
  E.settleIfExpired(s, 20_000);
  E.reAuction(s);
  assert.equal(s.queue.length, 2);
});

test('pause and resume preserve remaining time', () => {
  const s = setup(); E.startAuction(s, 0);
  E.pause(s, 4_000);
  E.resume(s, 100_000);
  assert.equal(s.current.endsAt, 106_000);
});

test('finishes when queue is empty', () => {
  const s = setup(); E.startAuction(s, 0);
  E.settleIfExpired(s, 10_000);
  E.nextPlayer(s, 10_000);
  E.settleIfExpired(s, 20_000);
  E.nextPlayer(s, 20_000);
  assert.equal(s.status, 'finished');
});

test('summary reports spend and counts', () => {
  const s = setup(); E.startAuction(s, 0);
  E.placeBid(s, { teamId: 'a', amount: 2 }, 0);
  E.settleIfExpired(s, 10_000);
  const sum = E.summary(s);
  assert.equal(sum.sold, 1);
  assert.equal(sum.teams.find(t => t.id === 'a').spent, 2);
});

test('no bids during the break before a lot opens', () => {
  const s = setup(); s.status = 'live'; E.nextPlayer(s, 0, 3000);
  assert.throws(() => E.placeBid(s, { teamId: 'a', amount: 1 }, 1000), { code: 'NOT_OPEN' });
  E.placeBid(s, { teamId: 'a', amount: 1 }, 3000);
});

test('removing the leading team voids its bid', () => {
  const s = setup(); E.startAuction(s, 0);
  E.placeBid(s, { teamId: 'a', amount: 1 }, 0);
  E.removeTeam(s, 'a');
  assert.deepEqual(E.settleIfExpired(s, 10_000), { type: 'unsold' });
});

test('squad score counts at most 4 overseas players in the XI', () => {
  const squad = Array.from({ length: 8 }, (_, i) => ({ id: 'o' + i, rating: 90, overseas: true, role: 'Batter' }));
  assert.equal(E.scoreSquad(squad).xi.length, 4);
});

test('squad allows at most 13 Indians and 5 overseas', () => {
  const s = E.createAuctionState({ name: 't', budget: 100, squadMin: 1, overseasMax: 5, domesticMax: 13,
    players: [{ id: 'x', basePrice: 1, overseas: false }] });
  E.addTeam(s, { id: 'a', name: 'A', ownerId: '1' }); E.addTeam(s, { id: 'b', name: 'B', ownerId: '2' });
  s.teams.a.squad = Array.from({ length: 13 }, () => ({ overseas: false }));
  E.startAuction(s, 0);
  assert.throws(() => E.placeBid(s, { teamId: 'a', amount: 1 }, 0), { code: 'INDIAN_LIMIT' });
});

test('playing XI needs 11 with no more than 4 overseas', () => {
  const squad = Array.from({ length: 18 }, (_, i) => ({ id: 'p' + i, rating: 70, overseas: i < 5, role: 'Batter' }));
  assert.throws(() => E.checkXI(squad, squad.slice(0, 11).map(p => p.id)), { code: 'XI_OVERSEAS' });
  assert.throws(() => E.checkXI(squad, squad.slice(5, 15).map(p => p.id)), { code: 'XI_SIZE' });
  assert.equal(E.checkXI(squad, squad.slice(1, 12).map(p => p.id)).xi.length, 11);
});

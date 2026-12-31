# Global T20 Auction

A real-time multiplayer cricket auction. Hosts create rooms, teams bid live, and the
server settles every player.

## Layout
- `packages/engine`: pure auction rules (budgets, bid validation, timers, settlement) with unit tests
- `apps/server`: Express REST API (auth, rooms) and Socket.IO realtime layer, with an end-to-end test
- `apps/web`: React + Vite client
- `seed/players.sample.json`: SAMPLE data only. Not real players or prices.

## Run locally
    npm install
    npm run dev:server          # http://localhost:4000
    npm --prefix apps/web run dev   # http://localhost:5173 (copy apps/web/.env.example to .env)

## Test
    node --test packages/engine/auction.test.js
    cd apps/server && node --test --test-force-exit e2e.test.js

## Rules enforced on the server
- Budget ₹50–120 Cr; 2–20 teams; one team per owner
- Bids must meet base or current + increment; highest bidder cannot raise own bid
- Bids rejected after the server deadline; a valid bid resets the countdown
- Purse, squad max and overseas limits checked on every bid
- Team identity comes from the authenticated session, never the client payload
- Only the host can approve, start, pause, skip, sell, re-auction or end

## Known gaps (not yet built)
- **Persistence:** users and rooms are in memory and lost on restart. Next step: Mongoose models for Users, Auctions, Teams, Bids, Results, ChatMessages.
- **Player database:** only 6 SAMPLE players. Verified data and CSV/Excel import are not built.
- **Right to Match, PDF/Excel export, analytics charts, spectator mode, image upload, team logos and colours:** not built.
- **Playing XI / impact player arrangement:** not built.
- **Chat moderation:** mute is enforced in the engine path but has no UI yet; message removal is not built.
- **Host approval is basic:** no pending list in the UI beyond the lobby.
- **Auth:** JWT in localStorage; no refresh tokens or password reset.

# Global T20 Auction

A real-time multiplayer cricket auction game. One person hosts, friends join from an
invite link, everyone bids live, and the strongest XI wins.

## Play
1. Enter your name and create a room.
2. Share the invite link. Add computer teams if you want more rivals.
3. Each player creates a team; the host starts the auction.
4. Results rank teams by the game points of their best XI, plus bonuses
   for a wicketkeeper and five bowling options.

## Run locally
    npm ci
    npm run build && npm start        # http://localhost:4000

For live reload, run `npm run dev:server` and `npm run dev:web` (http://localhost:5173).

## Test
    npm test

## Deploy on Render
New > Blueprint and pick this repo (uses `render.yaml`), or create one Web Service:
- Build: `npm ci --include=dev && npm run build`
- Start: `npm start`
- Health check: `/api/health`
- Environment: `JWT_SECRET` set to a long random string

One service runs both the website and the realtime server.

## Players and images
250 real international players from 20 countries. Names, countries and roles follow the 2026 T20 World Cup squad lists.
Game points and base prices are values made up for the game, not real statistics.
No photos are included; see `apps/web/public/players/README.txt` to add your own.

## Entry music
An original tune plays after "Enter the auction". To use your own licensed song, add it as `apps/web/public/entry.mp3`.

## Limits
- Rooms are kept in memory. A restart or redeploy ends running games.
- Render's free plan sleeps when idle, so the first visit can take about a minute.

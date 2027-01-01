# Global T20 Auction

A real-time multiplayer cricket auction game. One person hosts, friends join from an
invite link, everyone bids live, and the strongest XI wins.

## Play
1. Enter your name, create a room and share the invite link (add computer teams if you like).
2. Each player creates a team and the host starts the auction.
3. Build a squad of 18: up to 13 Indian and 5 overseas players.
4. Pick your playing XI (at most 4 overseas). Only the host sees the final rankings; the score uses
   hidden game ratings plus bonuses for a wicketkeeper and five bowling options.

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
439 real players from the 2026 T20 World Cup and IPL 2027 squads.
Hidden ratings and base prices are values made up for the game, not real statistics.
No photos are included; see `apps/web/public/players/README.txt` to add your own.

## Entry music
An original tune plays after "Enter the auction". To use your own licensed song, add it as `apps/web/public/entry.mp3`.

## Admin page
Set the `ADMIN_KEY` environment variable, then open `/admin`. It shows who is online, the rooms,
and everyone who has entered. Set `DATABASE_URL` to a Postgres database to keep entries
across restarts; without it they are held in memory only.

## Limits
- Rooms are kept in memory. A restart or redeploy ends running games.
- Render's free plan sleeps when idle, so the first visit can take about a minute.

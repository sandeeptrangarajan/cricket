# Deploying Global T20 Auction

Vercel serves static frontends. Socket.IO needs a long-lived server, so the backend
goes on Render, Railway or Fly.io. The frontend goes on Vercel.

## 1. Push to GitHub
    git init && git add . && git commit -m "Global T20 Auction"
    gh repo create global-t20-auction --public --source=. --push

## 2. Backend on Render
- New > Blueprint, pick the repo (uses render.yaml), or a Web Service with:
  - Root directory: apps/server
  - Build: cd ../.. && npm install
  - Start: node index.js
- Env vars: JWT_SECRET (long random string), CLIENT_ORIGIN (set after step 3)
- Note the URL, e.g. https://t20-auction-server.onrender.com

## 3. Frontend on Vercel
- Import the repo, set Root Directory to apps/web
- Env var: VITE_API_URL=https://t20-auction-server.onrender.com
- Deploy, then copy the Vercel URL back into the server's CLIENT_ORIGIN and redeploy the server

## 4. Verify
- GET <backend>/api/health returns {"ok":true}
- Open the Vercel site in two browsers, register two accounts, create a room, join, approve, start.

## Before real users
- Replace the in-memory store with MongoDB (see README "Persistence").
- Load verified player data via the import path, replacing the SAMPLE entries.

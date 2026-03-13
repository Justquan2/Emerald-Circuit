# Emerald Circuit 🎲

A web-hosted, **mobile-browser-first** competitive dominoes app (Android + iPhone/iPad).

## Features

- **1v1 Play** — Ranked and Unranked
- **Draw Mode** — 3 or 4 players, always ranked
- **All-Fives scoring** with spinner mechanic (Double-6 set, 7 tiles/hand)
- **Elo rating system** — separate lanes for 1v1 and Draw, soft inactivity decay
- **Season standings** — manual admin-controlled seasons, points-based
- **Events** — Tournaments and Special Events with opt-in per table
- **Target score multipliers** (anti-farming + boost for long games)
- **Invite-based matchmaking** with ready-check lobbies
- **Real-time online presence** panel
- **Master Admin control panel** — players, stats, seasons, events, matches, audit logs, theme
- **Moderator sub-panel** with toggle-based permissions
- **Global theme editor** — accent colors, logos, preview + publish

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS |
| Backend | Node.js + Express + Socket.io + TypeScript |
| Database | PostgreSQL (Prisma ORM) |
| Auth | JWT |
| Real-time | Socket.io |

## Quick Start (Docker)

```bash
# Copy and configure environment
cp backend/.env.example backend/.env
# Edit backend/.env with your JWT_SECRET

# Start all services
docker compose up --build

# Frontend:  http://localhost:5173
# Backend:   http://localhost:3001
```

## Development

### Backend
```bash
cd backend
npm install
cp .env.example .env
# Edit .env — set DATABASE_URL and JWT_SECRET
npx prisma migrate dev
npm run dev
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Game Rules

- **Set:** Double-6 (28 tiles), 7 tiles per player
- **Scoring:** All-Fives — score when open ends sum to a multiple of 5; doubles count double
- **Spinner:** First double played becomes the spinner, enabling up to 4 arms
- **Match win:** First to reach target score (default 250, configurable 100–500)
- **Turn timer:** Host sets 15–120 seconds; timeout = loss

## Rating System

- Elo displayed as whole numbers; stored with precision
- Elo never resets; separate 1v1 and Draw lanes
- Inactivity decay after 21-day grace period (floor: 1000)
- K-factor configurable by Master Admin

## Admin

First registered user can be promoted to `MASTER_ADMIN` via database.  
Master Admin can then promote others to `MODERATOR` and configure permissions.

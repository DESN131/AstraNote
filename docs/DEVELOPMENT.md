# Development Guide

## Requirements

- Node.js 24 LTS or newer
- npm 11 or newer
- A native build toolchain if `better-sqlite3` needs to compile on the target
  platform

## First setup

```powershell
Copy-Item .env.example .env
npm install
npm run db:migrate
npm run dev
```

The app is available at `http://localhost:3000`, and collaboration uses
`ws://localhost:1234`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js and Hocuspocus in development |
| `npm run build` | Create a production Next.js build |
| `npm start` | Start the custom production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript without emitting files |
| `npm test` | Run unit and integration tests |
| `npm run test:e2e` | Run Playwright tests |
| `npm run db:generate` | Generate a Drizzle migration |
| `npm run db:migrate` | Apply pending migrations |

## Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_PATH` | `./data/astranote.db` | SQLite database location |
| `PORT` | `3000` | Next.js HTTP port |
| `COLLAB_PORT` | `1234` | Hocuspocus WebSocket port |
| `NEXT_PUBLIC_COLLAB_URL` | `ws://localhost:1234` | Browser collaboration URL |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated origin allowlist |

## Data ownership

SQLite and its `-wal`/`-shm` files must remain on a local filesystem or a volume
that provides reliable POSIX/Windows file locking. Do not place the active
database on an eventually consistent network share.

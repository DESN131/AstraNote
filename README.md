# AstraNote

AstraNote is a single-user, local-first web notebook built with Next.js, SQLite,
Yjs, and Hocuspocus. It supports plain text and Markdown notes, real-time
synchronization across browser tabs and devices, a trash view, search, and file
or full-library import/export.

## Included

- Notion-like responsive workspace with a Codex-inspired dark theme and a
  persistent light theme.
- Markdown and plain-text notes with a desktop split editor/preview experience.
- Conflict-free multi-device editing, remote cursors, device presence, and
  offline editing for the currently open page.
- SQLite-backed search, recycle bin, single-note import/export, and ZIP backup
  restore.
- Node.js and Docker deployment paths with automatic SQLite migrations. Docker
  stores its database directly in the project's `data/` directory.

## Quick start

```powershell
Copy-Item .env.example .env
npm install
npm run db:migrate
npm run dev
```

Open `http://localhost:3000`. The collaboration WebSocket listens on port
`1234` by default. When opening the app from another device, set
`ALLOWED_ORIGINS` to include the browser-facing HTTP origin.

## Documentation

- [Product specification](docs/PRODUCT_SPEC.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Architecture](docs/ARCHITECTURE.md)
- [HTTP API](docs/API.md)
- [Development guide](docs/DEVELOPMENT.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Testing guide](docs/TESTING.md)

## Security

AstraNote intentionally has no accounts or authentication. Keep it bound to a
trusted machine or network. If you expose it beyond localhost, put it behind a
TLS-enabled reverse proxy with access control.

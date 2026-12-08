# Deployment Guide

## Local Node.js deployment

```powershell
Copy-Item .env.example .env
npm ci
npm run db:migrate
npm run build
npm start
```

The HTTP service listens on `PORT` and the collaboration service listens on
`COLLAB_PORT`. The browser normally derives the collaboration URL from the page
host and port `1234`; set `NEXT_PUBLIC_COLLAB_URL` only for a reverse proxy or a
different external WebSocket host.

## Docker

Docker Compose bind-mounts the project's `data/` directory at `/data`, so the
SQLite database is visible directly at `data/astranote.db` on the host. Both the
application and collaboration ports must be reachable from browsers when they
connect directly.

```powershell
New-Item -ItemType Directory -Force data
docker compose up -d --build
```

To move the database manually, stop the container and copy the whole `data/`
directory. The SQLite database, WAL file, and shared-memory file should be kept
together.

Docker settings can be overridden from the project `.env` file:

| Variable | Default | Purpose |
| --- | --- | --- |
| `ASTRANOTE_IMAGE` | `astranote:latest` | Built and running image tag |
| `ASTRANOTE_DATA_DIR` | `./data` | Host directory bind-mounted to `/data` |
| `ASTRANOTE_DATABASE_PATH` | `/data/astranote.db` | Database path inside the container |
| `ASTRANOTE_HTTP_PORT` | `3000` | Web port published on the host |
| `ASTRANOTE_PORT` | `3000` | Web port inside the container |
| `ASTRANOTE_COLLAB_PUBLIC_PORT` | `1234` | WebSocket port published on the host |
| `ASTRANOTE_COLLAB_PORT` | `1234` | WebSocket port inside the container |
| `ASTRANOTE_ALLOWED_ORIGINS` | `http://localhost:3000` | Explicit cross-host Origin allowlist |

With no `.env` file, the documented defaults are used. Values in `.env` replace
the `${ASTRANOTE_*}` defaults; exported PowerShell variables take precedence
over `.env` during Compose interpolation.

When accessing the app as `http://192.168.1.20:3000`, the browser derives the
WebSocket address as `ws://192.168.1.20:1234`. Collaboration accepts this
same-host origin automatically, including when the LAN IP changes.
`ALLOWED_ORIGINS` is only needed when the browser page and WebSocket service use
different hostnames.

If a reverse proxy exposes the collaboration service at a different URL, set
`NEXT_PUBLIC_COLLAB_URL` before running `next build`, because Next.js inlines
public environment values into the browser bundle.

## Exposure warning

AstraNote has no authentication. For local use, bind it to localhost. For access
from a phone or another host, use a trusted private network and a reverse proxy
that provides TLS and access control. Ensure WebSocket upgrade requests are
forwarded to the collaboration port.

## Backup

Use the application's ZIP export for portable logical backups. For database-level
backups, stop the service or use SQLite's online backup mechanism. Copying an
active database without its WAL file can produce an incomplete backup.

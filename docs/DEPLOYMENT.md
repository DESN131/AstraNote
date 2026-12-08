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
`COLLAB_PORT`. Set `NEXT_PUBLIC_COLLAB_URL` to the URL reachable by the browser.

## Docker

Docker Compose mounts a named volume at `/data` and persists the SQLite database
outside the container. Both the application and collaboration ports must be
reachable from browsers when they connect directly.

## Exposure warning

AstraNote has no authentication. For local use, bind it to localhost. For access
from a phone or another host, use a trusted private network and a reverse proxy
that provides TLS and access control. Ensure WebSocket upgrade requests are
forwarded to the collaboration port.

## Backup

Use the application's ZIP export for portable logical backups. For database-level
backups, stop the service or use SQLite's online backup mechanism. Copying an
active database without its WAL file can produce an incomplete backup.

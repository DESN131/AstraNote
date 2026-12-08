# AstraNote Implementation Plan

## Delivered scope

| Area | Implementation |
| --- | --- |
| Application shell | Responsive Next.js App Router workspace with dark/light themes |
| Note model | Plain text and Markdown, separate title/body, SQLite materialization |
| Collaboration | Yjs Y.Doc, CodeMirror binding, Hocuspocus WebSocket server |
| Offline editing | IndexedDB persistence and reconnect merge for the open note |
| Presence | Device identity, online-device indicators, remote cursor/selection |
| Search | FTS5 trigram with short-query LIKE fallback |
| Lifecycle | Create, edit, search, trash, restore, permanent delete, empty trash |
| Portability | Single `.md`/`.txt` import/export and versioned ZIP backup restore |
| Deployment | Node custom server, automatic migrations, Docker Compose |
| Quality gates | ESLint, TypeScript, SQLite integration tests, production build |

## Execution phases

1. Establish product, architecture, API, development, deployment, and testing
   documentation.
2. Create the Next.js/TypeScript project baseline and shared type contracts.
3. Implement SQLite schema, migrations, repository, FTS search, and APIs.
4. Implement the Yjs document model and Hocuspocus persistence server.
5. Implement the CodeMirror editor, IndexedDB recovery, presence, and preview.
6. Implement the responsive shell, themes, search, dialogs, and file workflows.
7. Validate multi-session synchronization, deletion behavior, mobile layout,
   production server startup, and Docker configuration.

## Acceptance criteria

- Two browser sessions on the same note converge without overwriting changes.
- Reconnecting after a network interruption reconciles local changes.
- A stale client receiving a remote trash action becomes read-only.
- Refreshing a page shows the latest SQLite-persisted title and body.
- Chinese and English searches return matching active or trashed notes.
- ZIP backup restore never overwrites existing note IDs.
- Production `npm start` passes health checks and applies migrations.
- Desktop and 390px mobile layouts have no horizontal overflow.

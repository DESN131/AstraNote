# AstraNote Architecture

## Runtime composition

The production process is a custom Node server that starts:

- the Next.js HTTP application on port `3000`;
- the Hocuspocus WebSocket collaboration service on port `1234`.

Both services share one `better-sqlite3` connection in one process. This is
required because Hocuspocus keeps active Yjs documents in memory while SQLite
stores durable snapshots and materialized note rows.

## Client architecture

- Next.js App Router renders the initial application shell.
- CodeMirror 6 provides the text editor.
- `y-codemirror.next` binds the editor to a Yjs `Y.Text`.
- `y-indexeddb` restores local updates before the editor is mounted.
- `@hocuspocus/provider` synchronizes the Y.Doc and awareness data over
  WebSocket.
- React Markdown renders Markdown previews. Plain notes render in a preformatted
  text surface.

Each note uses:

- `content`: `Y.Text`;
- `title`: `Y.Text`;
- `meta.format`: `Y.Map<"plain" | "markdown">`.

## Persistence

`notes` stores metadata and materialized title/body/format values. These values
support list rendering, search, import/export, and non-collaborative API access.

`note_yjs_state` stores the latest binary Yjs snapshot for each note. Hocuspocus
loads this state when a note is opened. If no state exists, the server builds a
new Y.Doc from the materialized row.

On store, the collaboration service decodes the Y.Doc, updates the materialized
note row and FTS index in one transaction, and writes the new snapshot.

## Search

FTS5 uses the `trigram` tokenizer for substring search, including Chinese text.
Queries shorter than three Unicode characters fall back to `LIKE` against title
and body. Active and trash views are filtered independently.

## Offline and reconnect

The browser persists Yjs updates in IndexedDB. The editor remains available when
the WebSocket disconnects. On reconnect, Yjs exchanges state vectors and merges
both sides. Awareness data is not persisted.

## Security boundary

There is no identity or authentication layer. HTTP and WebSocket handlers check
allowed origins and note existence, but they cannot protect an exposed network.
Deployments that need LAN or internet access must add transport security and
access control at a reverse proxy.

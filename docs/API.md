# AstraNote HTTP API

All endpoints return JSON unless noted. Validation failures use HTTP `400`,
missing records use `404`, and unexpected server failures use `500`.

Errors use:

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Readable error message"
  }
}
```

## Notes

### `GET /api/notes`

Query parameters:

- `view`: `active` (default) or `trash`.
- `q`: optional title/body search string.

Returns `{ "notes": NoteSummary[] }`, ordered by `updatedAt` descending.

### `POST /api/notes`

Body:

```json
{
  "title": "Untitled",
  "format": "markdown"
}
```

Both fields are optional. Returns `{ "note": Note }` with status `201`.

### `GET /api/notes/:id`

Returns `{ "note": Note }`. Trashed notes remain fetchable for recovery and
export.

### `GET /api/notes/:id/state`

Returns the current Yjs snapshot as `application/octet-stream`. This is an
optional bootstrap path when IndexedDB has no local state.

### `DELETE /api/notes/:id`

Moves an active note to trash. Returns `{ "ok": true }`.

### `POST /api/notes/:id/restore`

Restores a trashed note. Returns `{ "note": Note }`.

## Trash

### `DELETE /api/trash/:id`

Permanently deletes one trashed note.

### `DELETE /api/trash`

Permanently deletes every trashed note.

## Import and export

### `GET /api/notes/:id/export?format=md|txt`

Returns the note body as a UTF-8 text download. The format must match the note
format.

### `GET /api/export`

Returns a ZIP containing `manifest.json` and one file per note. The manifest has
schema version `1`, note metadata, and the archive path for each body.

### `POST /api/import`

Multipart form with one `file` field containing `.md` or `.txt`. Imports always
create a new active note and never overwrite existing data.

### `POST /api/import/backup`

Multipart form with one `file` field containing an AstraNote ZIP backup. Restore
is transactional and creates new note IDs while preserving active/trash status.

## Health

### `GET /api/health`

Returns basic database and collaboration availability:

```json
{
  "ok": true,
  "database": "up",
  "collaboration": "up"
}
```

## WebSocket collaboration

The browser connects directly to `NEXT_PUBLIC_COLLAB_URL` with
`@hocuspocus/provider`. The Hocuspocus document name is the note ID. HTTP and
WebSocket services share one process and one SQLite database.

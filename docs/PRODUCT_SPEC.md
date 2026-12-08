# AstraNote Product Specification

## Product goal

AstraNote is a responsive, single-user note application for local self-hosting.
It focuses on fast text capture and reliable multi-device editing without
accounts, cloud services, or external persistence.

## Supported content

- Each note has a separate title and body.
- A note is either Markdown or plain text.
- Markdown supports GitHub Flavored Markdown: headings, lists, task lists,
  blockquotes, tables, fenced code blocks, links, strikethrough, and HTTPS
  images.
- Raw HTML and unsafe URL schemes are not rendered.
- Plain text preserves whitespace and line breaks without Markdown parsing.

## Core workflows

1. Create, open, rename, edit, search, delete, restore, and permanently remove
   notes.
2. Open the same note on multiple devices and see title, body, format, remote
   cursors, and online devices synchronize in real time.
3. Continue editing the currently open note after losing the network. Changes
   are stored in IndexedDB and merged after reconnection.
4. Export one note as `.md` or `.txt`, or export the full library as a ZIP.
5. Import one `.md`/`.txt` file or restore a full-library ZIP without
   overwriting existing notes.

## Information architecture

- Desktop: persistent sidebar, title/tool bar, Markdown source editor, and
  rendered preview.
- Tablet: persistent sidebar with an edit/preview mode switch.
- Mobile: off-canvas notes drawer and a full-width single-pane editor with
  edit/preview tabs.
- Sidebar views: active notes, trash, search, import, export, new note.

## Sync behavior

- Yjs CRDT updates converge without a last-write-wins conflict prompt.
- WebSocket transport is the low-latency path; IndexedDB is the local recovery
  path.
- A connected client may show remote cursor and selection state.
- Real-time client-to-client latency target is p95 below 200ms on a local
  network.
- SQLite materialization and search freshness target is below one second after
  the last edit.
- Offline editing is guaranteed for the currently open page. Offline app reload
  is outside the first release.

## Visual direction

- Default theme is a Codex-like deep graphite dark theme.
- A manually selectable light theme is persisted locally.
- The interface is dense, calm, and utilitarian: frameless editor panes,
  restrained borders, system typography, Lucide icons, and semantic status
  colors only.
- Corners do not exceed 8px. Cards are only used for dialogs and genuinely
  framed transient tools.

## Out of scope

- Accounts, authorization, sharing links, and multi-user permissions.
- Block editing, embeds, attachments, image uploads, and backlinks.
- Folders, tags, version history, and collaborative presence history.
- Offline application-shell caching, installable PWA behavior, and full-library
  offline browsing.
- Multi-process or serverless deployment of the SQLite collaboration service.

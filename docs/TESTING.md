# Testing Strategy

## Layers

- Unit tests validate validation schemas, filename normalization, search-query
  construction, and ZIP manifest parsing.
- Integration tests use a temporary SQLite file and cover migrations, CRUD,
  trash behavior, FTS search, Yjs initialization, and materialization.
- Component tests cover editor status, dialogs, format switching, and Markdown
  sanitization.
- Playwright tests cover persistence, multi-client CRDT convergence, offline
  reconnection, import/export, responsive layouts, and theme persistence.

## Acceptance scenarios

1. Editing Markdown on one page appears in a second page within the latency
   budget.
2. Simultaneous inserts and deletions converge to the same Yjs document.
3. Closing the WebSocket, editing, and reconnecting preserves both clients'
   changes.
4. Refreshing the page reloads the durable SQLite state.
5. Search returns Chinese substrings and English terms.
6. Trash, restore, and permanent deletion enforce the correct lifecycle.
7. Markdown raw HTML is not executed and unsafe URLs are blocked.
8. Desktop, tablet, and 375px mobile layouts remain usable without horizontal
   overflow.

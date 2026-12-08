# AstraNote Agent Guide

## Commands

- Install: `npm install`
- Development: `npm run dev`
- Type check: `npm run typecheck`
- Lint: `npm run lint`
- Unit/integration tests: `npm test`
- Production build: `npm run build`
- Browser acceptance uses the Playwright CLI workflow in `docs/TESTING.md`.
- Generate migrations: `npm run db:generate`
- Apply migrations: `npm run db:migrate`

Use native PowerShell commands on Windows and set the command shell explicitly
to `powershell`.

## Boundaries

- `src/server` owns SQLite, migrations, import/export, and Hocuspocus persistence.
- `src/components/editor` owns CodeMirror, Yjs, awareness, and Markdown preview.
- `src/components/shell` owns navigation, note lists, actions, and responsive UI.
- Shared contracts belong in `src/lib/types.ts`.
- Database files under `data/` are runtime state and must never be committed.

Read `docs/ARCHITECTURE.md` before changing persistence or collaboration code.

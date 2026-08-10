# Collab Notes

A small Vue 3 + TypeScript + Pinia app for editing notes with optimistic, debounced autosave — built to explore modeling sync state as a discriminated union so invalid states (e.g. "saving" with no idempotency key) can't be constructed.

## How it works

- **Sync status as a type** ([src/types/note.ts](src/types/note.ts)): a `Note` is a discriminated union over `status` (`synced` | `dirty` | `saving` | `conflict` | `error`), where each variant carries exactly the fields that state needs (e.g. `saving` requires an `idempotencyKey`, `conflict` requires the server's competing content). Transitions between states go through dedicated functions (`markDirty`, `markSaving`, `resolveAfterSave`, `markConflict`, `markError`, `queueEdit`) rather than direct mutation.
- **Autosave** ([src/composables/useAutosave.ts](src/composables/useAutosave.ts)): typing updates local state immediately; after 3s of inactivity a save fires. Edits made while a save is in flight are queued rather than lost or overwriting the in-flight request, and a queued edit saves immediately once the in-flight save resolves.
- **Notes store** ([src/stores/notes.ts](src/stores/notes.ts)): a Pinia store that holds notes not currently being edited in `baseNotes`, and hands off to a `useAutosave` instance per note while it's open (`openNote` / `closeNote`). The exposed `notes` is a computed merge of both, so consumers always see the live state regardless of whether a note is open.
- **Status rendering** ([src/utils/noteStatus.ts](src/utils/noteStatus.ts)): maps a note's status to a label/color/detail for display, and whether it's currently editable — both as exhaustive `switch` statements over the union, so adding a new status without updating these is a compile error.

## Getting started

```sh
npm install
npm run dev      # start the Vite dev server
npm run test     # run the Vitest suite
npm run build    # type-check (vue-tsc) and build for production
npm run preview  # preview the production build locally
```

## Docker

The app can be run in Docker for both development and production. Compose configs are split by environment.

### Development

Runs the Vite dev server with hot module reload, with the source mounted into the container.

```sh
docker compose -f docker-compose.dev.yml up
```

The app will be available at http://localhost:5173.

### Production

Builds the app and serves the static output with Nginx.

```sh
docker compose -f docker-compose.prod.yml up -d --build
```

The app will be available at http://localhost.

### Files

- `Dockerfile.dev` — dev image running `vite --host`
- `Dockerfile` — multi-stage build (Node build → Nginx) for production
- `nginx.conf` — Nginx config for serving the SPA (history-mode routing, static asset caching)
- `docker-compose.dev.yml` / `docker-compose.prod.yml` — environment-specific Compose files

# Exercise Lab: portfolio

A Vue 3 + TypeScript portfolio site. The home page (`/`) is an About me page with a hero, about, skills, projects and contact. The **Exercise Lab** (`/lab`) has one interactive page per backend exercise in [exercise-api](../exercise-api). Each page explains the concept in plain words, lets you call the real API, and lists what to notice. A left sidebar menu lists the exercises, grouped by topic.

All personal content on the portfolio page (name, tagline, about text, skills, projects, links, optional avatar) lives in [src/profile.ts](src/profile.ts). Edit that file, not the layout.

**Visitor dialog.** Readers who reach the end of the home page are asked, once per browser, for their name, company and optional email ([VisitorDialog.vue](src/components/VisitorDialog.vue)). It can be skipped. [useVisitorOutbox.ts](src/composables/useVisitorOutbox.ts) sends the answer in the background, because the API may be asleep, and tries again on the next visit if that fails. The details go to a private Salesforce object. To see the dialog again, delete `portfolio-visitor-seen` from the browser's local storage.

**Private dashboard.** `/dashboard` ([DashboardView.vue](src/views/DashboardView.vue)) shows those visitors. It isn't in the menu and asks for an access code on every visit. exercise-api checks the code and sends no data without it, so never put the code in this repo or in a `VITE_*` variable: both are public. Setup is described in exercise-api's `docs/salesforce.md`.

| Page                 | Route                  | Exercise                                                                                                             |
| -------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Event Loop           | `/event-loop`          | sync vs. microtask vs. timer ordering                                                                                |
| CPU Blocking         | `/cpu-blocking`        | a live `/healthz` heartbeat chart that stalls while `cpu-heavy` runs                                                 |
| File I/O             | `/file-io`             | buffered vs. streamed copy                                                                                           |
| Caching & Coalescing | `/caching`             | cache-aside, request coalescing, invalidation, live TTL view                                                         |
| Result Type          | `/result-type`         | `Result<T, E>` validation                                                                                            |
| Discriminated Union  | `/discriminated-union` | `Order` narrowing, plus what happens when runtime data breaks the type                                               |
| WebSocket Stream     | `/websocket-stream`    | live price broadcast and listener cleanup                                                                            |
| Collaborative Notes  | `/collab-notes`        | optimistic concurrency and conflict resolution (details below)                                                       |
| SSO / OIDC           | `/sso-oidc`            | authorization code + PKCE flow                                                                                       |
| Salesforce Leads     | `/salesforce`          | creating Leads with safe retries, visible limits, a reset button, and live updates when a Lead changes in Salesforce |

The exercise list ([src/exercises.ts](src/exercises.ts)) drives the menu, the Home cards, and the routes, so adding a page means adding one entry and one view in `src/views/`. Every page uses the [ExercisePage](src/components/ExercisePage.vue) layout: _What is it?_, _Try it_, _Code that makes it work_, _What to notice_.

**Code sections.** _Code that makes it work_ shows each topic's main code, then the supporting code with the file it comes from. The snippets are extracted from the committed exercise-api source, not typed by hand. After changing the API, commit and push it, then run `npm run sync:snippets` here (it expects `../exercise-api`) and commit the updated [src/snippets.generated.json](src/snippets.generated.json). To choose what is shown, edit [scripts/sync-snippets.mjs](scripts/sync-snippets.mjs).

**API location.** In development the client calls `http://<page hostname>:8686` (your local exercise-api). Production builds (`npm run build`, and the Docker image) read [.env.production](.env.production), which points at the live API on Render (`https://exercise-api-latest.onrender.com`). Any `VITE_*` variable that isn't set is listed in an `[env]` warning in the browser console at startup, along with the default it uses. To point local dev at Render too, copy the values from [.env.example](.env.example) into `.env.development.local`, which git ignores. Render's free tier sleeps when idle, so the first request after a while can take about 20 s. The SSO demo also needs the mock IdP and resource API, which normally only run locally. Its Log in, View profile and Log out buttons work in `npm run dev`. In any other build they are disabled, with a note explaining why, unless `VITE_SSO_ENABLED=true` (set that only once the IdP is hosted; see exercise-api's README, "Configuration (env)").

## Collaborative notes

### How it works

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

### CI/CD and hosting (Render)

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) mirrors exercise-api's pipeline. It runs on every push and PR to `main`:

- **test**: starts exercise-api's published image (`ghcr.io/calvinvillariza/exercise-api:latest`) as a service on `:8686` for the integration tests, then runs `npm test` and `npm run build` (type-check + build with `.env.production`).
- **publish** _(Docker option only)_: builds the Dockerfile's `production` stage and pushes `ghcr.io/calvinvillariza/exercise-client:latest` and `:<commit-sha>`.
- **deploy** _(Docker option only)_: calls the `RENDER_DEPLOY_HOOK_URL` repo secret so Render pulls the new image. It's skipped if the secret isn't set.

Either way, `VITE_*` values are built in from `.env.production`, so changing the API URL means a new build.

#### Two hosting options, one switch

Set the GitHub repository variable **`DEPLOY_TARGET`** (**Settings → Secrets and variables → Actions → Variables**):

|                | `docker` (default, or unset)                 | `static`                                                                  |
| -------------- | -------------------------------------------- | ------------------------------------------------------------------------- |
| What runs      | nginx container from GHCR                    | Render Static Site (CDN)                                                  |
| Who builds     | GitHub Actions (`publish` job)               | Render, from [`render.yaml`](render.yaml)                                 |
| Deploy trigger | CI calls the deploy hook                     | Render auto-deploys once CI checks pass (`autoDeployTrigger: checksPass`) |
| Free tier      | Sleeps when idle (cold start)                | Never sleeps                                                              |
| Config         | [`nginx.conf.template`](nginx.conf.template) | `routes` + `headers` in `render.yaml` (same rules)                        |

Both serve the same build with the same SPA routing, `no-cache` `index.html`, long-cached hashed assets, and security headers.

**Docker option, one-time setup**

1. Push once so the image exists on GHCR. Then on GitHub, open **Packages → exercise-client → Package settings** and set visibility to **Public**, so Render can pull it without credentials.
2. On Render, choose **New → Web Service → Existing image**, enter `ghcr.io/calvinvillariza/exercise-client:latest`, and set **Health Check Path** to `/healthz`.
3. Copy the service's **Deploy Hook** URL into the repo secret `RENDER_DEPLOY_HOOK_URL`.

**Static option, one-time setup**

1. On Render, choose **New → Blueprint** and select this repo. It creates the static site from `render.yaml`.
2. Set `DEPLOY_TARGET=static`, so CI stops publishing images and calling the hook.

**Switching later**

- **To static:** do the static setup above, then suspend or delete the Docker web service on Render.
- **Back to Docker:** set `DEPLOY_TARGET=docker` (or delete the variable), then suspend the static site.

Only keep one of them live, because each has its own URL. If you add a custom domain, move it to whichever is active.

### Files

- `Dockerfile.dev` — dev image running `vite --host`
- `Dockerfile` — multi-stage build (Node build → Nginx) for production
- `nginx.conf.template` — Nginx config for serving the SPA (listens on `$PORT`, `/healthz`, history-mode routing, no-cache `index.html`, long-cached hashed assets)
- `docker-compose.dev.yml` / `docker-compose.prod.yml` — environment-specific Compose files

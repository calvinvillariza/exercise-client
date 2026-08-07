# Vue 3 + TypeScript + Vite

This template should help get you started developing with Vue 3 and TypeScript in Vite. The template uses Vue 3 `<script setup>` SFCs, check out the [script setup docs](https://v3.vuejs.org/api/sfc-script-setup.html#sfc-script-setup) to learn more.

Learn more about the recommended Project Setup and IDE Support in the [Vue Docs TypeScript Guide](https://vuejs.org/guide/typescript/overview.html#project-setup).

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

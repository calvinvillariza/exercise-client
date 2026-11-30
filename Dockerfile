FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# VITE_* values are baked in at build time from .env.production.
COPY . .
RUN npm run build

FROM nginx:1.27-alpine AS production

# The nginx image renders /etc/nginx/templates/*.template into conf.d at
# startup, substituting env vars — that's how `listen ${PORT}` works.
ENV PORT=80
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
RUN rm -f /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/healthz" >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]

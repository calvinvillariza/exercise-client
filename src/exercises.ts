import type { Component } from "vue";

export interface Exercise {
  /** URL segment, e.g. "event-loop" → /event-loop */
  slug: string;
  title: string;
  /** One-line plain-English summary, shown in the menu tooltip and on Home. */
  summary: string;
  group: "Node.js runtime" | "Performance" | "TypeScript" | "Realtime" | "Security";
  view: () => Promise<Component>;
}

/** Single source of truth for the sidebar menu, Home cards, and routes. */
export const exercises: Exercise[] = [
  {
    slug: "event-loop",
    title: "Event Loop",
    summary: "Why sync code runs first, then promises, then timers.",
    group: "Node.js runtime",
    view: () => import("./views/EventLoopView.vue"),
  },
  {
    slug: "cpu-blocking",
    title: "CPU Blocking",
    summary: "One heavy calculation freezes every other request.",
    group: "Node.js runtime",
    view: () => import("./views/CpuBlockingView.vue"),
  },
  {
    slug: "file-io",
    title: "File I/O: Buffer vs Stream",
    summary: "Load a whole file into memory, or pass it through in chunks.",
    group: "Node.js runtime",
    view: () => import("./views/FileIoView.vue"),
  },
  {
    slug: "caching",
    title: "Caching & Coalescing",
    summary: "Serve repeat reads from memory and merge duplicate DB calls.",
    group: "Performance",
    view: () => import("./views/CachingView.vue"),
  },
  {
    slug: "result-type",
    title: "Result Type",
    summary: "Return success or failure as a value instead of throwing.",
    group: "TypeScript",
    view: () => import("./views/ResultTypeView.vue"),
  },
  {
    slug: "discriminated-union",
    title: "Discriminated Union",
    summary: "Let a status field decide which other fields exist.",
    group: "TypeScript",
    view: () => import("./views/DiscriminatedUnionView.vue"),
  },
  {
    slug: "websocket-stream",
    title: "WebSocket Stream",
    summary: "Server pushes live updates; listeners must be cleaned up.",
    group: "Realtime",
    view: () => import("./views/WebSocketStreamView.vue"),
  },
  {
    slug: "collab-notes",
    title: "Collaborative Notes",
    summary: "Several people edit at once without overwriting each other.",
    group: "Realtime",
    view: () => import("./views/NotesView.vue"),
  },
  {
    slug: "sso-oidc",
    title: "SSO / OIDC Login",
    summary: "Log in through an identity provider, safely, with PKCE.",
    group: "Security",
    view: () => import("./views/SsoView.vue"),
  },
];

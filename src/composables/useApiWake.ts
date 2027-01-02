import { ref } from "vue";
import { API_URL } from "../config";

/**
 * Render's free tier puts the API to sleep when idle. While it spins back up
 * (often 20–60 s), requests fail — and Render's wake-up page carries no CORS
 * headers, so the browser reports them as network errors. Pages that load in
 * that window would show "could not reach the API" and stay broken.
 *
 * ensureApiAwake() polls /healthz until the real API answers, so the router
 * can hold API-backed pages until then (see router.ts), and App shows a
 * banner while it waits. Shared state: one wake-up for the whole app.
 */
export type WakeState = "unknown" | "waking" | "awake" | "failed";

export const wakeState = ref<WakeState>("unknown");
/** Seconds spent waiting so far (for the banner). */
export const wakeSeconds = ref(0);

// Locally the API is either up or not running; don't make dev wait minutes.
const MAX_WAIT_MS = import.meta.env.DEV ? 4_000 : 120_000;
const PING_TIMEOUT_MS = 10_000;
const DELAYS_MS = [1_000, 2_000, 3_000, 5_000];

/** Render sleeps after ~15 min without traffic. If the API answered more
 * recently than this, it's still up and we can skip the check. */
const FRESH_MS = 10 * 60_000;
let lastAliveAt = 0;

/** Record that the API just answered (any response, from any request). */
export const markApiAlive = () => {
  lastAliveAt = Date.now();
  wakeState.value = "awake";
};

/** Record that a request couldn't reach the API at all, so the next API page
 * waits for it again (it may have gone to sleep or be restarting). */
export const markApiUnreachable = () => {
  lastAliveAt = 0;
  if (wakeState.value === "awake") wakeState.value = "unknown";
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** True only when the real API answers — not a proxy or wake-up page. */
const ping = async (): Promise<boolean> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PING_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}/healthz`, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const body = await res.json().catch(() => null);
    return body?.status === "ok";
  } catch {
    return false; // network/CORS error or timeout
  } finally {
    clearTimeout(timer);
  }
};

let pending: Promise<boolean> | null = null;

const wake = async (): Promise<boolean> => {
  if (await ping()) {
    markApiAlive();
    return true;
  }

  wakeState.value = "waking";
  const start = Date.now();
  const tick = setInterval(() => {
    wakeSeconds.value = Math.round((Date.now() - start) / 1000);
  }, 1000);

  try {
    for (let attempt = 0; Date.now() - start < MAX_WAIT_MS; attempt++) {
      await sleep(DELAYS_MS[Math.min(attempt, DELAYS_MS.length - 1)]);
      if (await ping()) {
        markApiAlive();
        return true;
      }
    }
    wakeState.value = "failed";
    return false;
  } finally {
    clearInterval(tick);
  }
};

/**
 * Resolves true once the API is reachable, false if it never answered in
 * time. Skips the check if the API answered within FRESH_MS. Concurrent
 * callers share one wake-up; after a failure the next call tries again.
 */
export const ensureApiAwake = (): Promise<boolean> => {
  if (wakeState.value === "awake" && Date.now() - lastAliveAt < FRESH_MS) {
    return Promise.resolve(true);
  }
  pending ??= wake().finally(() => {
    pending = null;
  });
  return pending;
};

/** Like ensureApiAwake(), but for background work: shows no banner. */
export const waitForApiQuietly = async (): Promise<boolean> => {
  const start = Date.now();
  for (let attempt = 0; ; attempt++) {
    if (await ping()) {
      markApiAlive();
      return true;
    }
    if (Date.now() - start >= MAX_WAIT_MS) return false;
    await sleep(DELAYS_MS[Math.min(attempt, DELAYS_MS.length - 1)]);
  }
};

import { API_URL } from "../config";
import { markApiAlive, markApiUnreachable } from "./useApiWake";

export interface TimedResponse<T = unknown> {
  status: number;
  ok: boolean;
  body: T;
  durationMs: number;
}

/**
 * fetch() against exercise-api, timed from the browser's point of view.
 * Network failures become a readable Error ("is the API running?") instead
 * of the browser's opaque "Failed to fetch".
 */
export const callApi = async <T = unknown>(
  path: string,
  init?: RequestInit,
): Promise<TimedResponse<T>> => {
  const start = performance.now();
  let res: Response;

  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch {
    markApiUnreachable(); // asleep or restarting: next API page waits for it
    throw new Error(`Could not reach ${API_URL}. Is exercise-api running?`);
  }
  markApiAlive(); // any response means the server is up

  const text = await res.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // non-JSON body (e.g. rate-limit message) — keep the raw text
  }

  return {
    status: res.status,
    ok: res.ok,
    body: body as T,
    durationMs: Math.round(performance.now() - start),
  };
};

export const postJson = <T = unknown>(path: string, data: unknown) =>
  callApi<T>(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });

/**
 * Where exercise-api lives. Defaults to the page's own hostname so a second
 * device on the LAN reaches the same server. Override with VITE_API_URL /
 * VITE_WS_URL.
 */
export const API_URL: string =
  import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:8686`;

export const WS_URL: string =
  import.meta.env.VITE_WS_URL ?? `ws://${window.location.hostname}:8686`;

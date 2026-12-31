import { onMounted, onUnmounted, ref } from "vue";
import { WS_URL } from "../config";

/**
 * Live Lead updates. exercise-api hears about changes from Salesforce and
 * passes on a short "leads changed" message; it carries no lead data, so the
 * page reloads the list when one arrives.
 *
 * `live` is true only when BOTH links work: browser ↔ API and API ↔ Salesforce.
 */
const FIRST_RETRY_MS = 2_000;
const MAX_RETRY_MS = 30_000;

export const useLeadUpdates = (onChange: (changes: string[]) => void) => {
  const live = ref(false);
  let socket: WebSocket | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let retryMs = FIRST_RETRY_MS;
  let hasBeenLive = false;
  let disposed = false;

  const setLive = (value: boolean) => {
    const returned = value && !live.value && hasBeenLive;
    live.value = value;
    if (!value) return;
    hasBeenLive = true;
    // Changes made while we were cut off were never announced to us.
    if (returned) onChange([]);
  };

  const connect = () => {
    socket = new WebSocket(WS_URL);
    socket.addEventListener("open", () => {
      retryMs = FIRST_RETRY_MS;
      socket?.send(JSON.stringify({ type: "watch-leads" }));
    });
    socket.addEventListener("message", (e) => {
      if (disposed) return;
      const msg = JSON.parse(e.data as string); // prices and notes share this socket
      if (msg.type === "leads-live") setLive(msg.live);
      if (msg.type === "leads-changed") onChange(msg.changes);
    });
    socket.addEventListener("close", () => {
      if (disposed) return;
      setLive(false);
      timer = setTimeout(connect, retryMs);
      retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
    });
  };

  onMounted(connect);
  onUnmounted(() => {
    disposed = true;
    clearTimeout(timer);
    socket?.close();
  });

  return { live };
};

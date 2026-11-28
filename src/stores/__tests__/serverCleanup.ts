// Integration tests run against the REAL dev server, which caps notes at 5
// and keeps them in memory. Every test must delete what it creates, or the
// next test hits the cap — and the dev UI fills with test junk.
//
// Only ids a test actually saved are deleted, so notes you created by hand
// in the browser are never touched.

import { afterEach } from "vitest";

const SERVER = "ws://localhost:8686";

export function trackCreatedNotes() {
  const created = new Set<string>();

  afterEach(async () => {
    if (created.size === 0) return;
    const ids = [...created];
    created.clear();
    await deleteNotes(ids);
  });

  return (noteId: string) => {
    created.add(noteId);
  };
}

function deleteNotes(ids: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(SERVER);
    const remaining = new Set(ids);
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error(`Cleanup timed out; left on server: ${[...remaining]}`));
    }, 3000);

    ws.addEventListener("open", () => {
      for (const noteId of ids) ws.send(JSON.stringify({ type: "delete", noteId }));
    });
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data as string);
      if (msg.type !== "deleted") return;
      remaining.delete(msg.noteId);
      if (remaining.size === 0) {
        clearTimeout(timer);
        ws.close();
        resolve();
      }
    });
    ws.addEventListener("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
  });
}

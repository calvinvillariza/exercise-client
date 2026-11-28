// @vitest-environment node
//
// End-to-end: two store+sync instances (two "browsers") against the REAL
// server on :8686. Covers what the UI does: create, discover via snapshot,
// collide, resolve, converge. Real timers — the 3s debounce runs for real.

import { describe, it, expect, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useNotesStore } from "../notes";
import { useRealtimeSync } from "../../composables/useRealtimeSync";
import type { Note } from "../../types/note";
import type { SaveFn } from "../../composables/useAutosave";
import { trackCreatedNotes } from "./serverCleanup";

const track = trackCreatedNotes();

async function makeBrowser() {
  setActivePinia(createPinia());
  const store = useNotesStore();
  const sync = useRealtimeSync("ws://localhost:8686");
  await sync.waitUntilOpen();
  sync.onRemoteUpdate((u) => store.applyRemoteUpdate(u));
  sync.onRemoteDelete((id) => store.removeNote(id));
  const save: SaveFn = (note) => {
    track(note.id);
    return sync.save(note);
  };

  const snapshot = await sync.requestSnapshot();
  store.loadNotes(
    snapshot.notes.map(
      (n): Note => ({ ...n, status: "synced" }),
    ),
  );
  for (const n of snapshot.notes) store.openNote(n.id, save);

  return { store, sync: { ...sync, save }, limit: snapshot.limit };
}

const WAIT = { timeout: 8000, interval: 50 };

describe("collab notes end to end (real server)", () => {
  it("create → discover → conflict → resolve → both browsers converge", async () => {
    const a = await makeBrowser();
    const id = a.store.createNote(a.sync.save, "Shared", "v1");
    await vi.waitFor(() => expect(a.store.notes[id].status).toBe("synced"), WAIT);

    // A browser opened later finds the note through the snapshot.
    const b = await makeBrowser();
    expect(b.store.notes[id]).toEqual(
      expect.objectContaining({ title: "Shared", content: "v1", status: "synced" }),
    );

    // Both edit within the debounce window → exactly one save wins.
    a.store.editNote(id, "Shared", "A's edit");
    b.store.editNote(id, "Shared", "B's edit");

    await vi.waitFor(() => {
      const statuses = [a.store.notes[id].status, b.store.notes[id].status].sort();
      expect(statuses).toEqual(["conflict", "synced"]);
    }, WAIT);

    const [loser, winner] =
      a.store.notes[id].status === "conflict" ? [a, b] : [b, a];
    const loserText = loser.store.notes[id].content;

    // The loser keeps their text; it saves on top of the winner's version.
    loser.store.resolveNote(id, { kind: "mine" });

    await vi.waitFor(() => {
      for (const browser of [loser, winner]) {
        expect(browser.store.notes[id]).toEqual(
          expect.objectContaining({ status: "synced", content: loserText }),
        );
      }
    }, WAIT);
    expect(winner.store.notes[id].serverVersion).toBe(
      loser.store.notes[id].serverVersion,
    );

    a.sync.dispose();
    b.sync.dispose();
  }, 30_000);

  it("deleting in one browser removes the note in the other", async () => {
    const a = await makeBrowser();
    const id = a.store.createNote(a.sync.save, "To delete", "x");
    await vi.waitFor(() => expect(a.store.notes[id].status).toBe("synced"), WAIT);

    const b = await makeBrowser();
    expect(b.store.notes[id]).toBeDefined();

    await a.sync.deleteNote(id);
    a.store.removeNote(id);

    await vi.waitFor(() => expect(b.store.notes[id]).toBeUndefined(), WAIT);

    a.sync.dispose();
    b.sync.dispose();
  }, 20_000);

  it("the server rejects a note past the limit; the note shows the reason", async () => {
    const a = await makeBrowser();
    const free = a.limit - Object.keys(a.store.notes).length;
    const ids: string[] = [];
    for (let i = 0; i < free + 1; i++) {
      ids.push(a.store.createNote(a.sync.save, `Fill ${i}`, ""));
    }

    const extra = ids[ids.length - 1];
    await vi.waitFor(() => {
      const statuses = ids.map((id) => a.store.notes[id].status);
      expect(statuses.filter((s) => s === "synced")).toHaveLength(free);
      expect(statuses.filter((s) => s === "error")).toHaveLength(1);
    }, WAIT);

    const rejected = ids.find((id) => a.store.notes[id].status === "error")!;
    const note = a.store.notes[rejected];
    expect(note.status === "error" && note.errorMessage).toMatch(/limit reached/i);
    expect(extra).toBeDefined();

    a.sync.dispose();
  }, 20_000);
});

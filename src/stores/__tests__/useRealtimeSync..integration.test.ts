// @vitest-environment node
// src/composables/__tests__/useRealtimeSync.integration.test.ts
//
// Two independent store+sync instances (simulating two browser tabs)
// talking to ONE real server. Nothing here is mocked except the passage of
// time (fake timers for the debounce).

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useNotesStore } from "../notes";
import type { Note } from "../../types/note";
import { useRealtimeSync } from "../../composables/useRealtimeSync";
import type { SaveFn } from "../../composables/useAutosave";
import { trackCreatedNotes } from "./serverCleanup";

const track = trackCreatedNotes();

// let server: ReturnType<typeof startServer>;
let port: number;

beforeEach(() => {
  port = 8686;
  //   server = startServer(port);
  vi.useFakeTimers();
});

afterEach(async () => {
  vi.useRealTimers();
  //   await server.stop();
});

function makeNote(id: string, title: string): Note {
  return {
    id,
    title,
    content: `${title} content`,
    updatedAt: Date.now(),
    status: "synced",
    serverVersion: 0,
  };
}

async function makeClient(port: number) {
  setActivePinia(createPinia());
  const store = useNotesStore();
  const sync = useRealtimeSync(`ws://localhost:${port}`);
  await sync.waitUntilOpen();
  sync.onRemoteUpdate((update) => store.applyRemoteUpdate(update));
  const save: SaveFn = (note) => {
    track(note.id);
    return sync.save(note);
  };
  return { store, sync: { ...sync, save } };
}

describe("useRealtimeSync + store integration (real server, real sockets)", () => {
  it("a successful save updates the local note with the server's new version", async () => {
    const noteId = crypto.randomUUID();
    const a = await makeClient(port);
    a.store.loadNotes([makeNote(noteId, "Note One")]);
    a.store.openNote(noteId, a.sync.save);

    a.store.editNote(noteId, "Edited", "Edited content");
    await vi.advanceTimersByTimeAsync(3000);
    await vi.waitFor(() => expect(a.store.notes[noteId].status).toBe("synced"));

    expect(a.store.notes[noteId].status).toBe("synced");
    if (a.store.notes[noteId].status === "synced") {
      expect(a.store.notes[noteId].serverVersion).toBe(1);
    }

    a.sync.dispose();
  });

  it("client B receives client A's change as a live broadcast on a CLOSED note", async () => {
    const noteId = crypto.randomUUID();
    const a = await makeClient(port);
    const b = await makeClient(port);

    a.store.loadNotes([makeNote(noteId, "Original")]);
    b.store.loadNotes([makeNote(noteId, "Original")]);

    a.store.openNote(noteId, a.sync.save);
    a.store.editNote(noteId, "Changed by A", "New content from A");
    await vi.advanceTimersByTimeAsync(3000);
    await vi.waitFor(() =>
      expect(a.store.notes[noteId].status).toBe("synced"),
    );

    await vi.waitFor(() =>
      expect(b.store.notes[noteId].title).toBe("Changed by A"),
    );
    expect(b.store.notes[noteId].content).toBe("New content from A");
    expect(b.store.notes[noteId].status).toBe("synced");

    a.sync.dispose();
    b.sync.dispose();
  });

  it("a genuine conflict via a PUSH: B has unsaved local edits when a remote update arrives", async () => {
    // Deliberately calls store.applyRemoteUpdate() directly rather than
    // orchestrating two live debounce timers to race each other — the
    // SERVER's broadcast behavior is already proven in ws-server.test.js
    // and the previous test. This isolates the CLIENT's response to a push
    // arriving while dirty (real, unmocked code).
    const b = await makeClient(port);
    b.store.loadNotes([makeNote("shared", "Original")]);
    b.store.openNote("shared", b.sync.save);

    b.store.editNote("shared", "B's local edit", "B is still typing...");
    expect(b.store.notes["shared"].status).toBe("dirty");

    b.store.applyRemoteUpdate({
      noteId: "shared",
      title: "A's edit",
      content: "A saved first",
      serverVersion: 1,
      serverUpdatedAt: Date.now(),
    });

    const bNote = b.store.notes["shared"];
    expect(bNote.status).toBe("conflict");
    if (bNote.status === "conflict") {
      expect(bNote.title).toBe("B's local edit");
      expect(bNote.content).toBe("B is still typing...");
      expect(bNote.serverTitle).toBe("A's edit");
      expect(bNote.serverContent).toBe("A saved first");
    }

    b.sync.dispose();
  });

  it("a genuine conflict via B's OWN save attempt: B saves against a stale baseVersion it never updated", async () => {
    // Fully SEQUENTIAL, not racing: A completes entirely before B even
    // connects — models B having been offline / not refreshed.
    const noteId = crypto.randomUUID();
    const a = await makeClient(port);
    a.store.loadNotes([makeNote(noteId, "Original")]);
    a.store.openNote(noteId, a.sync.save);
    a.store.editNote(noteId, "A's edit", "A saved first");
    await vi.advanceTimersByTimeAsync(3000);
    await vi.waitFor(() =>
      expect(a.store.notes[noteId].status).toBe("synced"),
    );
    a.sync.dispose();

    const b = await makeClient(port);
    b.store.loadNotes([makeNote(noteId, "Original")]); // still version 0
    b.store.openNote(noteId, b.sync.save);
    b.store.editNote(
      noteId,
      "B's stale edit",
      "B based this on the old version",
    );

    await vi.advanceTimersByTimeAsync(3000);
    await vi.waitFor(() =>
      expect(b.store.notes[noteId].status).toBe("conflict"),
    );

    const bNote = b.store.notes[noteId];
    if (bNote.status === "conflict") {
      expect(bNote.serverVersion).toBe(1);
      expect(bNote.serverTitle).toBe("A's edit");
      expect(bNote.title).toBe("B's stale edit");
    }

    b.sync.dispose();
  });
});

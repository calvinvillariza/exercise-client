import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useRealtimeSync } from "../useRealtimeSync";
import type { Note } from "../../types/note";

/** In-memory WebSocket stand-in: tests drive open/message/close by hand. */
class FakeSocket extends EventTarget {
  static last: FakeSocket;
  readonly OPEN = 1;
  readyState = 0;
  sent: Record<string, unknown>[] = [];

  url: string;

  constructor(url: string) {
    super();
    this.url = url;
    FakeSocket.last = this;
  }
  send(raw: string) {
    this.sent.push(JSON.parse(raw));
  }
  close() {
    this.readyState = 3;
    this.dispatchEvent(new Event("close"));
  }
  open() {
    this.readyState = 1;
    this.dispatchEvent(new Event("open"));
  }
  receive(msg: unknown) {
    this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(msg) }));
  }
  drop() {
    this.readyState = 3;
    this.dispatchEvent(new Event("close"));
  }
}

const savingNote = (key = "key-1"): Note => ({
  id: "n1",
  title: "T",
  content: "C",
  updatedAt: 0,
  status: "saving",
  serverVersion: 1,
  idempotencyKey: key,
});

beforeEach(() => {
  vi.stubGlobal("WebSocket", FakeSocket);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useRealtimeSync", () => {
  it("requestSnapshot sends 'list' and resolves with the server's notes", async () => {
    const sync = useRealtimeSync("ws://test");
    const socket = FakeSocket.last;
    socket.open();

    const result = sync.requestSnapshot();
    expect(socket.sent).toEqual([{ type: "list" }]);

    const notes = [
      { id: "a", title: "A", content: "a", serverVersion: 2, updatedAt: 5 },
    ];
    socket.receive({ type: "snapshot", notes, limit: 5 });

    await expect(result).resolves.toEqual({ notes, limit: 5 });
  });

  it("answers concurrent snapshot requests in order", async () => {
    const sync = useRealtimeSync("ws://test");
    const socket = FakeSocket.last;
    socket.open();

    const first = sync.requestSnapshot();
    const second = sync.requestSnapshot();
    socket.receive({ type: "snapshot", notes: [], limit: 5 });
    socket.receive({ type: "snapshot", notes: [{ id: "x" }], limit: 5 });

    await expect(first).resolves.toEqual({ notes: [], limit: 5 });
    await expect(second).resolves.toEqual({ notes: [{ id: "x" }], limit: 5 });
  });

  it("rejects save and requestSnapshot immediately when not connected", async () => {
    const sync = useRealtimeSync("ws://test");

    await expect(sync.save(savingNote())).rejects.toThrow(/Not connected/);
    await expect(sync.requestSnapshot()).rejects.toThrow(/Not connected/);
    expect(FakeSocket.last.sent).toEqual([]);
  });

  it("rejects in-flight saves when the connection drops, and notifies onClose", async () => {
    const sync = useRealtimeSync("ws://test");
    const socket = FakeSocket.last;
    socket.open();
    const onClose = vi.fn();
    sync.onClose(onClose);

    const pending = sync.save(savingNote());
    const snapshot = sync.requestSnapshot();
    socket.drop();

    await expect(pending).rejects.toThrow(/Connection lost/);
    await expect(snapshot).rejects.toThrow(/Connection lost/);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("still resolves a save with the server's 'saved' reply", async () => {
    const sync = useRealtimeSync("ws://test");
    const socket = FakeSocket.last;
    socket.open();

    const pending = sync.save(savingNote("k"));
    socket.receive({ type: "saved", idempotencyKey: "k", serverVersion: 2 });

    await expect(pending).resolves.toEqual({ serverVersion: 2 });
  });

  it("rejects a save with the server's reason when the save is 'rejected'", async () => {
    const sync = useRealtimeSync("ws://test");
    const socket = FakeSocket.last;
    socket.open();

    const pending = sync.save(savingNote("k"));
    socket.receive({
      type: "rejected",
      idempotencyKey: "k",
      noteId: "n1",
      reason: "Note limit reached (5).",
    });

    await expect(pending).rejects.toThrow("Note limit reached (5).");
  });

  it("deleteNote sends 'delete' and resolves every pending delete for that id", async () => {
    const sync = useRealtimeSync("ws://test");
    const socket = FakeSocket.last;
    socket.open();

    const first = sync.deleteNote("n1");
    const second = sync.deleteNote("n1");
    expect(socket.sent).toEqual([
      { type: "delete", noteId: "n1" },
      { type: "delete", noteId: "n1" },
    ]);

    socket.receive({ type: "deleted", noteId: "n1" });

    await expect(first).resolves.toBeUndefined();
    await expect(second).resolves.toBeUndefined();
  });

  it("notifies onRemoteDelete for another client's delete", () => {
    const sync = useRealtimeSync("ws://test");
    const socket = FakeSocket.last;
    socket.open();
    const listener = vi.fn();
    sync.onRemoteDelete(listener);

    socket.receive({ type: "note-deleted", noteId: "n9" });

    expect(listener).toHaveBeenCalledWith("n9");
  });

  it("rejects a pending delete when the connection drops", async () => {
    const sync = useRealtimeSync("ws://test");
    const socket = FakeSocket.last;
    socket.open();

    const pending = sync.deleteNote("n1");
    socket.drop();

    await expect(pending).rejects.toThrow(/Connection lost/);
  });
});

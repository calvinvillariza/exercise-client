// @vitest-environment node
// server/__tests__/ws-server.test.js
//
// These tests run a REAL server on a real port and connect with REAL
// WebSocket clients (Node's native global). No mocking of the transport.

import { describe, it, expect, beforeEach } from "vitest";
import { trackCreatedNotes } from "./serverCleanup";

const track = trackCreatedNotes();

let port;

beforeEach(() => {
  port = 8686;
});

function connect(port) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${port}`);
    // Record every note this test saves so afterEach can delete it.
    const send = ws.send.bind(ws);
    ws.send = (raw) => {
      const msg = JSON.parse(raw);
      if (msg.type === "save") track(msg.noteId);
      send(raw);
    };
    ws.addEventListener("open", () => resolve(ws));
    ws.addEventListener("error", reject);
  });
}

// Resolves with the next NOTES message. The same socket also gets a price
// tick every 500ms (no `type` field) from the server's demo feed — skip those,
// or a test randomly receives a price instead of the reply it's waiting for.
function nextMessage(ws) {
  return new Promise((resolve) => {
    const onMessage = (event) => {
      const msg = JSON.parse(event.data);
      if (!msg.type) return;
      ws.removeEventListener("message", onMessage);
      resolve(msg);
    };
    ws.addEventListener("message", onMessage);
  });
}

describe("ws-server", () => {
  it("saves a new note and responds with an incremented serverVersion", async () => {
    const noteId = crypto.randomUUID();
    const idempotencyKey = crypto.randomUUID();
    const client = await connect(port);
    const response = nextMessage(client);

    client.send(
      JSON.stringify({
        type: "save",
        noteId,
        idempotencyKey,
        title: "Hello",
        content: "World",
        baseVersion: 0,
      }),
    );

    const msg = await response;

    expect(msg).toEqual({
      type: "saved",
      idempotencyKey,
      noteId,
      serverVersion: 1,
    });

    client.send(
      JSON.stringify({
        type: "get",
        noteId,
      }),
    );

    const msgGetResponse = nextMessage(client);
    const msgGet = await msgGetResponse;

    expect(msgGet).toMatchObject({
      title: "Hello",
      content: "World",
      serverVersion: 1,
    });

    client.close();
  });

  it("returns the CACHED response for a repeated idempotency key, without reprocessing", async () => {
    const noteId = crypto.randomUUID();
    const idempotencyKey = crypto.randomUUID();
    const client = await connect(port);
    client.send(
      JSON.stringify({
        type: "save",
        noteId,
        idempotencyKey,
        title: "A",
        content: "A",
        baseVersion: 0,
      }),
    );

    const first = await nextMessage(client);
    expect(first).toEqual({
      type: "saved",
      idempotencyKey,
      noteId,
      serverVersion: 1,
    });

    const secondPromise = nextMessage(client);
    client.send(
      JSON.stringify({
        type: "save",
        noteId,
        idempotencyKey,
        title: "A",
        content: "A",
        baseVersion: 0,
      }),
    );

    const second = await secondPromise;
    expect(second).toEqual(first);

    client.send(
      JSON.stringify({
        type: "get",
        noteId,
      }),
    );

    const msgGetResponse = nextMessage(client);
    const msgGet = await msgGetResponse;

    expect(msgGet.serverVersion).toBe(1);

    client.close();
  });

  it("rejects a save with a stale baseVersion, returning the CURRENT server state", async () => {
    const noteId = crypto.randomUUID();
    const client = await connect(port);

    client.send(
      JSON.stringify({
        type: "save",
        noteId,
        idempotencyKey: crypto.randomUUID(),
        title: "First",
        content: "First",
        baseVersion: 0,
      }),
    );
    await nextMessage(client);

    const conflictPromise = nextMessage(client);
    client.send(
      JSON.stringify({
        type: "save",
        noteId,
        idempotencyKey: crypto.randomUUID(),
        title: "Stale attempt",
        content: "Stale",
        baseVersion: 0,
      }),
    );

    const conflict = await conflictPromise;

    expect(conflict.type).toBe("conflict");
    expect(conflict.serverVersion).toBe(1);
    expect(conflict.serverTitle).toBe("First");
    expect(conflict.serverContent).toBe("First");

    client.send(
      JSON.stringify({
        type: "get",
        noteId,
      }),
    );

    const msgGetResponse = nextMessage(client);
    const msgGet = await msgGetResponse;

    expect(msgGet).toMatchObject({
      title: "First",
      serverVersion: 1,
    });

    client.close();
  });

  it("broadcasts a successful save to OTHER connected clients, but not back to the sender", async () => {
    const clientA = await connect(port);
    const clientB = await connect(port);
    const noteId = crypto.randomUUID();

    const bReceivesBroadcast = nextMessage(clientB);

    clientA.send(
      JSON.stringify({
        type: "save",
        noteId,
        idempotencyKey: crypto.randomUUID(),
        title: "From A",
        content: "Hi",
        baseVersion: 0,
      }),
    );

    const broadcast = await bReceivesBroadcast;
    expect(broadcast).toEqual({
      type: "note-updated",
      noteId,
      title: "From A",
      content: "Hi",
      serverVersion: 1,
      serverUpdatedAt: expect.any(Number),
    });

    clientA.close();
    clientB.close();
  });
});

/**
 * Deliberately scoped to TRANSPORT and REQUEST CORRELATION only — no
 * business logic about what a conflict or a remote update MEANS lives
 * here. That decision (adopt vs. conflict) belongs to useAutosave/the
 * store, which already own the Note state machine.
 */

import type { Note } from "../types/note";
import type { SaveFn, SaveResult } from "./useAutosave";
import { SaveConflictError } from "./errors";

export interface RemoteUpdate {
  noteId: string;
  title: string;
  content: string;
  serverVersion: number;
  serverUpdatedAt: number;
}

interface PendingRequest {
  resolve: (result: SaveResult) => void;
  reject: (err: Error) => void;
}

export const useRealtimeSync = (url: string) => {
  const socket = new WebSocket(url);
  const pendingRequests = new Map<string, PendingRequest>();
  const remoteUpdateListeners = new Set<(update: RemoteUpdate) => void>();
  let disposed = false;

  socket.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data as string);

    if (msg.type === "saved") {
      const pending = pendingRequests.get(msg.idempotencyKey);

      if (!pending) return;

      pendingRequests.delete(msg.idempotencyKey);
      pending.resolve({ serverVersion: msg.serverVersion });

      return;
    }

    if (msg.type === "conflict") {
      const pending = pendingRequests.get(msg.idempotencyKey);

      if (!pending) return;

      pendingRequests.delete(msg.idempotencyKey);
      pending.reject(
        new SaveConflictError(
          msg.serverTitle,
          msg.serverContent,
          msg.serverVersion,
          msg.serverUpdatedAt,
        ),
      );

      return;
    }

    if (msg.type === "note-updated") {
      const update: RemoteUpdate = {
        noteId: msg.noteId,
        title: msg.title,
        content: msg.content,
        serverVersion: msg.serverVersion,
        serverUpdatedAt: msg.serverUpdatedAt,
      };

      for (const listener of remoteUpdateListeners) {
        listener(update);
      }
    }
  });

  const save: SaveFn = (note: Note) => {
    return new Promise((resolve, reject) => {
      if (note.status !== "saving") {
        reject(
          new Error(
            "save() called on a note that isn't in 'saving' state — this is a caller bug.",
          ),
        );
        return;
      }

      pendingRequests.set(note.idempotencyKey, { resolve, reject });

      socket.send(
        JSON.stringify({
          type: "save",
          noteId: note.id,
          idempotencyKey: note.idempotencyKey,
          title: note.title,
          content: note.content,
          baseVersion: note.serverVersion,
        }),
      );
    });
  };

  const onRemoteUpdate = (
    listener: (update: RemoteUpdate) => void,
  ): (() => void) => {
    remoteUpdateListeners.add(listener);

    return () => remoteUpdateListeners.delete(listener);
  };

  const waitUntilOpen = (): Promise<void> => {
    if (socket.readyState === socket.OPEN) return Promise.resolve();

    return new Promise((resolve, reject) => {
      socket.addEventListener("open", () => resolve(), { once: true });
      socket.addEventListener("error", (e) => reject(e), { once: true });
    });
  };

  const dispose = () => {
    if (disposed) return;

    disposed = true;

    // Reject every still-outstanding request rather than leaving it hanging
    // forever — same family of bug as every other "forgot to clean up" lesson.
    for (const pending of pendingRequests.values()) {
      pending.reject(new Error("Connection closed before a response arrived."));
    }

    pendingRequests.clear();
    remoteUpdateListeners.clear();
    socket.close();
  };

  return { save, onRemoteUpdate, waitUntilOpen, dispose };
};

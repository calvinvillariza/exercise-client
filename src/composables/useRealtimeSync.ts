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

/** A note as the server's "snapshot" message describes it. */
export interface ServerNote {
  id: string;
  title: string;
  content: string;
  serverVersion: number;
  updatedAt: number;
}

/** Reply to "list": every note, plus the server's note limit. */
export interface Snapshot {
  notes: ServerNote[];
  limit: number;
}

interface PendingRequest<T = SaveResult> {
  resolve: (result: T) => void;
  reject: (err: Error) => void;
}

export const useRealtimeSync = (url: string) => {
  const socket = new WebSocket(url);
  const pendingRequests = new Map<string, PendingRequest>();
  const remoteUpdateListeners = new Set<(update: RemoteUpdate) => void>();
  const closeListeners = new Set<() => void>();
  const remoteDeleteListeners = new Set<(noteId: string) => void>();
  // "list" has no request id, so answers are matched in order (FIFO).
  const pendingSnapshots: PendingRequest<Snapshot>[] = [];
  // Deletes are matched by noteId; a list per id so a double-click's
  // second delete isn't orphaned by the first.
  const pendingDeletes = new Map<string, PendingRequest<void>[]>();
  let disposed = false;

  const rejectAllPending = (reason: string) => {
    for (const pending of pendingRequests.values()) {
      pending.reject(new Error(reason));
    }
    pendingRequests.clear();

    for (const pending of pendingSnapshots.splice(0)) {
      pending.reject(new Error(reason));
    }

    for (const list of pendingDeletes.values()) {
      for (const pending of list) pending.reject(new Error(reason));
    }
    pendingDeletes.clear();
  };

  socket.addEventListener("close", () => {
    // A save sent before the drop will never be answered on this socket.
    // Reject it so the note lands in "error" (retryable) instead of
    // sitting in "saving" forever.
    rejectAllPending("Connection lost before a response arrived.");
    for (const listener of closeListeners) listener();
  });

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

    if (msg.type === "rejected") {
      // Server refused without changing anything (e.g. note limit).
      const pending = pendingRequests.get(msg.idempotencyKey);

      if (!pending) return;

      pendingRequests.delete(msg.idempotencyKey);
      pending.reject(new Error(msg.reason));

      return;
    }

    if (msg.type === "snapshot") {
      pendingSnapshots.shift()?.resolve({ notes: msg.notes, limit: msg.limit });
      return;
    }

    if (msg.type === "deleted") {
      const list = pendingDeletes.get(msg.noteId) ?? [];
      pendingDeletes.delete(msg.noteId);
      for (const pending of list) pending.resolve();
      return;
    }

    if (msg.type === "note-deleted") {
      for (const listener of remoteDeleteListeners) listener(msg.noteId);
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

      // send() on a closed socket silently drops the message, which would
      // leave this promise pending forever — fail fast instead.
      if (socket.readyState !== socket.OPEN) {
        reject(new Error("Not connected to the server."));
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

  const requestSnapshot = (): Promise<Snapshot> => {
    return new Promise((resolve, reject) => {
      if (socket.readyState !== socket.OPEN) {
        reject(new Error("Not connected to the server."));
        return;
      }

      pendingSnapshots.push({ resolve, reject });
      socket.send(JSON.stringify({ type: "list" }));
    });
  };

  const deleteNote = (noteId: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (socket.readyState !== socket.OPEN) {
        reject(new Error("Not connected to the server."));
        return;
      }

      const list = pendingDeletes.get(noteId) ?? [];
      list.push({ resolve, reject });
      pendingDeletes.set(noteId, list);
      socket.send(JSON.stringify({ type: "delete", noteId }));
    });
  };

  const onRemoteDelete = (
    listener: (noteId: string) => void,
  ): (() => void) => {
    remoteDeleteListeners.add(listener);

    return () => remoteDeleteListeners.delete(listener);
  };

  const onClose = (listener: () => void): (() => void) => {
    closeListeners.add(listener);

    return () => closeListeners.delete(listener);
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
    rejectAllPending("Connection closed before a response arrived.");
    remoteUpdateListeners.clear();
    remoteDeleteListeners.clear();
    closeListeners.clear();
    socket.close();
  };

  return {
    save,
    requestSnapshot,
    deleteNote,
    onRemoteUpdate,
    onRemoteDelete,
    onClose,
    waitUntilOpen,
    dispose,
  };
};

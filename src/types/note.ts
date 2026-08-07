// src/types/note.ts
//
// This is the actual "invalid states unrepresentable" pattern from the
// earlier exercise, applied to something real: a note's SYNC status.
//
// The key design decision: each sync state carries EXACTLY the data that
// state needs, and nothing else. This isn't just tidiness — it structurally
// prevents entire bug classes:
//   - You cannot be "saving" without an idempotency key (ties directly
//     back to the idempotency-key exercise — the key must exist BEFORE
//     the request is sent, not as an afterthought).
//   - You cannot be in "conflict" without the server's competing version
//     of the content — so the UI can never render a conflict screen with
//     no data to actually show the user.
//   - You cannot be in "error" without an error message to display.

export type NoteId = string;

interface NoteBase {
  id: NoteId;
  title: string;
  content: string;
  updatedAt: number; // local timestamp of last edit
}

export type Note =
  | (NoteBase & {
      status: "synced";
      serverVersion: number;
    })
  | (NoteBase & {
      status: "dirty"; // has local edits not yet sent to the server
      serverVersion: number;
    })
  | (NoteBase & {
      status: "saving"; // a save request is currently in flight
      serverVersion: number;
      idempotencyKey: string; // REQUIRED — you cannot construct "saving" without one
    })
  | (NoteBase & {
      status: "conflict"; // server rejected our save: someone else changed it first
      serverVersion: number;
      serverContent: string; // the competing version — required to resolve anything
      serverUpdatedAt: number;
    })
  | (NoteBase & {
      status: "error"; // save failed (network, server error, etc.)
      serverVersion: number;
      errorMessage: string;
    });

// --- Exhaustiveness helper ---
// If someone adds a new status to the union above and forgets to handle it
// somewhere, this function makes that a COMPILE ERROR instead of a silent
// runtime gap. This is the standard TypeScript pattern for exhaustive checks.
export function assertNever(value: never): never {
  throw new Error(`Unhandled note status: ${JSON.stringify(value)}`);
}

// --- Explicit state transitions ---
// Rather than letting any code mutate `note.status` directly (which would
// let you accidentally construct an invalid combination by hand), these
// functions are the ONLY sanctioned way to move a note between states.
// Each one takes exactly the data that the destination state requires.

export function markDirty(note: Note, newTitle: string, newContent: string): Note {
  return {
    id: note.id,
    title: newTitle,
    content: newContent,
    updatedAt: Date.now(),
    status: "dirty",
    serverVersion: note.serverVersion,
  };
}

export function markSaving(note: Note, idempotencyKey: string): Note {
  if (note.status !== "dirty") {
    throw new Error(`Cannot save a note that isn't dirty (current status: ${note.status})`);
  }
  return { ...note, status: "saving", idempotencyKey };
}

export function markSynced(note: Note, serverVersion: number): Note {
  return {
    id: note.id,
    title: note.title,
    content: note.content,
    updatedAt: note.updatedAt,
    status: "synced",
    serverVersion,
  };
}

export function markConflict(
  note: Note,
  serverContent: string,
  serverUpdatedAt: number,
  serverVersion: number
): Note {
  return {
    id: note.id,
    title: note.title,
    content: note.content,
    updatedAt: note.updatedAt,
    status: "conflict",
    serverVersion,
    serverContent,
    serverUpdatedAt,
  };
}

export function markError(note: Note, errorMessage: string): Note {
  return {
    id: note.id,
    title: note.title,
    content: note.content,
    updatedAt: note.updatedAt,
    status: "error",
    serverVersion: note.serverVersion,
    errorMessage,
  };
}

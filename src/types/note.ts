/**
 * This is the actual "invalid states unrepresentable" pattern from the
 * earlier exercise, applied to something real: a note's SYNC status.
 *
 * The key design decision: each sync state carries EXACTLY the data that
 * state needs, and nothing else. This isn't just tidiness — it structurally
 * prevents entire bug classes:
 *   - You cannot be "saving" without an idempotency key (ties directly
 *     back to the idempotency-key exercise — the key must exist BEFORE
 *     the request is sent, not as an afterthought).
 *   - You cannot be in "conflict" without the server's competing version
 *     of the content — so the UI can never render a conflict screen with
 *     no data to actually show the user.
 *   - You cannot be in "error" without an error message to display.
 *  */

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
      queuedEdit?: {
        title: string;
        content: string;
        updatedAt: number;
      };
    })
  | (NoteBase & {
      status: "conflict"; // server rejected our save: someone else changed it first
      serverVersion: number;
      serverTitle: string; // NEW
      serverContent: string; // the competing version — required to resolve anything
      serverUpdatedAt: number;
    })
  | (NoteBase & {
      status: "error"; // save failed (network, server error, etc.)
      serverVersion: number;
      errorMessage: string;
    });

/**
 * --- Exhaustiveness helper ---
 * If someone adds a new status to the union above and forgets to handle it
 * somewhere, this function makes that a COMPILE ERROR instead of a silent
 * runtime gap. This is the standard TypeScript pattern for exhaustive checks.
 */
export const assertNever = (value: never): never => {
  throw new Error(`Unhandled note status: ${JSON.stringify(value)}`);
};

/** --- Explicit state transitions ---
 * Rather than letting any code mutate `note.status` directly (which would
 * let you accidentally construct an invalid combination by hand), these
 * functions are the ONLY sanctioned way to move a note between states.
 * Each one takes exactly the data that the destination state requires.
 */

export const markDirty = (
  note: Note,
  newTitle: string,
  newContent: string,
): Note => {
  return {
    id: note.id,
    title: newTitle,
    content: newContent,
    updatedAt: Date.now(),
    status: "dirty",
    serverVersion: note.serverVersion,
  };
};

export const markSaving = (note: Note, idempotencyKey: string): Note => {
  if (note.status !== "dirty") {
    throw new Error(
      `Cannot save a note that isn't dirty (current status: ${note.status})`,
    );
  }

  return { ...note, status: "saving", idempotencyKey };
};

export const markSynced = (note: Note, serverVersion: number): Note => {
  return {
    id: note.id,
    title: note.title,
    content: note.content,
    updatedAt: note.updatedAt,
    status: "synced",
    serverVersion,
  };
};

/**
 * The newest text the user has typed. While saving, that's the queued edit
 * (if any), NOT `title`/`content`, which hold what's in flight. Bind inputs
 * to this, or a re-render mid-save would revert the user's latest keystrokes.
 */
export const latestLocalText = (
  note: Note,
): { title: string; content: string; updatedAt: number } =>
  note.status === "saving" && note.queuedEdit ? note.queuedEdit : note;

export const markConflict = (
  note: Note,
  serverTitle: string,
  serverContent: string,
  serverUpdatedAt: number,
  serverVersion: number,
): Note => {
  // Keep the newest local text: an edit queued during the in-flight save
  // must survive into the conflict state, or it would be silently lost.
  const local = latestLocalText(note);

  return {
    id: note.id,
    title: local.title,
    content: local.content,
    updatedAt: local.updatedAt,
    status: "conflict",
    serverVersion,
    serverTitle,
    serverContent,
    serverUpdatedAt,
  };
};

export const markError = (note: Note, errorMessage: string): Note => {
  const content =
    note.status === "saving" && note.queuedEdit
      ? note.queuedEdit.content
      : note.content;
  const title =
    note.status === "saving" && note.queuedEdit
      ? note.queuedEdit.title
      : note.title;

  return {
    id: note.id,
    title,
    content,
    updatedAt: note.updatedAt,
    status: "error",
    serverVersion: note.serverVersion,
    errorMessage,
  };
};

/**
 * How the user chose to settle a conflict. "merged" carries the text the
 * user produced, so a merge can never be submitted without content.
 */
export type ConflictResolution =
  | { kind: "mine" }
  | { kind: "theirs" }
  | { kind: "merged"; title: string; content: string };

/**
 * The ONLY way out of "conflict".
 *
 * Every outcome rebases onto the server's version: the user has now SEEN
 * the competing edit, so the next save is based on it. Keeping the old
 * serverVersion would make that save stale and conflict again forever.
 */
export const resolveConflict = (
  note: Note,
  resolution: ConflictResolution,
): Note => {
  if (note.status !== "conflict") {
    throw new Error(
      `resolveConflict called on a note that isn't in conflict (status: ${note.status})`,
    );
  }

  switch (resolution.kind) {
    case "theirs":
      return {
        id: note.id,
        title: note.serverTitle,
        content: note.serverContent,
        updatedAt: note.serverUpdatedAt,
        status: "synced",
        serverVersion: note.serverVersion,
      };

    case "mine":
      return {
        id: note.id,
        title: note.title,
        content: note.content,
        updatedAt: Date.now(),
        status: "dirty",
        serverVersion: note.serverVersion,
      };

    case "merged":
      return {
        id: note.id,
        title: resolution.title,
        content: resolution.content,
        updatedAt: Date.now(),
        status: "dirty",
        serverVersion: note.serverVersion,
      };

    default:
      return assertNever(resolution);
  }
};

export const adoptRemote = (
  note: Note,
  remoteTitle: string,
  remoteContent: string,
  serverVersion: number,
  remoteUpdatedAt: number,
): Note => {
  if (note.status !== "synced") {
    throw new Error(
      `Refusing to silently adopt a remote update over local status "${note.status}" — use markConflict instead.`,
    );
  }
  return {
    id: note.id,
    title: remoteTitle,
    content: remoteContent,
    updatedAt: remoteUpdatedAt,
    status: "synced",
    serverVersion,
  };
};

export const queueEdit = (
  note: Note,
  newTitle: string,
  newContent: string,
): Note => {
  switch (note.status) {
    case "synced":
    case "dirty":
      return markDirty(note, newTitle, newContent);

    case "saving":
      return {
        ...note,
        queuedEdit: {
          title: newTitle,
          content: newContent,
          updatedAt: Date.now(),
        },
      };

    case "conflict":
    case "error":
      throw new Error(
        `Cannot edit a note in "${note.status}" status — resolve it first.`,
      );

    default:
      return assertNever(note);
  }
};

export const resolveAfterSave = (note: Note, serverVersion: number): Note => {
  if (note.status !== "saving") {
    throw new Error(
      `resolveAfterSave called on a note that wasn't saving (status: ${note.status})`,
    );
  }

  if (note.queuedEdit) {
    return {
      id: note.id,
      title: note.queuedEdit.title,
      content: note.queuedEdit.content,
      updatedAt: note.queuedEdit.updatedAt,
      status: "dirty",
      serverVersion,
    };
  }

  return markSynced(note, serverVersion);
};

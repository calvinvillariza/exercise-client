// src/utils/noteStatus.ts
//
// This function reads like plain business logic, but it's actually a
// compile-time safety net: the `switch` below is EXHAUSTIVE. If you add a
// new status to the Note union (say, "archived") and forget to add a case
// here, TypeScript will fail to compile — the `assertNever(note)` call in
// the default case only type-checks if every other case has already
// narrowed `note` down to nothing.

import type { Note } from "../types/note";
import { assertNever } from "../types/note";

export interface StatusDisplay {
  label: string;
  color: "gray" | "blue" | "amber" | "red" | "green";
  detail?: string;
}

export const getStatusDisplay = (note: Note): StatusDisplay => {
  switch (note.status) {
    case "synced":
      return { label: "Saved", color: "green" };

    case "dirty":
      return { label: "Unsaved changes", color: "gray" };

    case "saving":
      // Inside this branch, TS knows `note.idempotencyKey` exists —
      // no optional chaining, no runtime check needed.
      return {
        label: note.queuedEdit
          ? "Saving... (more changes queued)"
          : "Saving...",
        color: "blue",
        detail: `key: ${note.idempotencyKey.slice(0, 8)}...`,
      };

    case "conflict":
      // Same here — `note.serverContent` and `note.serverUpdatedAt` are
      // guaranteed to exist in this branch, because the TYPE requires them.
      return {
        label: "Conflict detected",
        color: "amber",
        detail: `Server version updated at ${new Date(note.serverUpdatedAt).toLocaleTimeString()}`,
      };

    case "error":
      return {
        label: "Failed to save",
        color: "red",
        detail: note.errorMessage,
      };

    default:
      // If this line doesn't compile, it means the switch above is no
      // longer exhaustive — TypeScript is telling you a case is missing.
      return assertNever(note);
  }
};

export const canEdit = (note: Note): boolean => {
  /** "saving" notes can still technically be edited locally (the edit would
   * just queue up as the NEXT save) — but conflict/error states should
   * block further edits until the user resolves them.
   */
  switch (note.status) {
    case "synced":
    case "dirty":
    case "saving":
      return true;
    case "conflict":
    case "error":
      return false;
    default:
      return assertNever(note);
  }
};

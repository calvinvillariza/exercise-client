/** Behavior contract:
 *   - Typing updates local state immediately (optimistic).
 *   - After 3s of no further typing, a save actually fires.
 *   - If you keep typing WHILE a save is in flight, the newer content is
 *     queued (via queueEdit -> Note's `queuedEdit` field), not lost and not
 *     overwriting the in-flight request.
 *   - The moment that in-flight save resolves, if a queued edit is waiting,
 *     we save it IMMEDIATELY — no extra debounce wait.
 *   - Cleanup: the debounce timer is cleared on unmount.
 */

import { ref, onUnmounted, getCurrentInstance, type Ref } from "vue";
import type { Note } from "../types/note";
import {
  queueEdit,
  markSaving,
  resolveAfterSave,
  markError,
  markDirty,
  markConflict,
  adoptRemote,
  resolveConflict as resolveConflictState,
  type ConflictResolution,
} from "../types/note";
import { SaveConflictError } from "./errors";

export interface SaveResult {
  serverVersion: number;
}

export type SaveFn = (note: Note) => Promise<SaveResult>;

const DEBOUNCE_MS = 3000;

export const useAutosave = (initialNote: Note, save: SaveFn) => {
  const note = ref<Note>(initialNote) as Ref<Note>;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const dispose = () => {
    disposed = true;
    clearTimer();
  };

  const clearTimer = () => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  };

  const scheduleSave = () => {
    clearTimer();
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void triggerSave();
    }, DEBOUNCE_MS);
  };

  const triggerSave = async (): Promise<void> => {
    if (note.value.status !== "dirty") {
      return; // already saving, synced, or blocked (conflict/error)
    }

    const idempotencyKey = crypto.randomUUID();
    note.value = markSaving(note.value, idempotencyKey);

    try {
      const result = await save(note.value);

      if (disposed) return; // note was closed while this save was in flight

      const resolved = resolveAfterSave(note.value, result.serverVersion);

      note.value = resolved;

      if (resolved.status === "dirty") {
        await triggerSave();
      }
    } catch (err) {
      if (disposed) return;

      if (err instanceof SaveConflictError) {
        note.value = markConflict(
          note.value,
          err.serverTitle,
          err.serverContent,
          err.serverUpdatedAt,
          err.serverVersion,
        );
        return;
      }

      note.value = markError(
        note.value,
        err instanceof Error ? err.message : "Unknown error",
      );
    }
  };

  const edit = (newTitle: string, newContent: string) => {
    if (disposed) {
      throw new Error(
        `Cannot edit — this note's autosave has been disposed (was it closed?)`,
      );
    }

    note.value = queueEdit(note.value, newTitle, newContent);

    if (note.value.status === "dirty") {
      scheduleSave();
    }
  };

  const retry = () => {
    /** Silent no-op here (unlike edt()): a User clicking retry right as a
     * note closes is a plausible race, not a programming error.
     */
    if (disposed) return;

    if (note.value.status !== "error") return;

    note.value = markDirty(note.value, note.value.title, note.value.content);
    scheduleSave();
  };

  const applyRemote = (
    remoteTitle: string,
    remoteContent: string,
    serverVersion: number,
    remoteUpdatedAt: number,
  ) => {
    if (disposed) return;

    if (note.value.status === "synced") {
      note.value = adoptRemote(
        note.value,
        remoteTitle,
        remoteContent,
        serverVersion,
        remoteUpdatedAt,
      );
      return;
    }

    note.value = markConflict(
      note.value,
      remoteTitle,
      remoteContent,
      remoteUpdatedAt,
      serverVersion,
    );
  };

  const resolveConflict = (resolution: ConflictResolution) => {
    // Silent no-op, like retry(): a double-click or a close racing the
    // click is plausible user behaviour, not a programming error.
    if (disposed) return;

    if (note.value.status !== "conflict") return;

    note.value = resolveConflictState(note.value, resolution);

    if (note.value.status === "dirty") {
      scheduleSave();
    }
  };

  if (getCurrentInstance()) {
    onUnmounted(dispose);
  }

  return {
    note,
    edit,
    retry,
    applyRemote,
    resolveConflict,
    dispose,
    isDisposed: () => disposed,
  };
};

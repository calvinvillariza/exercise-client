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

import { ref, onUnmounted, type Ref } from "vue";
import type { Note } from "../types/note";
import {
  queueEdit,
  markSaving,
  resolveAfterSave,
  markError,
  markDirty,
} from "../types/note";

export interface SaveResult {
  serverVersion: number;
}

export type SaveFn = (note: Note) => Promise<SaveResult>;

const DEBOUNCE_MS = 3000;

export const useAutosave = (initialNote: Note, save: SaveFn) => {
  const note = ref<Note>(initialNote) as Ref<Note>;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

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
      const resolved = resolveAfterSave(note.value, result.serverVersion);
      note.value = resolved;

      if (resolved.status === "dirty") {
        // A queued edit was waiting behind this save — save it now,
        // immediately, without another debounce wait.
        await triggerSave();
      }
    } catch (err) {
      note.value = markError(
        note.value,
        err instanceof Error ? err.message : "Unknown error",
      );
    }
  };

  const edit = (newTitle: string, newContent: string) => {
    note.value = queueEdit(note.value, newTitle, newContent);
    if (note.value.status === "dirty") {
      scheduleSave();
    }
  };

  const retry = () => {
    if (note.value.status !== "error") return;
    note.value = markDirty(note.value, note.value.title, note.value.content);
    scheduleSave();
  };

  onUnmounted(() => {
    clearTimer();
  });

  return { note, edit, retry };
};

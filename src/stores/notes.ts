import { defineStore } from "pinia";
import { reactive, watch } from "vue";
import type { Note, NoteId } from "../types/note";
import { useAutosave, type SaveFn } from "../composables/useAutosave";

interface OpenNoteEntry {
  autosave: ReturnType<typeof useAutosave>;
  stopWatch: () => void;
}

export const useNotesStore = defineStore("notes", () => {
  const notes = reactive<Record<NoteId, Note>>({});
  const openEntries = new Map<NoteId, OpenNoteEntry>();

  const loadNotes = (initial: Note[]) => {
    for (const n of initial) {
      notes[n.id] = n;
    }
  };

  const openNote = (id: NoteId, save: SaveFn) => {
    if (openEntries.has(id)) return;

    const current = notes[id];
    if (!current) {
      throw new Error(`Cannot open unknown note: ${id}`);
    }

    const autosave = useAutosave(current, save);

    // flush: "sync" is deliberate — see the note below on why.
    const stopWatch = watch(
      autosave.note,
      (updated) => {
        notes[id] = updated;
      },
      { immediate: true, flush: "sync" },
    );

    openEntries.set(id, { autosave, stopWatch });
  };

  const closeNote = (id: NoteId) => {
    const entry = openEntries.get(id);
    if (!entry) return;
    entry.autosave.dispose();
    entry.stopWatch();
    openEntries.delete(id);
  };

  const editNote = (id: NoteId, title: string, content: string) => {
    const entry = openEntries.get(id);
    if (!entry) {
      throw new Error(
        `Cannot edit note ${id} — it isn't open. Call openNote() first.`,
      );
    }
    entry.autosave.edit(title, content);
  };

  const retryNote = (id: NoteId) => {
    openEntries.get(id)?.autosave.retry();
  };

  const isOpen = (id: NoteId): boolean => {
    return openEntries.has(id);
  };

  const _openCount = (): number => {
    return openEntries.size; // test-only introspection
  };

  return {
    notes,
    loadNotes,
    openNote,
    closeNote,
    editNote,
    retryNote,
    isOpen,
    _openCount,
  };
});

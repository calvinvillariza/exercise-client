import { defineStore } from "pinia";
import { reactive, shallowReactive, computed } from "vue";
import type { ConflictResolution, Note, NoteId } from "../types/note";
import { useAutosave, type SaveFn } from "../composables/useAutosave";
import type { RemoteUpdate } from "../composables/useRealtimeSync";

export const useNotesStore = defineStore("notes", () => {
  const baseNotes = reactive<Record<NoteId, Note>>({});
  const openEntries = shallowReactive(
    new Map<NoteId, ReturnType<typeof useAutosave>>(),
  );

  const notes = computed<Record<NoteId, Note>>(() => {
    const merged: Record<NoteId, Note> = { ...baseNotes };

    for (const [id, autosave] of openEntries) {
      merged[id] = autosave.note.value;
    }

    return merged;
  });

  const loadNotes = (initial: Note[]) => {
    for (const note of initial) {
      baseNotes[note.id] = note;
    }
  };

  const openNote = (id: NoteId, save: SaveFn) => {
    if (openEntries.has(id)) return;

    const current = notes.value[id];

    if (!current) {
      throw new Error(`Cannot open unknown note: ${id}`);
    }

    const autosave = useAutosave(current, save);

    openEntries.set(id, autosave);
  };

  const closeNote = (id: NoteId) => {
    const autosave = openEntries.get(id);

    if (!autosave) return;

    baseNotes[id] = autosave.note.value;
    autosave.dispose();
    openEntries.delete(id);
  };

  /**
   * A brand-new note starts "dirty" at serverVersion 0: the server treats
   * an unknown id as version 0, so the first save's baseVersion matches
   * and creates it. The edit kicks off the normal debounced save.
   */
  const createNote = (save: SaveFn, title = "Untitled", content = ""): NoteId => {
    const id = crypto.randomUUID();

    baseNotes[id] = {
      id,
      title,
      content,
      updatedAt: Date.now(),
      status: "dirty",
      serverVersion: 0,
    };

    openNote(id, save);
    editNote(id, title, content);

    return id;
  };

  /** Drops a note entirely (after a local or remote delete). */
  const removeNote = (id: NoteId) => {
    const autosave = openEntries.get(id);

    if (autosave) {
      autosave.dispose(); // cancels any pending save — the note is gone
      openEntries.delete(id);
    }

    delete baseNotes[id];
  };

  const editNote = (id: NoteId, title: string, content: string) => {
    const autosave = openEntries.get(id);

    if (!autosave) {
      throw new Error(
        `Cannot edit note ${id} — it isn't open. Call openNote() first.`,
      );
    }

    autosave.edit(title, content);
  };

  const retryNote = (id: NoteId) => {
    openEntries.get(id)?.retry();
  };

  const resolveNote = (id: NoteId, resolution: ConflictResolution) => {
    openEntries.get(id)?.resolveConflict(resolution);
  };

  const applyRemoteUpdate = (update: RemoteUpdate) => {
    const autosave = openEntries.get(update.noteId);

    if (autosave) {
      autosave.applyRemote(
        update.title,
        update.content,
        update.serverVersion,
        update.serverUpdatedAt,
      );
      return;
    }

    baseNotes[update.noteId] = {
      id: update.noteId,
      title: update.title,
      content: update.content,
      updatedAt: update.serverUpdatedAt,
      status: "synced",
      serverVersion: update.serverVersion,
    };
  };

  const isOpen = (id: NoteId): boolean => {
    return openEntries.has(id);
  };

  const _openCount = (): number => {
    return openEntries.size;
  };

  return {
    notes,
    loadNotes,
    openNote,
    closeNote,
    createNote,
    removeNote,
    editNote,
    retryNote,
    resolveNote,
    applyRemoteUpdate,
    isOpen,
    _openCount,
  };
});

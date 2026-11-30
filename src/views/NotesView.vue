<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { onBeforeRouteLeave } from "vue-router";
import type { Note } from "../types/note";
import { useNotesStore } from "../stores/notes";
import { useRealtimeSync } from "../composables/useRealtimeSync";
import NoteCard from "../components/NoteCard.vue";
import ExercisePage from "../components/ExercisePage.vue";
import { WS_URL } from "../config";
import { markApiUnreachable } from "../composables/useApiWake";

/**
 * Wires the pieces together: the server's snapshot seeds the store, remote
 * broadcasts flow into store.applyRemoteUpdate, and every note gets an
 * autosave instance that saves through the shared socket.
 */

type Connection = "connecting" | "online" | "offline";

const store = useNotesStore();
const sync = useRealtimeSync(WS_URL);
const connection = ref<Connection>("connecting");
const loadError = ref<string | null>(null);
const actionError = ref<string | null>(null);
// Server-enforced cap; the real value arrives with the snapshot.
const noteLimit = ref(5);

// Creation order (object key order), NOT updatedAt — sorting by edit time
// would move the card you're typing in.
const noteList = computed(() => Object.values(store.notes));
const atLimit = computed(() => noteList.value.length >= noteLimit.value);

// Any note that appears — from the snapshot, a remote broadcast, or
// createNote — gets an autosave instance so it can be edited.
watch(
  // Joined string so the watcher fires only when the SET of ids changes,
  // not on every keystroke that recomputes store.notes.
  () => Object.keys(store.notes).join(","),
  (joined) => {
    for (const id of joined ? joined.split(",") : []) {
      if (!store.isOpen(id)) store.openNote(id, sync.save);
    }
  },
  { immediate: true },
);

sync.onRemoteUpdate(store.applyRemoteUpdate);
sync.onRemoteDelete(store.removeNote);
sync.onClose(() => {
  connection.value = "offline";
  markApiUnreachable(); // the API may be asleep/restarting; re-check next time
});

onMounted(async () => {
  try {
    await sync.waitUntilOpen();
    connection.value = "online";

    const snapshot = await sync.requestSnapshot();
    noteLimit.value = snapshot.limit;
    store.loadNotes(
      snapshot.notes.map(
        (n): Note => ({
          id: n.id,
          title: n.title,
          content: n.content,
          updatedAt: n.updatedAt,
          status: "synced",
          serverVersion: n.serverVersion,
        }),
      ),
    );
  } catch {
    connection.value = "offline";
    loadError.value = `Could not reach ${WS_URL}. Is exercise-api running?`;
  }
});

// Leaving the page disposes the socket, which cancels any pending debounced
// save — so ask first instead of silently dropping the edit.
onBeforeRouteLeave(() => {
  const unsaved = noteList.value.some(
    (n) => n.status === "dirty" || n.status === "saving",
  );
  return !unsaved || window.confirm("Some edits aren't saved yet. Leave anyway?");
});

onUnmounted(() => {
  // The Pinia store outlives this page. Empty it so the next visit starts
  // from a fresh server snapshot instead of stale autosave instances bound
  // to this (now closed) socket.
  for (const id of Object.keys(store.notes)) store.removeNote(id);
  sync.dispose();
});

const addNote = () => {
  // UI guard only; the server enforces the limit for real (and rejects a
  // create that races past it — that note then shows "Failed to save").
  if (atLimit.value) return;
  store.createNote(sync.save);
};

const deleteNote = async (id: string) => {
  if (!window.confirm("Delete this note for everyone?")) return;

  actionError.value = null;
  try {
    // Server first: if it fails, the note stays rather than silently
    // reappearing on the next reload.
    await sync.deleteNote(id);
    store.removeNote(id);
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : "Delete failed.";
  }
};
</script>

<template>
  <ExercisePage
    title="Collaborative Notes"
    group="Realtime"
    :endpoints="['WS save', 'WS list', 'WS delete', 'WS note-updated']"
  >
    <template #definition>
      <p>
        Several people can edit the same notes at once. Each note carries a
        <strong>version number</strong>. When you save, you tell the server
        "I edited version 3". If someone else already saved version 4, the
        server refuses to overwrite their work and sends you a
        <strong>conflict</strong> instead, so you choose what to keep.
      </p>
      <p>
        This is called <em>optimistic concurrency</em>: assume nobody else is
        editing, and only check when you save. Every save also has an
        <em>idempotency key</em>, so a retried request never applies twice.
      </p>
    </template>

    <template #demo>
      <div class="top">
        <span class="conn" :class="connection" data-test="connection">
          {{ connection }}
        </span>
      </div>

      <p class="hint">
        Open this page in two browsers. Edits autosave after 3 seconds of no
        typing and appear in the other browser. Edit the same note in both
        within those 3 seconds to trigger a conflict.
      </p>

      <p v-if="loadError" class="error">{{ loadError }}</p>
      <p v-else-if="connection === 'offline'" class="error">
        Disconnected from the server. Reload the page once it's back.
      </p>

      <p v-if="actionError" class="error">{{ actionError }}</p>

      <div class="toolbar">
        <button
          data-test="add"
          :disabled="connection !== 'online' || atLimit"
          @click="addNote"
        >
          + New note
        </button>
        <span class="count" data-test="count">
          {{ noteList.length }} / {{ noteLimit }} notes
          <template v-if="atLimit"> · limit reached, delete one to add more</template>
        </span>
      </div>

      <p v-if="connection === 'online' && noteList.length === 0" class="hint">
        No notes yet.
      </p>

      <NoteCard
        v-for="note in noteList"
        :key="note.id"
        :note="note"
        @edit="(title, content) => store.editNote(note.id, title, content)"
        @retry="store.retryNote(note.id)"
        @resolve="store.resolveNote(note.id, $event)"
        @delete="deleteNote(note.id)"
      />
    </template>

    <template #takeaways>
      <ul>
        <li>Each note's status (synced, dirty, saving, conflict, error) is a TypeScript discriminated union, so the code can't create an impossible state such as "saving" without an idempotency key.</li>
        <li>An edit you make while a save is in flight is queued, not lost.</li>
        <li>A conflict never overwrites anyone. You see both versions and pick one.</li>
      </ul>
    </template>
  </ExercisePage>
</template>

<style scoped>
.top {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}
.conn {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
}
.conn::before {
  content: "● ";
}
.conn.connecting {
  color: var(--text-muted);
  background: var(--surface-2);
}
.conn.online {
  color: var(--ok);
  background: var(--ok-bg);
}
.conn.offline {
  color: var(--bad);
  background: var(--bad-bg);
}
.hint {
  color: var(--text-muted);
  font-size: 0.875rem;
}
.error {
  color: var(--bad);
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.count {
  font-size: 0.85rem;
  color: var(--text-muted);
}
</style>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import type { Note } from "./types/note";
import { useNotesStore } from "./stores/notes";
import { useRealtimeSync } from "./composables/useRealtimeSync";
import NoteCard from "./components/NoteCard.vue";

/**
 * Wires the pieces together: the server's snapshot seeds the store, remote
 * broadcasts flow into store.applyRemoteUpdate, and every note gets an
 * autosave instance that saves through the shared socket.
 *
 * Default URL uses the page's own hostname, so a second device on the LAN
 * reaches the same server. Override with VITE_WS_URL.
 */
const WS_URL =
  import.meta.env.VITE_WS_URL ?? `ws://${window.location.hostname}:8686`;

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

onUnmounted(() => {
  for (const id of Object.keys(store.notes)) store.closeNote(id);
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
  <main class="app">
    <header class="top">
      <h1>Collab Notes</h1>
      <span class="conn" :class="connection" data-test="connection">
        {{ connection }}
      </span>
    </header>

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
  </main>
</template>

<style scoped>
.app {
  max-width: 560px;
  margin: 2rem auto;
  padding: 0 16px;
  font-family: system-ui;
}
.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.conn {
  font-size: 0.75rem;
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  color: white;
}
.conn.connecting {
  background: gray;
}
.conn.online {
  background: green;
}
.conn.offline {
  background: red;
}
.hint {
  color: #666;
  font-size: 0.9rem;
}
.error {
  color: #b00020;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.count {
  font-size: 0.85rem;
  color: #666;
}
</style>

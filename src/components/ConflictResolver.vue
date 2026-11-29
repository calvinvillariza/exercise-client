<script setup lang="ts">
import { ref } from "vue";
import type { ConflictResolution, Note } from "../types/note";

/**
 * Accepts ONLY a conflict note: the type guarantees serverTitle and
 * serverContent exist, so this component never renders an empty side.
 */
type ConflictNote = Extract<Note, { status: "conflict" }>;

const props = defineProps<{ note: ConflictNote }>();
const emit = defineEmits<{ resolve: [resolution: ConflictResolution] }>();

const merging = ref(false);
const mergedTitle = ref("");
const mergedContent = ref("");

const startMerge = () => {
  // Start from the local text: it's what the user was working on.
  mergedTitle.value = props.note.title;
  mergedContent.value = props.note.content;
  merging.value = true;
};

const submitMerge = () => {
  emit("resolve", {
    kind: "merged",
    title: mergedTitle.value,
    content: mergedContent.value,
  });
  merging.value = false;
};
</script>

<template>
  <div class="resolver">
    <div class="sides">
      <section data-test="mine">
        <h4>Your version</h4>
        <strong>{{ note.title }}</strong>
        <p>{{ note.content }}</p>
      </section>
      <section data-test="theirs">
        <h4>
          Server version
          <small>({{ new Date(note.serverUpdatedAt).toLocaleTimeString() }})</small>
        </h4>
        <strong>{{ note.serverTitle }}</strong>
        <p>{{ note.serverContent }}</p>
      </section>
    </div>

    <div v-if="merging" class="merge">
      <input v-model="mergedTitle" data-test="merge-title" aria-label="Merged title" />
      <textarea
        v-model="mergedContent"
        data-test="merge-content"
        aria-label="Merged content"
        rows="4"
      />
      <div class="actions">
        <button data-test="merge-save" @click="submitMerge">Save merge</button>
        <button data-test="merge-cancel" @click="merging = false">Cancel</button>
      </div>
    </div>

    <div v-else class="actions">
      <button data-test="keep-mine" @click="emit('resolve', { kind: 'mine' })">
        Keep mine
      </button>
      <button data-test="keep-theirs" @click="emit('resolve', { kind: 'theirs' })">
        Keep theirs
      </button>
      <button data-test="merge" @click="startMerge">Merge…</button>
    </div>
  </div>
</template>

<style scoped>
.resolver {
  margin-top: 0.5rem;
}
.sides {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}
.sides section {
  border: 1px solid color-mix(in srgb, var(--warn) 45%, transparent);
  background: var(--warn-bg);
  color: var(--text-h);
  border-radius: var(--radius-sm);
  padding: 0.5rem;
  font-size: 0.85rem;
}
.sides h4 {
  margin: 0 0 0.25rem;
  font-size: 0.75rem;
  color: var(--warn);
}
.sides p {
  margin: 0.25rem 0 0;
  white-space: pre-wrap;
}
.merge {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-top: 0.5rem;
}
.actions {
  display: flex;
  gap: 0.4rem;
  margin-top: 0.5rem;
}
</style>

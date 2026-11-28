<script setup lang="ts">
import { computed } from "vue";
import type { ConflictResolution, Note } from "../types/note";
import { latestLocalText } from "../types/note";
import { canEdit, getStatusDisplay } from "../utils/noteStatus";
import ConflictResolver from "./ConflictResolver.vue";

const props = defineProps<{ note: Note }>();
const emit = defineEmits<{
  edit: [title: string, content: string];
  retry: [];
  delete: [];
  resolve: [resolution: ConflictResolution];
}>();

const text = computed(() => latestLocalText(props.note));
const status = computed(() => getStatusDisplay(props.note));

// StatusDisplay colors are semantic names; "amber" isn't valid CSS.
const BADGE_COLORS = {
  gray: "#6b7280",
  blue: "#2563eb",
  amber: "#d97706",
  red: "#dc2626",
  green: "#16a34a",
} as const;
const editable = computed(() => canEdit(props.note));

const onTitle = (e: Event) =>
  emit("edit", (e.target as HTMLInputElement).value, text.value.content);
const onContent = (e: Event) =>
  emit("edit", text.value.title, (e.target as HTMLTextAreaElement).value);
</script>

<template>
  <article class="card">
    <header>
      <input
        class="title"
        data-test="title"
        aria-label="Title"
        :value="text.title"
        :disabled="!editable"
        @input="onTitle"
      />
      <span class="badge" :style="{ backgroundColor: BADGE_COLORS[status.color] }">
        {{ status.label }}
      </span>
      <button
        class="delete"
        data-test="delete"
        aria-label="Delete note"
        title="Delete note"
        @click="emit('delete')"
      >
        ✕
      </button>
    </header>

    <textarea
      data-test="content"
      aria-label="Content"
      rows="3"
      :value="text.content"
      :disabled="!editable"
      @input="onContent"
    />

    <p v-if="status.detail" class="detail">{{ status.detail }}</p>

    <button v-if="note.status === 'error'" data-test="retry" @click="emit('retry')">
      Retry
    </button>

    <ConflictResolver
      v-if="note.status === 'conflict'"
      :note="note"
      @resolve="emit('resolve', $event)"
    />
  </article>
</template>

<style scoped>
.card {
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 0.75rem 1rem;
  margin-bottom: 0.75rem;
}
header {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}
.title {
  flex: 1;
  font-weight: 600;
  font-size: 1rem;
  border: none;
  padding: 0.2rem 0;
  background: transparent;
}
textarea {
  width: 100%;
  box-sizing: border-box;
  margin-top: 0.4rem;
  font: inherit;
  resize: vertical;
}
.badge {
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  font-size: 0.75rem;
  color: white;
  white-space: nowrap;
}
.delete {
  border: none;
  background: transparent;
  color: #999;
  cursor: pointer;
  font-size: 0.9rem;
  padding: 0.2rem 0.3rem;
}
.delete:hover {
  color: #dc2626;
}
.detail {
  font-size: 0.8rem;
  color: #888;
  margin: 0.25rem 0 0;
}
</style>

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
  gray: "var(--text-muted)",
  blue: "var(--info)",
  amber: "var(--warn)",
  red: "var(--bad)",
  green: "var(--ok)",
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
      <span class="badge" :style="{ '--badge': BADGE_COLORS[status.color] }">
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
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface-2);
  padding: 0.75rem 1rem;
  margin-bottom: 0.75rem;
  transition: border-color 0.15s;
}
.card:focus-within {
  border-color: var(--accent-border);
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
  color: var(--text-h);
  box-shadow: none;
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
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--badge);
  background: color-mix(in srgb, var(--badge) 14%, transparent);
  white-space: nowrap;
}
.delete {
  border: none;
  background: transparent;
  box-shadow: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 0.9rem;
  padding: 0.2rem 0.3rem;
}
.delete:hover:not(:disabled) {
  color: var(--bad);
  background: var(--bad-bg);
  filter: none;
  box-shadow: none;
}
.detail {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin: 0.25rem 0 0;
}
</style>

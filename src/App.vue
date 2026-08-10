<script setup lang="ts">
import { ref } from "vue";
import type { Note } from "./types/note";
import { getStatusDisplay, canEdit } from "./utils/noteStatus";

/**
 * A handful of sample notes, one in EACH sync state, so you can see every
 * branch of getStatusDisplay() render correctly. In later milestones this
 * will come from the Pinia store instead of being hardcoded here.
 * */
const notes = ref<Note[]>([
  {
    id: "1",
    title: "Grocery list",
    content: "Milk, eggs, bread",
    updatedAt: Date.now(),
    status: "synced",
    serverVersion: 3,
  },
  {
    id: "2",
    title: "Meeting notes",
    content: "Discuss Q3 roadmap...",
    updatedAt: Date.now(),
    status: "dirty",
    serverVersion: 5,
  },
  {
    id: "3",
    title: "Recipe idea",
    content: "Try that pasta thing",
    updatedAt: Date.now(),
    status: "saving",
    serverVersion: 2,
    idempotencyKey: "a1b2c3d4-e5f6-7890",
  },
  {
    id: "4",
    title: "Project brainstorm",
    content: "My local version of this note",
    updatedAt: Date.now(),
    status: "conflict",
    serverVersion: 8,
    serverTitle: "Project brainstorm (server version)", // NEW
    serverContent: "Someone else's version of this note",
    serverUpdatedAt: Date.now() - 60_000,
  },
  {
    id: "5",
    title: "Travel plans",
    content: "Book flights",
    updatedAt: Date.now(),
    status: "error",
    serverVersion: 1,
    errorMessage: "Network request failed",
  },
]);
</script>

<template>
  <main style="max-width: 500px; margin: 2rem auto; font-family: system-ui">
    <h1>Collab Notes — Milestone 5</h1>
    <p style="color: #666">
      Proving the typed sync-status model end to end: every branch of the
      discriminated union rendering correctly, with no optional chaining or
      runtime null checks needed anywhere in the template below.
    </p>

    <div
      v-for="note in notes"
      :key="note.id"
      style="
        border: 1px solid #ddd;
        border-radius: 8px;
        padding: 1rem;
        margin-bottom: 0.75rem;
      "
    >
      <div
        style="
          display: flex;
          justify-content: space-between;
          align-items: center;
        "
      >
        <strong>{{ note.title }}</strong>
        <span
          :style="{
            padding: '0.15rem 0.6rem',
            borderRadius: '999px',
            fontSize: '0.75rem',
            color: 'white',
            backgroundColor: getStatusDisplay(note).color,
          }"
        >
          {{ getStatusDisplay(note).label }}
        </span>
      </div>
      <p style="color: #444; margin: 0.5rem 0">{{ note.content }}</p>
      <p
        v-if="getStatusDisplay(note).detail"
        style="font-size: 0.8rem; color: #888; margin: 0"
      >
        {{ getStatusDisplay(note).detail }}
      </p>
      <p style="font-size: 0.8rem; color: #999; margin: 0.25rem 0 0">
        Editable: {{ canEdit(note) ? "yes" : "no (resolve first)" }}
      </p>
    </div>
  </main>
</template>

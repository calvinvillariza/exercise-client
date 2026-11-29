<script setup lang="ts">
import { onMounted, ref } from "vue";
import { exercises } from "../exercises";
import { callApi } from "../composables/useApi";
import { API_URL } from "../config";

type ApiState = "checking" | "up" | "down";
const api = ref<ApiState>("checking");

onMounted(async () => {
  try {
    const res = await callApi("/healthz");
    api.value = res.ok ? "up" : "down";
  } catch {
    api.value = "down";
  }
});
</script>

<template>
  <div class="home">
    <h1>Exercise Lab</h1>
    <p class="lead">
      Interactive demos of the backend exercises in <code>exercise-api</code>.
      Each page explains one idea in plain words, then lets you poke the real
      API and watch it happen.
    </p>

    <p class="status">
      API at <code>{{ API_URL }}</code>:
      <span v-if="api === 'checking'" class="pill info">checking…</span>
      <span v-else-if="api === 'up'" class="pill ok">online</span>
      <span v-else class="pill bad">offline. Start it with <code>npm run dev</code> in exercise-api</span>
    </p>

    <div class="grid">
      <RouterLink v-for="e in exercises" :key="e.slug" :to="`/${e.slug}`" class="tile">
        <span class="group">{{ e.group }}</span>
        <strong>{{ e.title }}</strong>
        <span class="summary">{{ e.summary }}</span>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.home {
  max-width: 960px;
}
.lead {
  color: var(--text-h);
  max-width: 62ch;
  margin-bottom: 16px;
}
.status {
  margin-bottom: 24px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}
.tile {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 10px;
  text-decoration: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.tile:hover {
  border-color: var(--accent-border);
  box-shadow: var(--shadow);
}
.tile strong {
  color: var(--text-h);
}
.group {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--accent);
}
.summary {
  font-size: 0.88rem;
  color: var(--text);
}
</style>

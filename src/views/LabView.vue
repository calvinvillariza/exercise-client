<script setup lang="ts">
import { onMounted, ref } from "vue";
import { exercises } from "../exercises";
import { glossary } from "../glossary";
import { callApi } from "../composables/useApi";
import { API_URL } from "../config";

type ApiState = "checking" | "up" | "down";
const api = ref<ApiState>("checking");

const groupCount = new Set(exercises.map((e) => e.group)).size;
const termCount = Object.values(glossary).reduce((n, t) => n + t.length, 0);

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
    <section class="hero">
      <span class="pill info">Backend learning playground</span>
      <h1>Learn backend concepts by <span class="grad">watching them run</span>.</h1>
      <p class="lead">
        Interactive demos of the exercises in <code>exercise-api</code>. Each
        page explains one idea in plain words, then lets you poke the real
        API and see what happens.
      </p>

      <div class="stats">
        <div class="stat"><strong>{{ exercises.length }}</strong><span>exercises</span></div>
        <div class="stat"><strong>{{ groupCount }}</strong><span>topics</span></div>
        <div class="stat"><strong>{{ termCount }}</strong><span>glossary terms</span></div>
        <div class="stat api" :class="api">
          <strong><span class="dot" />{{ api === "checking" ? "…" : api === "up" ? "Online" : "Offline" }}</strong>
          <span>API · {{ API_URL.replace(/^https?:\/\//, "") }}</span>
        </div>
      </div>
      <p v-if="api === 'down'" class="muted">
        Start it with <code>npm run dev</code> in exercise-api, then reload.
      </p>
    </section>

    <div class="grid">
      <RouterLink v-for="e in exercises" :key="e.slug" :to="`/${e.slug}`" class="tile">
        <div class="tile-top">
          <span class="tile-icon">{{ e.icon }}</span>
          <span class="group">{{ e.group }}</span>
        </div>
        <strong>{{ e.title }}</strong>
        <span class="summary">{{ e.summary }}</span>
        <span class="go">Open →</span>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.home {
  max-width: 1040px;
  margin: 0 auto;
}
.hero {
  position: relative;
  padding: 40px 36px;
  margin-bottom: 28px;
  border-radius: 24px;
  border: 1px solid var(--border);
  background:
    radial-gradient(600px 240px at 0% 0%, var(--accent-bg), transparent 70%),
    radial-gradient(500px 240px at 100% 100%, color-mix(in srgb, var(--accent-2) 14%, transparent), transparent 70%),
    var(--surface);
  box-shadow: var(--shadow);
  overflow: hidden;
}
.hero h1 {
  font-size: clamp(1.8rem, 4vw, 2.8rem);
  max-width: 20ch;
  margin: 14px 0 12px;
}
.grad {
  background: var(--gradient);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.lead {
  font-size: 1.05rem;
  max-width: 60ch;
  margin-bottom: 24px;
}
.stats {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 8px;
}
.stat {
  display: flex;
  flex-direction: column;
  padding: 10px 16px;
  border-radius: var(--radius);
  background: var(--glass);
  border: 1px solid var(--border);
  backdrop-filter: blur(6px);
}
.stat strong {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1.2rem;
  color: var(--text-h);
  letter-spacing: -0.02em;
}
.stat span {
  font-size: 0.75rem;
  color: var(--text-muted);
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--text-muted);
}
.api.up .dot {
  background: var(--ok);
  box-shadow: 0 0 0 4px var(--ok-bg);
}
.api.down .dot {
  background: var(--bad);
  box-shadow: 0 0 0 4px var(--bad-bg);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 14px;
}
.tile {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 18px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border);
  background: var(--surface);
  text-decoration: none;
  box-shadow: var(--shadow-sm);
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s;
}
.tile:hover {
  transform: translateY(-3px);
  border-color: var(--accent-border);
  box-shadow: var(--shadow-lg);
}
.tile-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
.tile-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  font-size: 1.2rem;
  background: var(--surface-2);
  border: 1px solid var(--border);
}
.group {
  font-size: 0.68rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--accent);
}
.tile strong {
  color: var(--text-h);
  font-size: 1rem;
}
.summary {
  font-size: 0.86rem;
  color: var(--text);
  flex: 1;
}
.go {
  margin-top: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--accent);
  opacity: 0;
  transform: translateX(-4px);
  transition: opacity 0.18s, transform 0.18s;
}
.tile:hover .go,
.tile:focus-visible .go {
  opacity: 1;
  transform: none;
}

@media (max-width: 600px) {
  .hero {
    padding: 28px 20px;
  }
}
</style>

<script setup lang="ts">
import { reactive } from "vue";
import type { Job } from "../profile";

defineProps<{ jobs: Job[] }>();

/** Long highlight lists show this many until expanded. */
const PREVIEW = 3;
const expanded = reactive(new Set<string>());
const toggle = (key: string) =>
  expanded.has(key) ? expanded.delete(key) : expanded.add(key);
const visible = (key: string, items: string[]) =>
  expanded.has(key) ? items : items.slice(0, PREVIEW);
</script>

<template>
  <ol class="timeline">
    <li v-for="job in jobs" :key="job.company" class="job">
      <span class="node" aria-hidden="true" />
      <header class="job-head">
        <div>
          <h3>{{ job.company }}</h3>
          <p class="role">{{ job.role }}</p>
        </div>
        <span class="period">{{ job.period }}</span>
      </header>
      <p v-if="job.summary" class="summary">{{ job.summary }}</p>

      <template v-if="job.highlights.length">
        <ul class="bullets">
          <li v-for="h in visible(job.company, job.highlights)" :key="h">{{ h }}</li>
        </ul>
        <button
          v-if="job.highlights.length > PREVIEW"
          class="more"
          @click="toggle(job.company)"
        >
          {{ expanded.has(job.company) ? "Show less" : `Show ${job.highlights.length - PREVIEW} more` }}
        </button>
        <div v-if="job.tech.length" class="chips">
          <span v-for="t in job.tech" :key="t" class="chip">{{ t }}</span>
        </div>
      </template>

      <div v-if="job.engagements.length" class="engagements">
        <article v-for="e in job.engagements" :key="e.title" class="engagement">
          <header class="eng-head">
            <div>
              <span class="kind">{{ e.kind }}</span>
              <h4>{{ e.title }}</h4>
              <p class="sub">{{ e.subtitle }}</p>
            </div>
            <span class="period small">{{ e.period }}</span>
          </header>
          <ul class="bullets">
            <li v-for="h in visible(e.title, e.highlights)" :key="h">{{ h }}</li>
          </ul>
          <button v-if="e.highlights.length > PREVIEW" class="more" @click="toggle(e.title)">
            {{ expanded.has(e.title) ? "Show less" : `Show ${e.highlights.length - PREVIEW} more` }}
          </button>
          <div class="chips">
            <span v-for="t in e.tech" :key="t" class="chip">{{ t }}</span>
          </div>
        </article>
      </div>
    </li>
  </ol>
</template>

<style scoped>
.timeline {
  list-style: none;
  margin: 0;
  padding: 0 0 0 28px;
  position: relative;
}
.timeline::before {
  content: "";
  position: absolute;
  left: 7px;
  top: 8px;
  bottom: 8px;
  width: 2px;
  border-radius: 2px;
  background: linear-gradient(var(--accent), var(--accent-2) 60%, var(--border));
  opacity: 0.6;
}
.job {
  position: relative;
  padding-bottom: 32px;
}
.job:last-child {
  padding-bottom: 0;
}
.node {
  position: absolute;
  left: -28px;
  top: 4px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--surface);
  border: 3px solid var(--accent);
  box-shadow: 0 0 0 4px var(--accent-bg);
}
.job-head,
.eng-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}
h3 {
  margin: 0;
  font-size: 1.15rem;
}
.role {
  margin: 2px 0 0;
  font-weight: 600;
  color: var(--accent);
  font-size: 0.92rem;
}
.period {
  font-family: var(--mono);
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--text-h);
  background: var(--surface-2);
  border: 1px solid var(--border);
  padding: 3px 10px;
  border-radius: 999px;
  white-space: nowrap;
}
.period.small {
  font-size: 0.7rem;
}
.summary {
  margin: 10px 0 14px;
  color: var(--text-h);
  max-width: 72ch;
}
.engagements {
  display: grid;
  gap: 12px;
}
.engagement {
  padding: 16px 18px;
  border-radius: var(--radius-lg);
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
  transition: border-color 0.18s;
}
.engagement:hover {
  border-color: var(--accent-border);
}
.kind {
  font-size: 0.66rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--accent);
}
h4 {
  margin: 2px 0 0;
  font-size: 1rem;
  color: var(--text-h);
}
.sub {
  margin: 2px 0 0;
  font-size: 0.84rem;
  color: var(--text);
}
.bullets {
  margin: 12px 0 8px;
  padding-left: 18px;
}
.bullets li {
  font-size: 0.88rem;
  line-height: 1.6;
  color: var(--text-h);
  margin-bottom: 6px;
}
.bullets li::marker {
  color: var(--accent);
}
.more {
  padding: 0;
  margin: 0 0 10px;
  border: 0;
  background: none;
  box-shadow: none;
  color: var(--accent);
  font-size: 0.82rem;
  font-weight: 600;
}
.more:hover:not(:disabled) {
  filter: none;
  box-shadow: none;
  text-decoration: underline;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.chip {
  font-size: 0.72rem;
  font-weight: 500;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  color: var(--text-h);
}

@media (max-width: 600px) {
  .timeline {
    padding-left: 22px;
  }
  .node {
    left: -22px;
  }
  .timeline::before {
    left: 6px;
  }
}
</style>

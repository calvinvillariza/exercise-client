<script setup lang="ts">
import { computed } from "vue";
import type { Snippet } from "../snippets";

const props = defineProps<{ snippet: Snippet; kind: "main" | "support" }>();

const lines = computed(() =>
  props.snippet.code.split("\n").map((text, i) => {
    const number = props.snippet.startLine + i;
    return { number, text, hit: props.snippet.highlight.includes(number) };
  }),
);
</script>

<template>
  <figure class="snippet" :class="kind">
    <figcaption>
      <span class="pill" :class="{ info: kind === 'main' }">{{ kind === "main" ? "Main" : "Support" }}</span>
      <a :href="snippet.url" target="_blank" rel="noopener">{{ snippet.file }}:{{ snippet.startLine }}</a>
      <p>{{ snippet.note }}</p>
    </figcaption>
    <pre tabindex="0" :aria-label="`Code from ${snippet.file}`"><code><span v-for="l in lines" :key="l.number" class="line" :class="{ hit: l.hit }"><span class="no" aria-hidden="true">{{ l.number }}</span>{{ l.text }}
</span></code></pre>
  </figure>
</template>

<style scoped>
.snippet {
  margin: 0 0 18px;
}
.snippet:last-child {
  margin-bottom: 0;
}
figcaption {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin-bottom: 8px;
}
figcaption a {
  font-family: var(--mono);
  font-size: 0.78rem;
  overflow-wrap: anywhere;
}
figcaption p {
  flex-basis: 100%;
  margin: 0;
  color: var(--text-h);
  max-width: 70ch;
}
pre {
  margin: 0;
  padding: 10px 0;
}
.support .pill {
  background: var(--surface-2);
}
.snippet.main pre {
  border-color: var(--accent-border);
}
code {
  display: block;
  width: max-content;
  min-width: 100%;
}
.line {
  display: block;
  padding-right: 16px;
  border-left: 3px solid transparent;
}
.line.hit {
  background: var(--accent-bg);
  border-left-color: var(--accent);
}
.no {
  display: inline-block;
  width: 3.5em;
  padding-right: 1.2em;
  text-align: right;
  color: var(--text-muted);
  user-select: none;
}
</style>

<script setup lang="ts">
/**
 * Common layout for every exercise page, so each one reads the same way:
 * what it is (plain English) → try it live → the code behind it → what to
 * notice → glossary.
 */
import { computed } from "vue";
import { useRoute } from "vue-router";
import { glossary } from "../glossary";
import { exercises } from "../exercises";
import { snippets } from "../snippets";
import CodeSnippet from "./CodeSnippet.vue";

defineProps<{
  title: string;
  group: string;
  /** API endpoints this page talks to, shown as chips. */
  endpoints?: string[];
}>();

// Route name = exercise slug (see router.ts), so each page gets its icon,
// summary and glossary without every view passing them in.
const route = useRoute();
const meta = computed(() => exercises.find((e) => e.slug === route.name));
const topicCode = computed(() => snippets[String(route.name)]);
const terms = computed(() =>
  [...(glossary[String(route.name)] ?? [])].sort((a, b) =>
    a.term.localeCompare(b.term),
  ),
);
</script>

<template>
  <article class="exercise">
    <header class="hero">
      <div class="hero-icon" aria-hidden="true">{{ meta?.icon }}</div>
      <div class="hero-text">
        <span class="pill info">{{ group }}</span>
        <h1>{{ title }}</h1>
        <p v-if="meta" class="summary">{{ meta.summary }}</p>
        <div v-if="endpoints?.length" class="endpoints">
          <code v-for="ep in endpoints" :key="ep">{{ ep }}</code>
        </div>
      </div>
    </header>

    <section class="block definition">
      <h2><span class="step">01</span> What is it?</h2>
      <slot name="definition" />
    </section>

    <section class="block demo">
      <h2><span class="step">02</span> Try it <span class="live">● live</span></h2>
      <slot name="demo" />
    </section>

    <section v-if="topicCode" class="block source">
      <h2><span class="step">03</span> Code that makes it work</h2>
      <CodeSnippet :snippet="topicCode.main" kind="main" />
      <template v-if="topicCode.support.length">
        <h3>Supporting code</h3>
        <CodeSnippet v-for="s in topicCode.support" :key="s.url" :snippet="s" kind="support" />
      </template>
    </section>

    <section v-if="$slots.takeaways" class="block takeaways">
      <h2><span class="step">{{ topicCode ? "04" : "03" }}</span> What to notice</h2>
      <slot name="takeaways" />
    </section>

    <section v-if="terms.length" class="glossary">
      <h2><span class="step">Aa</span> Glossary</h2>
      <dl>
        <div v-for="t in terms" :key="t.term" class="term">
          <dt>{{ t.term }}</dt>
          <dd>{{ t.definition }}</dd>
        </div>
      </dl>
    </section>
  </article>
</template>

<style scoped>
.exercise {
  max-width: 880px;
  margin: 0 auto;
}

/* ── Hero ── */
.hero {
  display: flex;
  gap: 20px;
  align-items: flex-start;
  margin-bottom: 28px;
}
.hero-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: 18px;
  font-size: 1.9rem;
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: var(--shadow), inset 0 0 0 4px var(--accent-bg);
}
.hero-text {
  min-width: 0;
}
.hero-text .pill {
  margin-bottom: 8px;
}
.summary {
  font-size: 1.05rem;
  color: var(--text);
  margin-bottom: 12px;
}
.endpoints {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.endpoints code {
  font-size: 0.75rem;
  background: var(--surface);
}

/* ── Content blocks ── */
.block {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 22px 24px;
  margin-bottom: 16px;
  box-shadow: var(--shadow-sm);
}
h2 {
  display: flex;
  align-items: center;
  gap: 10px;
}
.step {
  display: inline-grid;
  place-items: center;
  min-width: 30px;
  height: 24px;
  padding: 0 6px;
  border-radius: 7px;
  font-family: var(--mono);
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--accent);
  background: var(--accent-bg);
}
.live {
  margin-left: auto;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--ok);
  letter-spacing: 0.02em;
}
.demo {
  position: relative;
  border-color: var(--accent-border);
  box-shadow: var(--shadow), 0 0 0 4px var(--accent-bg);
}
.definition :deep(p),
.takeaways :deep(li) {
  color: var(--text-h);
  max-width: 70ch;
}
.definition :deep(strong) {
  color: var(--accent);
  font-weight: 600;
}
.takeaways :deep(ul) {
  list-style: none;
  padding: 0;
  margin: 0;
}
.takeaways :deep(li) {
  position: relative;
  padding-left: 22px;
  margin-bottom: 8px;
}
.takeaways :deep(li)::before {
  content: "→";
  position: absolute;
  left: 0;
  color: var(--accent);
  font-weight: 600;
}

.source h3 {
  margin: 22px 0 12px;
}

/* ── Glossary ── */
.glossary {
  margin-top: 36px;
}
.glossary dl {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 10px;
  margin: 0;
}
.term {
  padding: 12px 14px;
  border-radius: var(--radius);
  background: var(--surface);
  border: 1px solid var(--border);
  transition: border-color 0.15s, transform 0.15s;
}
.term:hover {
  border-color: var(--accent-border);
  transform: translateY(-1px);
}
.term dt {
  font-weight: 600;
  color: var(--text-h);
  font-size: 0.875rem;
  margin-bottom: 3px;
}
.term dd {
  margin: 0;
  font-size: 0.83rem;
  line-height: 1.55;
  color: var(--text);
}

@media (max-width: 600px) {
  .hero {
    flex-direction: column;
    gap: 14px;
  }
  .hero-icon {
    width: 52px;
    height: 52px;
    font-size: 1.5rem;
  }
  .block {
    padding: 18px 16px;
  }
}
</style>

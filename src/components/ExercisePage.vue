<script setup lang="ts">
/**
 * Common layout for every exercise page, so each one reads the same way:
 * what it is (plain English) → try it live → what to notice.
 */
import { computed } from "vue";
import { useRoute } from "vue-router";
import { glossary } from "../glossary";

defineProps<{
  title: string;
  group: string;
  /** API endpoints this page talks to, shown as chips. */
  endpoints?: string[];
}>();

// Route name = exercise slug (see router.ts), so each page gets its terms
// without every view having to pass them in.
const route = useRoute();
const terms = computed(() =>
  [...(glossary[String(route.name)] ?? [])].sort((a, b) =>
    a.term.localeCompare(b.term),
  ),
);
</script>

<template>
  <article class="exercise">
    <header>
      <span class="pill info">{{ group }}</span>
      <h1>{{ title }}</h1>
      <div v-if="endpoints?.length" class="endpoints">
        <code v-for="ep in endpoints" :key="ep">{{ ep }}</code>
      </div>
    </header>

    <section class="definition">
      <h2>What is it?</h2>
      <slot name="definition" />
    </section>

    <section class="demo">
      <h2>Try it</h2>
      <div class="card"><slot name="demo" /></div>
    </section>

    <section v-if="$slots.takeaways" class="takeaways">
      <h2>What to notice</h2>
      <slot name="takeaways" />
    </section>

    <section v-if="terms.length" class="glossary">
      <h2>Glossary</h2>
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
  max-width: 820px;
}
header .pill {
  margin-bottom: 10px;
}
.endpoints {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.definition :deep(p),
.takeaways :deep(li) {
  color: var(--text-h);
  max-width: 68ch;
}
.card {
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 18px;
}
.takeaways :deep(ul) {
  padding-left: 20px;
  margin: 0;
}
.takeaways :deep(li) {
  margin-bottom: 6px;
}
.glossary {
  margin-top: 36px;
  padding-top: 8px;
  border-top: 1px solid var(--border);
}
.glossary dl {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 10px;
  margin: 0;
}
.term {
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--code-bg);
}
.term dt {
  font-weight: 600;
  color: var(--text-h);
  font-size: 0.9rem;
  margin-bottom: 2px;
}
.term dd {
  margin: 0;
  font-size: 0.86rem;
  color: var(--text);
}
</style>

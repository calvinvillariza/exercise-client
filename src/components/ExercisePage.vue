<script setup lang="ts">
/**
 * Common layout for every exercise page, so each one reads the same way:
 * what it is (plain English) → try it live → what to notice.
 */
defineProps<{
  title: string;
  group: string;
  /** API endpoints this page talks to, shown as chips. */
  endpoints?: string[];
}>();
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
</style>

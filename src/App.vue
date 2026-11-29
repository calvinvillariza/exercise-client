<script setup lang="ts">
import { ref, watch } from "vue";
import { useRoute } from "vue-router";
import { exercises, type Exercise } from "./exercises";

const groups = exercises.reduce<Record<string, Exercise[]>>((acc, e) => {
  (acc[e.group] ??= []).push(e);
  return acc;
}, {});

// Mobile: the menu is a drawer; close it after navigating.
const menuOpen = ref(false);
const route = useRoute();
watch(
  () => route.fullPath,
  () => (menuOpen.value = false),
);
</script>

<template>
  <div class="shell">
    <header class="mobile-bar">
      <button class="ghost" aria-label="Toggle menu" @click="menuOpen = !menuOpen">☰</button>
      <RouterLink to="/" class="brand">Exercise Lab</RouterLink>
    </header>

    <aside class="sidebar" :class="{ open: menuOpen }">
      <RouterLink to="/" class="brand">Exercise Lab</RouterLink>
      <nav>
        <section v-for="(items, group) in groups" :key="group">
          <h3>{{ group }}</h3>
          <RouterLink
            v-for="e in items"
            :key="e.slug"
            :to="`/${e.slug}`"
            :title="e.summary"
            class="nav-item"
          >
            {{ e.title }}
          </RouterLink>
        </section>
      </nav>
    </aside>

    <main class="content">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.shell {
  display: grid;
  grid-template-columns: 260px 1fr;
  min-height: 100svh;
}
.sidebar {
  position: sticky;
  top: 0;
  height: 100svh;
  overflow-y: auto;
  border-right: 1px solid var(--border);
  padding: 20px 12px;
  box-sizing: border-box;
  background: var(--bg);
}
.brand {
  display: block;
  font-weight: 600;
  font-size: 1.1rem;
  color: var(--text-h);
  text-decoration: none;
  padding: 0 10px 16px;
}
h3 {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin: 16px 10px 6px;
  color: var(--text);
  font-weight: 600;
}
.nav-item {
  display: block;
  padding: 7px 10px;
  border-radius: 6px;
  color: var(--text-h);
  text-decoration: none;
  font-size: 0.92rem;
}
.nav-item:hover {
  background: var(--code-bg);
}
.nav-item.router-link-active {
  background: var(--accent-bg);
  color: var(--accent);
  font-weight: 500;
}
.content {
  min-width: 0;
  padding: 32px 40px 64px;
}
.mobile-bar {
  display: none;
}

@media (max-width: 800px) {
  .shell {
    grid-template-columns: 1fr;
  }
  .mobile-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 16px;
    border-bottom: 1px solid var(--border);
    position: sticky;
    top: 0;
    background: var(--bg);
    z-index: 20;
  }
  .mobile-bar .brand {
    padding: 0;
  }
  .sidebar {
    position: fixed;
    top: 49px;
    left: 0;
    height: calc(100svh - 49px);
    width: 260px;
    z-index: 10;
    transform: translateX(-100%);
    transition: transform 0.2s;
  }
  .sidebar.open {
    transform: none;
    box-shadow: var(--shadow);
  }
  .sidebar > .brand {
    display: none;
  }
  .content {
    padding: 20px 16px 48px;
  }
}
</style>

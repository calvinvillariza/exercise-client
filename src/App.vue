<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { exercises, type Exercise } from "./exercises";
import ThemeToggle from "./components/ThemeToggle.vue";
import { profile } from "./profile";
import { wakeState, wakeSeconds } from "./composables/useApiWake";

const groups = exercises.reduce<Record<string, Exercise[]>>((acc, e) => {
  (acc[e.group] ??= []).push(e);
  return acc;
}, {});

const route = useRoute();
const current = computed(() => exercises.find((e) => e.slug === route.name));

// Mobile: the menu is a drawer; close it after navigating.
const menuOpen = ref(false);
watch(
  () => route.fullPath,
  () => (menuOpen.value = false),
);
</script>

<template>
  <div class="shell">
    <aside class="sidebar" :class="{ open: menuOpen }">
      <RouterLink to="/" class="brand">
        <span class="logo">λ</span>
        <span class="brand-text">
          <span>{{ profile.name }}</span>
          <small>{{ profile.role }}</small>
        </span>
      </RouterLink>

      <nav>
        <RouterLink to="/" class="nav-item" exact-active-class="active">
          <span class="icon">👋</span> About me
        </RouterLink>
        <RouterLink to="/lab" class="nav-item" exact-active-class="active">
          <span class="icon">🧪</span> Exercise Lab
        </RouterLink>
        <section v-for="(items, group) in groups" :key="group">
          <h3>{{ group }}</h3>
          <RouterLink
            v-for="e in items"
            :key="e.slug"
            :to="`/${e.slug}`"
            :title="e.summary"
            class="nav-item"
            active-class="active"
          >
            <span class="icon">{{ e.icon }}</span>
            {{ e.title }}
          </RouterLink>
        </section>
      </nav>
    </aside>

    <div v-if="menuOpen" class="backdrop" @click="menuOpen = false" />

    <div class="main">
      <header class="topbar">
        <button class="ghost menu-btn" aria-label="Toggle menu" @click="menuOpen = !menuOpen">☰</button>
        <nav class="crumbs" aria-label="Breadcrumb">
          <RouterLink to="/">{{ profile.name }}</RouterLink>
          <template v-if="route.name === 'lab' || current">
            <span class="sep">/</span>
            <RouterLink v-if="current" to="/lab">Exercise Lab</RouterLink>
            <span v-else class="here">Exercise Lab</span>
          </template>
          <template v-if="current">
            <span class="sep">/</span>
            <span class="muted-crumb">{{ current.group }}</span>
            <span class="sep">/</span>
            <span class="here">{{ current.title }}</span>
          </template>
        </nav>
        <ThemeToggle />
      </header>

      <div v-if="wakeState === 'waking'" class="wake-banner" role="status" aria-live="polite">
        <span class="spinner" aria-hidden="true" />
        <span>
          <strong>Waking up the API…</strong>
          It runs on Render's free tier, which sleeps when idle. This can take
          up to a minute.<template v-if="wakeSeconds > 0"> ({{ wakeSeconds }}s)</template>
        </span>
      </div>
      <div v-else-if="wakeState === 'failed'" class="wake-banner failed" role="alert">
        <span>
          <strong>The API didn't respond.</strong> The demos need it. Try
          reloading in a minute.
        </span>
      </div>

      <main class="content">
        <RouterView v-slot="{ Component }">
          <Transition name="page" mode="out-in">
            <component :is="Component" :key="route.path" />
          </Transition>
        </RouterView>
      </main>
    </div>
  </div>
</template>

<style scoped>
.shell {
  display: grid;
  grid-template-columns: 272px 1fr;
  min-height: 100svh;
}

/* ── Sidebar ── */
.sidebar {
  position: sticky;
  top: 0;
  height: 100svh;
  overflow-y: auto;
  padding: 18px 14px 24px;
  background: var(--surface);
  border-right: 1px solid var(--border);
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 8px 18px;
  font-weight: 700;
  font-size: 1.05rem;
  letter-spacing: -0.02em;
  color: var(--text-h);
  text-decoration: none;
}
.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
  min-width: 0;
}
.brand-text small {
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--text-muted);
  letter-spacing: 0;
}
.logo {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--gradient);
  color: white;
  font-weight: 700;
  box-shadow: 0 6px 16px -6px var(--accent);
}
h3 {
  font-size: 0.68rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.09em;
  color: var(--text-muted);
  margin: 20px 10px 6px;
}
.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  margin: 1px 0;
  border-radius: var(--radius-sm);
  color: var(--text);
  text-decoration: none;
  font-size: 0.875rem;
  font-weight: 500;
  transition: background-color 0.15s, color 0.15s;
}
.nav-item:hover {
  background: var(--surface-2);
  color: var(--text-h);
}
.nav-item.active {
  background: var(--accent-bg);
  color: var(--accent);
}
.nav-item.active::before {
  content: "";
  position: absolute;
  left: -14px;
  top: 8px;
  bottom: 8px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--gradient);
}
.icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: var(--surface-2);
  font-size: 0.85rem;
  flex: none;
}
.nav-item.active .icon {
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}

/* ── Main ── */
.main {
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.topbar {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 12px;
  height: 56px;
  padding: 0 32px;
  background: var(--glass);
  backdrop-filter: saturate(180%) blur(12px);
  -webkit-backdrop-filter: saturate(180%) blur(12px);
  border-bottom: 1px solid var(--border);
}
.crumbs {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  white-space: nowrap;
  overflow: hidden;
}
.crumbs a {
  color: var(--text);
  text-decoration: none;
}
.crumbs a:hover {
  color: var(--text-h);
}
.sep,
.muted-crumb {
  color: var(--text-muted);
}
.here {
  color: var(--text-h);
  font-weight: 550;
  overflow: hidden;
  text-overflow: ellipsis;
}
.menu-btn {
  display: none;
  padding: 6px 10px;
}
.content {
  padding: 36px 40px 80px;
}

/* API wake-up banner */
.wake-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 16px 40px 0;
  padding: 12px 16px;
  border-radius: var(--radius);
  border: 1px solid var(--accent-border);
  background: var(--accent-bg);
  color: var(--text-h);
  font-size: 0.875rem;
}
.wake-banner.failed {
  border-color: color-mix(in srgb, var(--bad) 40%, transparent);
  background: var(--bad-bg);
}
.spinner {
  flex: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid var(--accent-border);
  border-top-color: var(--accent);
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* Page transition */
.page-enter-active,
.page-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.page-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.page-leave-to {
  opacity: 0;
}

.backdrop {
  display: none;
}

@media (max-width: 860px) {
  .shell {
    grid-template-columns: 1fr;
  }
  .sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    width: 280px;
    z-index: 30;
    transform: translateX(-100%);
    transition: transform 0.22s ease;
    box-shadow: var(--shadow-lg);
  }
  .sidebar.open {
    transform: none;
  }
  .backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 20;
    background: rgba(0, 0, 0, 0.4);
    backdrop-filter: blur(2px);
  }
  .menu-btn {
    display: inline-block;
  }
  .topbar {
    padding: 0 16px;
  }
  .muted-crumb,
  .muted-crumb + .sep {
    display: none;
  }
  .content {
    padding: 24px 16px 56px;
  }
  .wake-banner {
    margin: 12px 16px 0;
  }
}
</style>

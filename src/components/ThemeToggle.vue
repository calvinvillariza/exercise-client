<script setup lang="ts">
import { useTheme, type ThemeMode } from "../composables/useTheme";

const { mode } = useTheme();
const OPTIONS: { value: ThemeMode; icon: string; label: string }[] = [
  { value: "light", icon: "☀", label: "Light theme" },
  { value: "system", icon: "◐", label: "Match system theme" },
  { value: "dark", icon: "☾", label: "Dark theme" },
];
</script>

<template>
  <div class="toggle" role="radiogroup" aria-label="Theme">
    <button
      v-for="o in OPTIONS"
      :key="o.value"
      role="radio"
      :aria-checked="mode === o.value"
      :aria-label="o.label"
      :title="o.label"
      :class="{ active: mode === o.value }"
      @click="mode = o.value"
    >
      {{ o.icon }}
    </button>
  </div>
</template>

<style scoped>
.toggle {
  display: inline-flex;
  padding: 3px;
  gap: 2px;
  border-radius: 999px;
  background: var(--surface-2);
  border: 1px solid var(--border);
}
button {
  width: 30px;
  height: 26px;
  padding: 0;
  border-radius: 999px;
  border: 0;
  background: transparent;
  color: var(--text-muted);
  box-shadow: none;
  font-size: 0.9rem;
  line-height: 1;
}
button:hover:not(:disabled) {
  filter: none;
  box-shadow: none;
  color: var(--text-h);
}
button.active {
  background: var(--surface);
  color: var(--accent);
  box-shadow: var(--shadow-sm);
}
</style>

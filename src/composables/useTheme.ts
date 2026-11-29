import { ref, watch } from "vue";

export type ThemeMode = "light" | "system" | "dark";

const STORAGE_KEY = "exercise-lab-theme";

const read = (): ThemeMode => {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system"; // storage blocked (private mode etc.)
  }
};

/** Module-level so every caller shares one theme. */
const mode = ref<ThemeMode>(read());

const apply = (m: ThemeMode) => {
  const root = document.documentElement;
  if (m === "system") delete root.dataset.theme;
  else root.dataset.theme = m;
  try {
    if (m === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, m);
  } catch {
    // not persisted — still applied for this visit
  }
};

watch(mode, apply, { immediate: true });

export const useTheme = () => ({ mode });

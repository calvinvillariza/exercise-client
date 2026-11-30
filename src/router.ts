import { createRouter, createWebHistory } from "vue-router";
import PortfolioView from "./views/PortfolioView.vue";
import { exercises } from "./exercises";
import { profile } from "./profile";
import { ensureApiAwake } from "./composables/useApiWake";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", name: "home", component: PortfolioView },
    {
      path: "/lab",
      name: "lab",
      component: () => import("./views/LabView.vue"),
      meta: { title: "Exercise Lab" },
    },
    ...exercises.map((e) => ({
      path: `/${e.slug}`,
      name: e.slug,
      component: e.view,
      meta: { title: e.title },
    })),
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
  // "Get in touch" is an in-page #contact link; scroll to it smoothly.
  scrollBehavior(to) {
    if (to.hash) return { el: to.hash, behavior: "smooth", top: 72 };
    return { top: 0 };
  },
});

// Pages that talk to exercise-api: hold navigation until the API is awake,
// so they don't load (and fail) while Render's free tier is spinning it up.
// If it never answers, navigate anyway and let the page show its error.
const API_PAGES = new Set<string>(["lab", ...exercises.map((e) => e.slug)]);

router.beforeEach(async (to) => {
  if (API_PAGES.has(String(to.name))) await ensureApiAwake();
  return true;
});

router.afterEach((to) => {
  const title = to.meta.title as string | undefined;
  document.title = title
    ? `${title} · ${profile.name}`
    : `${profile.name} · ${profile.role}`;
});

import { createRouter, createWebHistory } from "vue-router";
import HomeView from "./views/HomeView.vue";
import { exercises } from "./exercises";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", name: "home", component: HomeView },
    ...exercises.map((e) => ({
      path: `/${e.slug}`,
      name: e.slug,
      component: e.view,
      meta: { title: e.title },
    })),
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
});

router.afterEach((to) => {
  const title = to.meta.title as string | undefined;
  document.title = title ? `${title} · Exercise Lab` : "Exercise Lab";
});

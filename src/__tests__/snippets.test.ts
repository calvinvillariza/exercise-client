import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import ExercisePage from "../components/ExercisePage.vue";
import { exercises } from "../exercises";
import { snippets } from "../snippets";

describe("Code that makes it work", () => {
  it.each(exercises.map((e) => e.slug))("%s shows main and supporting code", async (slug) => {
    const topic = snippets[slug]!;
    expect(topic.support.length).toBeGreaterThan(0);

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: `/${slug}`, name: slug, component: ExercisePage }],
    });
    await router.push(`/${slug}`);
    const w = mount(ExercisePage, {
      props: { title: slug, group: "g" },
      global: { plugins: [router] },
    });

    const all = [topic.main, ...topic.support];
    const figures = w.findAll("figure");
    expect(figures).toHaveLength(all.length);
    all.forEach((s, i) => {
      expect(figures[i]!.get(".pill").text()).toBe(i === 0 ? "Main" : "Support");
      expect(figures[i]!.get("a").text()).toBe(`${s.file}:${s.startLine}`);
      expect(figures[i]!.findAll(".hit")).toHaveLength(s.highlight.length);
    });
  });
});

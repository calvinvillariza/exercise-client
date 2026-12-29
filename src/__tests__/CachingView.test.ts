import { describe, it, expect, vi, afterEach } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import CachingView from "../views/CachingView.vue";

const callApi = vi.hoisted(() => vi.fn());
vi.mock("../composables/useApi", () => ({ callApi }));

afterEach(() => vi.clearAllMocks());

describe("CachingView product buttons", () => {
  it("shows all three products and fetches the selected one", async () => {
    callApi.mockImplementation(async (url: string) => ({
      ok: true,
      status: 200,
      durationMs: 1,
      body: url.includes("debug-dump") ? [] : { source: "db", name: "x", price: 1 },
    }));
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/caching", name: "caching", component: CachingView }],
    });
    await router.push("/caching");
    const w = mount(CachingView, { global: { plugins: [router] } });
    await flushPromises();

    const buttons = w.findAll("button.product");
    expect(buttons.map((b) => b.text())).toEqual([
      "#1 Wireless Mouse",
      "#2 Mechanical Keyboard",
      "#3 USB-C Hub",
    ]);
    const fetchButton = w.findAll("button").find((b) => b.text() === "Fetch")!;

    for (const [i, button] of buttons.entries()) {
      await button.trigger("click");
      expect(buttons.map((b) => b.attributes("aria-pressed"))).toEqual(
        buttons.map((_, j) => String(i === j)),
      );
      await fetchButton.trigger("click");
      await flushPromises();
      expect(callApi).toHaveBeenCalledWith(`/api/exercise/products/${i + 1}`);
    }
    w.unmount();
  });
});

describe("CachingView price buttons", () => {
  /** Clicks one price button and returns the bodies of the PUTs it sent. */
  const clickPrice = async (label: string, price: number, getOk = true) => {
    callApi.mockImplementation(async (url: string, init?: RequestInit) => {
      const base = { ok: true, status: 200, durationMs: 1 };
      if (url.includes("debug-dump")) return { ...base, body: [] };
      if (init?.method === "PUT")
        return { ...base, body: { name: "x", ...JSON.parse(String(init.body)) } };
      return { ...base, ok: getOk, body: { source: "db", name: "x", price } };
    });
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/caching", name: "caching", component: CachingView }],
    });
    await router.push("/caching");
    const w = mount(CachingView, { global: { plugins: [router] } });
    await flushPromises();
    await w.findAll("button").find((b) => b.text() === label)!.trigger("click");
    await flushPromises();
    w.unmount();
    return callApi.mock.calls
      .filter(([, init]) => init?.method === "PUT")
      .map(([, init]) => JSON.parse(init.body));
  };

  it.each([
    ["Increase price by $5", 25, 30],
    ["Decrease price by $3", 34.5, 31.5],
    ["Decrease price by $3", 2, 0],
  ])("%s: from %d to %d in one click", async (label, from, to) => {
    expect(await clickPrice(label, from)).toEqual([{ price: to }]);
  });

  it("saves nothing if the current price can't be read", async () => {
    expect(await clickPrice("Increase price by $5", 25, false)).toEqual([]);
  });
});

describe("CachingView new-response highlight", () => {
  it("marks the latest responses and clears older ones when a fetch starts", async () => {
    const body = { source: "db", name: "x", price: 1 };
    let release: (() => void)[] = [];
    callApi.mockImplementation((url: string) =>
      url.includes("debug-dump")
        ? Promise.resolve({ ok: true, status: 200, durationMs: 1, body: [] })
        : new Promise((resolve) =>
            release.push(() => resolve({ ok: true, status: 200, durationMs: 1, body })),
          ),
    );
    const respond = async () => {
      release.forEach((r) => r());
      release = [];
      await flushPromises();
    };
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/caching", name: "caching", component: CachingView }],
    });
    await router.push("/caching");
    const w = mount(CachingView, { global: { plugins: [router] } });
    await flushPromises();
    const click = (label: string) =>
      w.findAll("button").find((b) => b.text() === label)!.trigger("click");
    const fresh = () => w.findAll(".log li").map((li) => li.classes("fresh"));

    await click("Fetch");
    await respond();
    expect(fresh()).toEqual([true]);

    // Started but not answered yet: the old highlight is already gone.
    await click("Fetch 5 at once");
    expect(fresh()).toEqual([false]);

    await respond();
    expect(fresh()).toEqual([true, true, true, true, true, false]);
    w.unmount();
  });
});

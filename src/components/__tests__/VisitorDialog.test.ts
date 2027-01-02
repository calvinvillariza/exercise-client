import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";

const PENDING = "portfolio-visitor-pending";
const visitor = { name: "Test Visitor", company: "Example Ltd", email: "" };

/** Stands in for the browser's scroll detection. */
let reachBottom: () => void;
let healthy: boolean;
let post: ReturnType<typeof vi.fn>;

const reply = (status: number) => () =>
  Promise.resolve(new Response("{}", { status }));
const sentBodies = () =>
  post.mock.calls.map(([init]) => JSON.parse(init.body as string));
const pending = () => JSON.parse(localStorage.getItem(PENDING) ?? "null");

/** Fresh modules each time: like opening the page again. */
const visit = async () => {
  vi.resetModules();
  const { default: VisitorDialog } = await import("../VisitorDialog.vue");
  const wrapper = mount(VisitorDialog, { attachTo: document.body });
  await flushPromises();
  return {
    wrapper,
    isOpen: () => wrapper.find("dialog").attributes("open") !== undefined,
  };
};

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  healthy = true;
  post = vi.fn(reply(200));
  reachBottom = () => {};
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: object[]) => void) {
        reachBottom = () => callback([{ isIntersecting: true }]);
      }
      observe() {}
      disconnect() {
        reachBottom = () => {};
      }
    },
  );
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
    if (!url.endsWith("/healthz")) return post(init);
    return healthy
      ? Promise.resolve(Response.json({ status: "ok" }))
      : Promise.reject(new TypeError("Failed to fetch"));
  });
  // jsdom has <dialog> but may lack its methods.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("VisitorDialog", () => {
  it("opens only when the reader reaches the end, once per browser", async () => {
    const first = await visit();
    expect(first.isOpen()).toBe(false);
    reachBottom();
    expect(first.isOpen()).toBe(true);

    const second = await visit();
    reachBottom();
    expect(second.isOpen()).toBe(false);
  });

  it("explains the purpose, storage and how to ask for deletion", async () => {
    const { wrapper } = await visit();
    const text = wrapper.find(".privacy").text();
    expect(text).toContain("purely for my own professional purposes");
    expect(text).toContain("Salesforce");
    expect(text).toContain("90 days");
    expect(wrapper.find(".privacy a").attributes("href")).toMatch(/^mailto:/);
  });

  it("sends nothing when skipped", async () => {
    const { wrapper, isOpen } = await visit();
    reachBottom();
    await wrapper.find("button.ghost").trigger("click");
    await flushPromises();
    expect(isOpen()).toBe(false);
    expect(post).not.toHaveBeenCalled();
    expect(pending()).toBeNull();
  });

  it("closes at once, and sends when the API has woken up", async () => {
    healthy = false;
    const { wrapper, isOpen } = await visit();
    reachBottom();
    await wrapper.find("#visitor-name").setValue("  Test Visitor ");
    await wrapper.find("#visitor-company").setValue("Example Ltd");
    await wrapper.find("form").trigger("submit");
    expect(isOpen()).toBe(false);
    expect(post).not.toHaveBeenCalled();

    const { wakeState } = await import("../../composables/useApiWake");
    expect(wakeState.value).not.toBe("waking"); // no banner

    healthy = true;
    await vi.advanceTimersByTimeAsync(1_000);
    expect(sentBodies()).toEqual([
      { ...visitor, requestId: expect.stringMatching(/^[0-9a-f-]{36}$/) },
    ]);
    expect(pending()).toBeNull();
  });

  it("retries on the next visit with the same requestId", async () => {
    post.mockImplementationOnce(reply(502));
    await visit();
    const { submitVisitor } = await import("../../composables/useVisitorOutbox");
    submitVisitor(visitor);
    await flushPromises();
    expect(pending()).toMatchObject({ name: visitor.name, attempts: 1 });

    await visit();
    const [first, second] = sentBodies();
    expect(second).toEqual(first);
    expect(pending()).toBeNull();
  });

  it.each([
    ["refused", 400, 1],
    ["still failing after 5 visits", 502, 5],
  ])("forgets the details when %s", async (_why, status, tries) => {
    post.mockImplementation(reply(status));
    await visit();
    const { submitVisitor } = await import("../../composables/useVisitorOutbox");
    submitVisitor(visitor);
    await flushPromises();
    for (let i = 0; i < 6; i++) await visit();
    expect(post).toHaveBeenCalledTimes(tries);
    expect(pending()).toBeNull();
  });
});

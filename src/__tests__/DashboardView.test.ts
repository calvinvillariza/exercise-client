import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import DashboardView from "../views/DashboardView.vue";
import { countByWeek, topCompanies, type Visitor } from "../utils/visitorStats";

const push = vi.hoisted(() => vi.fn());
vi.mock("vue-router", () => ({ useRouter: () => ({ push }) }));

const visitor = (company: string, createdAt: string, email: string | null = null): Visitor => ({
  id: `${company}-${createdAt}`,
  name: "Test Visitor",
  company,
  email,
  createdAt,
});

let fetch: ReturnType<typeof vi.fn>;
const reply = (status: number, body: object) => () =>
  Promise.resolve(Response.json(body, { status }));

const open = async () => {
  const wrapper = mount(DashboardView, { attachTo: document.body });
  await flushPromises();
  return {
    wrapper,
    isLocked: () => wrapper.find("dialog").attributes("open") !== undefined,
    enter: async (code: string) => {
      await wrapper.find("input").setValue(code);
      await wrapper.find("form").trigger("submit");
      await flushPromises();
    },
  };
};

beforeEach(() => {
  push.mockClear();
  fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe("DashboardView", () => {
  it("asks for the code and loads nothing before it", async () => {
    const { wrapper, isLocked } = await open();
    expect(isLocked()).toBe(true);
    expect(wrapper.find("table").exists()).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex");
    wrapper.unmount();
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
  });

  it("stays locked and says why when the code is wrong", async () => {
    fetch.mockImplementation(reply(401, { message: "Wrong access code." }));
    const { wrapper, isLocked, enter } = await open();
    await enter("nope");
    expect(isLocked()).toBe(true);
    expect(wrapper.find("[role=alert]").text()).toBe("Wrong access code.");
    expect(wrapper.find("table").exists()).toBe(false);
  });

  it("shows visitors for the right code, and never stores the code", async () => {
    const now = new Date().toISOString();
    fetch.mockImplementation(
      reply(200, { visitors: [visitor("Acme", now, "a@example.com"), visitor("<b>Evil</b>", now)] }),
    );
    const { wrapper, isLocked, enter } = await open();
    await enter("right-code");

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).not.toContain("right-code");
    expect(init.headers["X-Access-Code"]).toBe("right-code");
    expect(isLocked()).toBe(false);
    expect(wrapper.findAll("tbody tr")).toHaveLength(2);
    expect(wrapper.find('a[href="mailto:a@example.com"]').exists()).toBe(true);
    expect(wrapper.find("tbody b").exists()).toBe(false); // shown as text
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("right-code");

    wrapper.unmount();
    const again = await open();
    expect(again.isLocked()).toBe(true);
    expect(again.wrapper.find("table").exists()).toBe(false);
  });

  it("goes back home instead of showing an empty page", async () => {
    const { wrapper } = await open();
    await wrapper.find("button.ghost").trigger("click");
    expect(push).toHaveBeenCalledWith("/");
  });
});

describe("visitor stats", () => {
  // No zone in these dates: they're local time, like the chart.
  const now = new Date("2027-01-06T12:00:00"); // a Wednesday

  it("counts weeks from Monday and keeps empty ones", () => {
    const weeks = countByWeek(
      [
        visitor("A", "2027-01-04T00:00:00"), // Monday, this week
        visitor("A", "2027-01-03T23:59:59"), // Sunday, last week
        visitor("A", "2020-01-01T00:00:00"), // too old
      ],
      3,
      now,
    );
    expect(weeks.map((w) => w.count)).toEqual([0, 1, 1]);
  });

  it("groups companies whatever the case, most first", () => {
    const at = now.toISOString();
    const list = ["Beta", "ACME", "Acme ", "acme"].map((c) => visitor(c, at));
    expect(topCompanies(list)).toEqual([
      { label: "ACME", count: 3 },
      { label: "Beta", count: 1 },
    ]);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import SalesforceView from "../views/SalesforceView.vue";
import { uuid } from "../utils/uuid";

const api = vi.hoisted(() => ({ callApi: vi.fn(), postJson: vi.fn() }));
vi.mock("../composables/useApi", () => api);

/** Stands in for the browser's WebSocket; tests play the server. */
class FakeSocket extends EventTarget {
  static all: FakeSocket[] = [];
  sent: string[] = [];
  closed = false;
  constructor() {
    super();
    FakeSocket.all.push(this);
  }
  send(text: string) {
    this.sent.push(text);
  }
  close() {
    this.closed = true;
  }
  receive(msg: object) {
    this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(msg) }));
  }
}

const reply = (status: number, body: unknown) => ({
  status,
  ok: status < 400,
  body,
  durationMs: 1,
});
const limits = (visitor: number, daily: number) => ({
  visitor: { max: 5, remaining: visitor, resetsAt: null },
  daily: { max: 20, remaining: daily, resetsAt: "2026-12-31T00:00:00.000Z" },
});
const lead = { id: "1", name: "Ana Reyes", company: "Acme Corp", status: "Open", rating: "Hot" };

let resetReply = reply(200, { deleted: 2, message: "Demo reset." });

beforeEach(() => {
  FakeSocket.all = [];
  vi.stubGlobal("WebSocket", FakeSocket);
  resetReply = reply(200, { deleted: 2, message: "Demo reset." });
  api.callApi.mockImplementation(async (url: string) => {
    if (url.endsWith("/reset")) return resetReply;
    if (url.endsWith("/limits"))
      return reply(200, { notice: "Use made-up details", limits: limits(5, 20) });
    return reply(200, { leads: [lead], source: "salesforce" });
  });
});
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const open = async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/salesforce", name: "salesforce", component: SalesforceView }],
  });
  await router.push("/salesforce");
  const w = mount(SalesforceView, { global: { plugins: [router] } });
  await flushPromises();
  return w;
};
type Page = Awaited<ReturnType<typeof open>>;

const submit = async (w: Page) => {
  await w.get("[name=lastName]").setValue("Visitor");
  await w.get("[name=company]").setValue("Example Ltd");
  await w.get(".lead-form").trigger("submit");
  await flushPromises();
};
const sentIds = () => api.postJson.mock.calls.map(([, body]) => body.requestId);

describe("SalesforceView", () => {
  it("shows the notice, limits and leads before anything is sent", async () => {
    const w = await open();

    expect(w.get(".notice").text()).toBe("Use made-up details");
    expect(w.get(".limits").text()).toContain("5 of 5 left this hour");
    expect(w.get(".limits").text()).toContain("20 of 20 left today");
    expect(w.get(".demo tbody").text()).toContain("Ana Reyes");
    expect(w.get(".demo tbody .pill").text()).toBe("Hot");
  });

  it("explains Salesforce for developers", async () => {
    const text = (await open()).get(".for-devs").text();
    for (const term of ["SOQL", "Apex", "REST API", "limits"]) expect(text).toContain(term);
  });

  it("resends a saved request with the same ID, and a new one with a new ID", async () => {
    api.postJson.mockResolvedValue(reply(201, { created: true, message: "Received." }));
    const w = await open();

    await submit(w);
    expect(w.get(".outcome").text()).toContain("created: true");
    expect((w.get("[name=lastName]").element as HTMLInputElement).value).toBe("");

    await w.get(".resend").trigger("click");
    await flushPromises();
    await submit(w);

    const [first, resent, next] = sentIds();
    expect(resent).toBe(first);
    expect(next).not.toBe(first);
  });

  it("keeps the ID and the typed values when a save isn't confirmed", async () => {
    api.postJson.mockRejectedValueOnce(new Error("Could not reach the API"));
    api.postJson.mockResolvedValueOnce(reply(201, { created: true }));
    const w = await open();

    await submit(w);
    expect(w.get(".outcome").text()).toContain("Could not reach the API");
    expect((w.get("[name=company]").element as HTMLInputElement).value).toBe("Example Ltd");

    await w.get(".lead-form").trigger("submit");
    await flushPromises();
    const [first, second] = sentIds();
    expect(second).toBe(first);
  });

  it("shows why a visitor is blocked, keeping the limit it wasn't told about", async () => {
    api.postJson.mockResolvedValue(
      reply(429, {
        error: "visitor_limit",
        message: "Try again in 42 minute(s).",
        limits: { visitor: limits(0, 0).visitor },
      }),
    );
    const w = await open();
    await submit(w);

    expect(w.get(".outcome").text()).toBe("Try again in 42 minute(s).");
    expect(w.get(".limits").text()).toContain("0 of 5 left this hour");
    expect(w.get(".limits").text()).toContain("20 of 20 left today");
  });

  it("still lists leads when the limits can't be loaded", async () => {
    api.callApi.mockImplementation(async (url: string) =>
      url.endsWith("/limits")
        ? reply(502, { error: "api" })
        : reply(200, { leads: [lead], source: "cache" }),
    );
    const w = await open();

    expect(w.get(".load-error").text()).toContain("HTTP 502");
    expect(w.get(".demo tbody").text()).toContain("Ana Reyes");
  });

  it("resets with one click, then reloads the leads and limits", async () => {
    const w = await open();
    api.callApi.mockClear();
    await w.get(".reset").trigger("click");
    await flushPromises();

    const urls = api.callApi.mock.calls.map(([url]) => url);
    expect(api.callApi).toHaveBeenCalledWith("/api/exercise/salesforce/reset", { method: "POST" });
    expect(w.get(".reset-outcome").text()).toContain("Deleted 2 demo lead(s)");
    expect(urls).toContain("/api/exercise/salesforce/leads");
    expect(urls).toContain("/api/exercise/salesforce/leads/limits");
  });

  it("explains a refused reset", async () => {
    resetReply = reply(429, { error: "reset_limit", message: "Try again in 9 minute(s)." });
    const w = await open();
    await w.get(".reset").trigger("click");
    await flushPromises();

    expect(w.get(".reset-outcome").text()).toBe("Try again in 9 minute(s).");
  });
});

describe("SalesforceView live updates", () => {
  const leadLoads = () =>
    api.callApi.mock.calls.filter(([url]) => url.endsWith("/leads")).length;

  it("subscribes, shows the state, and reloads when leads change", async () => {
    const w = await open();
    const socket = FakeSocket.all[0]!;
    expect(w.get(".live-state").text()).toBe("live updates off");

    socket.dispatchEvent(new Event("open"));
    expect(socket.sent).toEqual([JSON.stringify({ type: "watch-leads" })]);
    socket.receive({ type: "leads-live", live: true });
    socket.receive({ price: 1, clientId: 1 }); // other traffic is ignored
    await flushPromises();
    expect(w.get(".live-state").text()).toBe("● live");
    expect(leadLoads()).toBe(1);

    socket.receive({ type: "leads-changed", changes: ["updated"] });
    await flushPromises();
    expect(leadLoads()).toBe(2);
    expect(w.get(".last-change").text()).toContain("Lead updated in Salesforce");
  });

  it("reconnects after a drop and reloads to catch up", async () => {
    const w = await open();
    vi.useFakeTimers();
    FakeSocket.all[0]!.receive({ type: "leads-live", live: true });
    FakeSocket.all[0]!.dispatchEvent(new Event("close"));
    await flushPromises();
    expect(w.get(".live-state").text()).toBe("live updates off");

    vi.advanceTimersByTime(2_000);
    expect(FakeSocket.all).toHaveLength(2);
    FakeSocket.all[1]!.receive({ type: "leads-live", live: true });
    await flushPromises();
    expect(leadLoads()).toBe(2);
  });

  it("ignores a slow old answer that arrives after a newer one", async () => {
    const w = await open();
    const answers: ((name: string) => void)[] = [];
    api.callApi.mockImplementation((url: string) =>
      url.endsWith("/limits")
        ? Promise.resolve(reply(200, { notice: "n", limits: limits(5, 20) }))
        : new Promise((resolve) =>
            answers.push((name) =>
              resolve(reply(200, { leads: [{ ...lead, name }], source: "salesforce" })),
            ),
          ),
    );
    const socket = FakeSocket.all[0]!;
    socket.receive({ type: "leads-changed", changes: ["created"] });
    socket.receive({ type: "leads-changed", changes: ["updated"] });
    answers[1]!("New Name");
    await flushPromises();
    answers[0]!("Old Name");
    await flushPromises();

    expect(w.get(".demo tbody").text()).toContain("New Name");
  });

  it("closes the socket and stops reconnecting when you leave the page", async () => {
    const w = await open();
    vi.useFakeTimers();
    w.unmount();
    FakeSocket.all[0]!.dispatchEvent(new Event("close"));
    vi.advanceTimersByTime(60_000);

    expect(FakeSocket.all[0]!.closed).toBe(true);
    expect(FakeSocket.all).toHaveLength(1);
  });
});

describe("uuid", () => {
  it("makes a valid v4 UUID without crypto.randomUUID (plain http)", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: (b: Uint8Array) => b.fill(255),
    });
    expect(uuid()).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
    vi.unstubAllGlobals();
  });
});

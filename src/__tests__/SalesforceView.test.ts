import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import SalesforceView from "../views/SalesforceView.vue";
import { uuid } from "../utils/uuid";

const api = vi.hoisted(() => ({ callApi: vi.fn(), postJson: vi.fn() }));
vi.mock("../composables/useApi", () => api);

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
const lead = { id: "1", name: "Ana Reyes", company: "Acme Corp", status: "Open" };

let resetReply = reply(200, { deleted: 2, message: "Demo reset." });

beforeEach(() => {
  resetReply = reply(200, { deleted: 2, message: "Demo reset." });
  api.callApi.mockImplementation(async (url: string) => {
    if (url.endsWith("/reset")) return resetReply;
    if (url.endsWith("/limits"))
      return reply(200, { notice: "Use made-up details", limits: limits(5, 20) });
    return reply(200, { leads: [lead], source: "salesforce" });
  });
});
afterEach(() => vi.resetAllMocks());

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

describe("uuid", () => {
  it("makes a valid v4 UUID without crypto.randomUUID (plain http)", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: (b: Uint8Array) => b.fill(255),
    });
    expect(uuid()).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
    vi.unstubAllGlobals();
  });
});

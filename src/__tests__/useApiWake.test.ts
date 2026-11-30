import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/** Module state is shared, so load a fresh copy per test. */
const load = async () => {
  vi.resetModules();
  return import("../composables/useApiWake");
};

const ok = () =>
  Promise.resolve(new Response(JSON.stringify({ status: "ok" }), { status: 200 }));
const down = () => Promise.reject(new TypeError("Failed to fetch"));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ensureApiAwake", () => {
  it("resolves at once when the API is already up", async () => {
    const fetch = vi.fn(ok);
    vi.stubGlobal("fetch", fetch);
    const m = await load();
    await expect(m.ensureApiAwake()).resolves.toBe(true);
    expect(m.wakeState.value).toBe("awake");
    // Cached: no second request.
    await m.ensureApiAwake();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("shows 'waking' while retrying, then 'awake'", async () => {
    const fetch = vi.fn().mockImplementationOnce(down).mockImplementationOnce(down).mockImplementation(ok);
    vi.stubGlobal("fetch", fetch);
    const m = await load();
    const p = m.ensureApiAwake();
    await vi.advanceTimersByTimeAsync(0);
    expect(m.wakeState.value).toBe("waking");
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(p).resolves.toBe(true);
    expect(m.wakeState.value).toBe("awake");
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("treats a non-API 200 (e.g. a wake-up page) as not awake", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("<html>waking</html>", { status: 200 }))));
    const m = await load();
    const p = m.ensureApiAwake();
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(p).resolves.toBe(false);
    expect(m.wakeState.value).toBe("failed");
  });

  it("gives up after the max wait (dev: ~4s) and can retry later", async () => {
    const fetch = vi.fn(down);
    vi.stubGlobal("fetch", fetch);
    const m = await load();
    const p = m.ensureApiAwake();
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(p).resolves.toBe(false);
    expect(m.wakeState.value).toBe("failed");

    fetch.mockImplementation(ok);
    await expect(m.ensureApiAwake()).resolves.toBe(true);
  });

  it("shares one wake-up between concurrent callers", async () => {
    const fetch = vi.fn().mockImplementationOnce(down).mockImplementation(ok);
    vi.stubGlobal("fetch", fetch);
    const m = await load();
    const a = m.ensureApiAwake();
    const b = m.ensureApiAwake();
    await vi.advanceTimersByTimeAsync(2_000);
    await expect(Promise.all([a, b])).resolves.toEqual([true, true]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

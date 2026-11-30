import { describe, it, expect, vi, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";

/** config.ts reads env at import time, so re-import per case. */
const mountWithEnv = async (env: { DEV: boolean; VITE_SSO_ENABLED?: string }) => {
  vi.resetModules();
  vi.stubEnv("DEV", env.DEV);
  vi.stubEnv("PROD", !env.DEV);
  vi.stubEnv("VITE_SSO_ENABLED", env.VITE_SSO_ENABLED ?? "");
  const { default: SsoView } = await import("../views/SsoView.vue");
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/sso-oidc", name: "sso-oidc", component: SsoView }],
  });
  await router.push("/sso-oidc");
  return mount(SsoView, { global: { plugins: [router] } });
};

afterEach(() => vi.unstubAllEnvs());

describe("SsoView login buttons", () => {
  it("are enabled in development, with no disabled note", async () => {
    const w = await mountWithEnv({ DEV: true });
    expect(w.get('[data-test="login"]').attributes("disabled")).toBeUndefined();
    expect(w.get('[data-test="profile"]').element.tagName).toBe("A");
    expect(w.get('[data-test="logout"]').element.tagName).toBe("A");
    expect(w.find('[data-test="sso-disabled-note"]').exists()).toBe(false);
  });

  it("are all disabled outside development, with a note explaining why", async () => {
    const w = await mountWithEnv({ DEV: false });
    for (const id of ["login", "profile", "logout"]) {
      const el = w.get(`[data-test="${id}"]`);
      expect(el.element.tagName).toBe("BUTTON");
      expect(el.attributes("disabled")).toBeDefined();
      expect(el.attributes("href")).toBeUndefined();
    }
    const note = w.get('[data-test="sso-disabled-note"]').text();
    expect(note).toContain("Why are these buttons disabled?");
    expect(note).toContain("identity provider");
  });

  it("can be opted in outside development once the IdP is hosted", async () => {
    const w = await mountWithEnv({ DEV: false, VITE_SSO_ENABLED: "true" });
    expect(w.get('[data-test="login"]').attributes("disabled")).toBeUndefined();
    expect(w.get('[data-test="profile"]').element.tagName).toBe("A");
  });

  it("can be turned off in development", async () => {
    const w = await mountWithEnv({ DEV: true, VITE_SSO_ENABLED: "false" });
    expect(w.get('[data-test="login"]').attributes("disabled")).toBeDefined();
    expect(w.find('[data-test="sso-disabled-note"]').exists()).toBe(true);
  });
});

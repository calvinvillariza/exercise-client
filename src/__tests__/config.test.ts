import { describe, it, expect, vi, afterEach } from "vitest";
import { warnMissingEnv } from "../config";

afterEach(() => vi.restoreAllMocks());

describe("warnMissingEnv", () => {
  it("logs nothing when every variable is set", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    warnMissingEnv([], false);
    expect(warn).not.toHaveBeenCalled();
  });

  it("lists each missing variable with its fallback", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    warnMissingEnv(
      [
        { name: "VITE_API_URL", fallback: "http://localhost:8686" },
        { name: "VITE_SSO_ENABLED", fallback: "true" },
      ],
      false,
    );
    const msg = warn.mock.calls[0][0] as string;
    expect(msg).toContain("2 environment variable(s) not set");
    expect(msg).toContain("VITE_API_URL → http://localhost:8686");
    expect(msg).toContain("VITE_SSO_ENABLED → true");
    expect(msg).toContain("Fine for local development");
  });

  it("points at .env.production in a production build", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    warnMissingEnv([{ name: "VITE_WS_URL", fallback: "ws://x:8686" }], true);
    expect(warn.mock.calls[0][0]).toContain(".env.production");
  });
});

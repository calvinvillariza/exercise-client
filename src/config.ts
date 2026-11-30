/**
 * Runtime configuration from VITE_* env variables (see .env.production and
 * .env.example). Anything unset falls back to a local default and is reported
 * once at startup by warnMissingEnv() (called from main.ts).
 */

/** Read by name so Vite can inline each value at build time. */
const RAW = {
  VITE_API_URL: import.meta.env.VITE_API_URL,
  VITE_WS_URL: import.meta.env.VITE_WS_URL,
  VITE_SSO_ENABLED: import.meta.env.VITE_SSO_ENABLED,
} satisfies Record<string, string | undefined>;

type EnvName = keyof typeof RAW;

export interface MissingEnv {
  name: EnvName;
  fallback: string;
}

const missingEnv: MissingEnv[] = [];

/** Returns the variable, or records it as missing and returns `fallback`. */
const readEnv = (name: EnvName, fallback: string): string => {
  const value = RAW[name];
  if (value !== undefined && value.trim() !== "") return value;
  missingEnv.push({ name, fallback });
  return fallback;
};

/**
 * Where exercise-api lives. Unset falls back to the page's own hostname on
 * :8686, so a second device on the LAN reaches the same server.
 */
export const API_URL: string = readEnv(
  "VITE_API_URL",
  `http://${window.location.hostname}:8686`,
);

export const WS_URL: string = readEnv(
  "VITE_WS_URL",
  `ws://${window.location.hostname}:8686`,
);

/**
 * Whether the SSO demo can run. It needs the mock IdP and resource API
 * running too, which only exist locally unless they've been deployed.
 *  - development (`npm run dev`): on unless VITE_SSO_ENABLED=false
 *  - any other build: off unless VITE_SSO_ENABLED=true (opt in once the
 *    IdP is hosted — see exercise-api's README, "Configuration (env)")
 */
const ssoFlag = readEnv(
  "VITE_SSO_ENABLED",
  import.meta.env.DEV ? "true" : "false",
);
export const SSO_ENABLED: boolean = import.meta.env.DEV
  ? ssoFlag !== "false"
  : ssoFlag === "true";

export const getMissingEnv = (): readonly MissingEnv[] => missingEnv;

/** Logs unset variables once, as a collapsed group in the browser console.
 * Names and defaults only — never values. */
export const warnMissingEnv = (
  missing: readonly MissingEnv[] = missingEnv,
  isProd: boolean = import.meta.env.PROD,
): void => {
  if (missing.length === 0) return;

  console.warn(
    `[env] ${missing.length} environment variable(s) not set; using defaults:\n` +
      missing.map((m) => `  - ${m.name} → ${m.fallback}`).join("\n") +
      (isProd
        ? "\n[env] This is a production build: check .env.production."
        : "\n[env] Fine for local development. See .env.example."),
  );
};

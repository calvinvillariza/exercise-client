import { API_URL } from "../config";
import { uuid } from "../utils/uuid";
import { markApiAlive, waitForApiQuietly } from "./useApiWake";

/**
 * Sends a portfolio visitor's details in the background. The API may be asleep,
 * so the entry is kept in this browser until the API confirms or refuses it,
 * and is tried again on the next visit. The requestId never changes, so the API
 * can tell a retry from a new entry.
 */
export interface VisitorDetails {
  name: string;
  company: string;
  email: string;
}

interface Pending extends VisitorDetails {
  requestId: string;
  attempts: number;
}

const SEEN_KEY = "portfolio-visitor-seen";
const PENDING_KEY = "portfolio-visitor-pending";
/** Then give up, so nobody's details stay in the browser for good. */
const MAX_ATTEMPTS = 5;
const TIMEOUT_MS = 30_000;

/** Used when storage is blocked (private mode etc.): works for this visit only. */
const memory = new Map<string, string>();

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
};

const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    memory.set(key, value);
  }
};

const remove = (key: string) => {
  memory.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // blocked: it was only in memory
  }
};

/** Whether this browser was already asked. */
export const wasAsked = () => read(SEEN_KEY) !== null;
export const markAsked = () => write(SEEN_KEY, "1");

const readPending = (): Pending | null => {
  try {
    return JSON.parse(read(PENDING_KEY) ?? "null") as Pending | null;
  } catch {
    remove(PENDING_KEY); // not valid JSON, so it can never be sent
    return null;
  }
};

const deliver = async () => {
  const pending = readPending();
  if (!pending || !(await waitForApiQuietly())) return;

  const { attempts, ...body } = pending;
  write(PENDING_KEY, JSON.stringify({ ...body, attempts: attempts + 1 }));

  let status = 0; // 0: no answer
  try {
    const res = await fetch(`${API_URL}/api/exercise/salesforce/visitors`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = res.status;
    markApiAlive();
  } catch {
    // may or may not have been saved; the same requestId makes a retry safe
  }

  // 429 and 5xx can work later. Any other answer is final: saved or refused.
  const retryable = status === 0 || status === 429 || status >= 500;
  if (!retryable || attempts + 1 >= MAX_ATTEMPTS) remove(PENDING_KEY);
};

let sending: Promise<void> | null = null;

/** Sends what's waiting, if anything. Never throws. */
export const sendPendingVisitor = (): Promise<void> =>
  (sending ??= deliver().finally(() => {
    sending = null;
  }));

/** Returns at once; the sending happens in the background. */
export const submitVisitor = (details: VisitorDetails) => {
  write(
    PENDING_KEY,
    JSON.stringify({ requestId: uuid(), ...details, attempts: 0 }),
  );
  void sendPendingVisitor();
};

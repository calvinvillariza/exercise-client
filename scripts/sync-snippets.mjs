// Extracts the code shown in each page's "Code that makes it work" section
// from the exercise-api repo, so the pages show real code, not a retyped copy.
//
// Reads the last COMMITTED version (git show HEAD:…), so line numbers match
// the GitHub links. Commit and push exercise-api first, then run:
//   npm run sync:snippets            (expects ../exercise-api)
//   API_REPO=/path npm run sync:snippets
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const apiRepo = process.env.API_REPO ?? path.join(root, "..", "exercise-api");
const outFile = path.join(root, "src", "snippets.generated.json");
const REPO_URL = "https://github.com/calvinvillariza/exercise-api";

const CONTROLLER = "src/controllers/exercise.controller.ts";
const NOTES = "src/services/note.service.ts";
const SALESFORCE = "src/services/salesforce.service.ts";
const APEX = "salesforce/force-app/main/default";

/**
 * Per exercise slug: the first entry is the main code, the rest support it.
 *  - from: start of the first line to show
 *  - to:   start of the last line (first match at or after `from`)
 *  - key:  text found on the lines to highlight
 *  - extra: lines to add after the `to` line
 * `from` and `to` must include the indentation.
 */
const SNIPPETS = {
  "event-loop": [
    {
      file: CONTROLLER,
      from: '  log("1");',
      to: '  log("4");',
      key: ["setTimeout(", "Promise.resolve()"],
      note: "Two sync lines, one timer and one promise. Where each callback is queued decides the order: 1, 4, 3, 2.",
    },
    {
      file: CONTROLLER,
      from: "  const order: string[] = [];",
      to: "  };",
      key: ["order.push"],
      note: "Records each step as it runs, so the response shows the order the server really saw.",
    },
  ],
  "cpu-blocking": [
    {
      file: CONTROLLER,
      from: "const getCpuHeavy =",
      to: "};",
      key: ["for (let i", "if (isPrimeSync"],
      note: "The loop never awaits, so Node's only JavaScript thread can't serve anyone else until it ends.",
    },
    {
      file: CONTROLLER,
      from: "const isPrimeSync =",
      to: "};",
      key: ["for (let i"],
      note: "Slow on purpose: it tries every divisor up to n instead of stopping at √n.",
    },
    {
      file: "src/app.ts",
      from: 'app.get("/healthz"',
      to: "});",
      key: ["res.status"],
      note: "The heartbeat in the demo. It does almost no work, yet it stalls while the loop above runs.",
    },
  ],
  "file-io": [
    {
      file: CONTROLLER,
      from: "const copyStreamed =",
      to: "};",
      key: ["readStream.pipe"],
      note: "pipe() moves the file in small chunks and pauses reading when the writer falls behind.",
    },
    {
      file: CONTROLLER,
      from: "const copyBuffered =",
      to: "};",
      key: ["readFileSync", "writeFileSync"],
      note: "The version it is compared with: whole file in memory, and the thread is blocked throughout.",
    },
    {
      file: "scripts/generate-big-file.mjs",
      from: "for (let i = 1;",
      to: "}",
      key: ["out.write"],
      note: 'Creates the ~97 MB test file. It handles backpressure by hand: wait for "drain" when the buffer is full.',
    },
  ],
  caching: [
    {
      file: CONTROLLER,
      from: "const getProduct =",
      to: "};",
      key: ["cache.get(", "Inflight.coalesce", "cache.set("],
      note: "Cache-aside: check the cache, go to the DB only on a miss, then store the answer for 30 seconds.",
    },
    {
      file: "src/in-flight.ts",
      from: "const coalesce =",
      to: "};",
      key: ["return inFlight.get", "inFlight.set"],
      note: "Coalescing: requests that miss at the same moment share one DB call.",
    },
    {
      file: "src/cache.ts",
      from: "const get =",
      to: "const invalidate",
      extra: 2,
      key: ["entry.expiresAt)", "expiresAt: Date.now()"],
      note: "The cache itself: a Map whose entries expire. Expired entries are removed when read.",
    },
    {
      file: CONTROLLER,
      from: "const updateProduct =",
      to: "};",
      key: ["cache.invalidate"],
      note: "A write deletes the cached copy, so the next read is fresh.",
    },
  ],
  "result-type": [
    {
      file: CONTROLLER,
      from: "const genericConstrain =",
      to: "};",
      key: ["const result:", "ok: false", "ok: true", "mapResult"],
      note: "Every outcome becomes a Result value. Nothing is thrown.",
    },
    {
      file: "src/types/result.ts",
      from: "type Result",
      to: "type Result",
      key: [],
      note: "The type behind it: a value or an error, never both.",
    },
    {
      file: "src/helpers/result.helper.ts",
      from: "export const mapResult",
      to: "};",
      key: ["if (!result.ok)"],
      note: "Transforms a success and passes an error through unchanged.",
    },
  ],
  "discriminated-union": [
    {
      file: CONTROLLER,
      from: "  switch (order.status) {",
      to: "  }",
      key: ["case ", "order.trackingNumber.to"],
      note: "Checking status narrows the type, so trackingNumber is only usable in the shipped branch.",
    },
    {
      file: "src/types/order.ts",
      from: "type Order",
      to: '  | { status: "shipped"',
      key: ["shipped"],
      note: "The union that makes the narrowing possible.",
    },
    {
      file: "src/interfaces/IOrder.ts",
      from: "export interface IOrder",
      to: "}",
      key: ["trackingNumber?"],
      note: "The weaker alternative: trackingNumber may be missing in every state.",
    },
  ],
  "websocket-stream": [
    {
      file: "src/websocket.ts",
      from: "    const handler =",
      to: '    eventEmitter.on("update"',
      key: ["ws.readyState", "eventEmitter.on("],
      note: "Each client gets its own listener, which forwards every price update to its socket.",
    },
    {
      file: "src/websocket.ts",
      from: "  const broadcastInterval =",
      to: "  }, 500);",
      key: ["eventEmitter.emit"],
      note: "The source of the stream: one timer emits a new price every 500 ms.",
    },
    {
      file: "src/websocket.ts",
      from: '    ws.on("close"',
      to: "    });",
      key: ['eventEmitter.off("update"'],
      note: "Cleanup. Without this off(), every closed tab would leave a listener behind and leak memory.",
    },
    {
      file: "src/server.ts",
      from: "const wss =",
      to: ");",
      key: ["new WebSocket.Server"],
      note: "Attaches the WebSocket server to the same port as the HTTP API.",
    },
  ],
  "collab-notes": [
    {
      file: NOTES,
      from: "  const current = notes.get(noteId);",
      to: "  }",
      key: ["currentVersion !== baseVersion", 'type: "conflict"'],
      note: "Optimistic concurrency: a save based on an old version is refused, and the newer text is sent back.",
    },
    {
      file: NOTES,
      from: "  if (idempotencyCache.has(",
      to: "  }",
      key: ["idempotencyCache.get"],
      note: "Runs before the version check. A retried save gets its original answer instead of saving twice.",
    },
    {
      file: NOTES,
      from: "  const newVersion =",
      to: "  notes.set(",
      key: ["currentVersion + 1"],
      note: "An accepted save raises the version, which is what makes older edits detectable.",
    },
    {
      file: NOTES,
      from: "  for (const client of clients) {",
      to: "  }",
      key: ["client !== ws"],
      note: "Tells everyone except the author about the change.",
    },
    {
      file: "src/websocket.ts",
      from: '      if (msg.type === "save")',
      to: '      } else if (msg.type === "get")',
      extra: 10,
      key: ["handleSave"],
      note: "Routes each incoming WebSocket message to the matching handler.",
    },
  ],
  "sso-oidc": [
    {
      file: CONTROLLER,
      from: "const login =",
      to: "};",
      key: ["const codeChallenge", "pendingLogins.set", '"code_challenge"'],
      note: "Starts the login: keep the secret verifier on the server and send only its hash (PKCE).",
    },
    {
      file: CONTROLLER,
      from: "  const tokenRes = await fetch(",
      to: "  });",
      key: ["code_verifier"],
      note: "In the callback, trades the one-time code for tokens and proves we started this login.",
    },
    {
      file: "external/idp-server.js",
      from: "  const computedChallenge",
      to: "  }",
      key: ["computedChallenge !=="],
      note: "The identity provider's side: hash the verifier and compare it with the challenge from step one.",
    },
    {
      file: CONTROLLER,
      from: "  const { payload: idTokenClaims }",
      to: "  }",
      key: ["LoginService.JWKS", "nonce !=="],
      note: "Checks the ID token's signature, issuer, audience and nonce before trusting it.",
    },
    {
      file: CONTROLLER,
      from: '  res.cookie("session_id"',
      to: "  });",
      key: ["httpOnly", "secure:"],
      note: "The browser gets only a session id, in a cookie that page scripts can't read.",
    },
    {
      file: "src/services/login.service.ts",
      from: "const REDIRECT_URI",
      to: "const JWKS",
      extra: 2,
      key: ["const REDIRECT_URI", "const SECURE_COOKIES", "const JWKS"],
      note: "The settings behind the flow: where to return, cookie security, and the provider's public keys.",
    },
  ],
  salesforce: [
    {
      file: SALESFORCE,
      from: "  const upsertLead =",
      to: "    );",
      key: ["External_Id__c/", 'method: "PATCH"'],
      note: "Upsert by request ID: creates the lead, or updates it if that ID was already saved. A retry can't duplicate it.",
    },
    {
      file: "src/routes/salesforce.routes.ts",
      from: "salesforceRouter.post(",
      to: ");",
      key: ["validateNewLead", "createLeadLimiter"],
      note: "The order matters: input is checked before the limiter, so a typo doesn't use up a request.",
    },
    {
      file: SALESFORCE,
      from: "  const countDemoRequests =",
      to: "  };",
      key: ["SELECT COUNT()"],
      note: "The daily count is read from Salesforce, so restarting the API doesn't reset it.",
    },
    {
      file: SALESFORCE,
      from: "  const request =",
      to: "  };",
      key: ["dropSession(used)", "attempt === 2"],
      note: "Every Salesforce call goes through here. A 401 means the token expired: get a new one and retry once.",
    },
    {
      file: SALESFORCE,
      from: "  const deleteDemoRequests =",
      to: "  };",
      key: [
        "External_Id__c != null",
        'method: "DELETE"',
        "succeeded < ids.length",
      ],
      note: "The reset button. Deletes only leads that have a request ID, in batches, and stops if one can't be deleted.",
    },
    {
      file: "src/services/leadStream.service.ts",
      from: '        stream.on("data"',
      to: "        });",
      key: ["config.onChange", "num_requested"],
      note: "Live updates: Salesforce sends Lead changes over one long-lived gRPC stream. We ask for more events before running out.",
    },
    {
      file: "src/services/leadWatch.service.ts",
      from: "  const onChange =",
      to: "  };",
      key: ["LeadsCache.invalidate", "timer ??="],
      note: "Passes changes on to open pages. A burst of changes becomes one message, so pages don't reload over and over.",
    },
    {
      file: "src/leads-cache.ts",
      from: "const load =",
      to: "};",
      key: ["version === startedAt"],
      note: "A list read before a change must not be cached after it, or everyone would see old data for 30 seconds.",
    },
    {
      file: `${APEX}/triggers/LeadTrigger.trigger`,
      from: "trigger LeadTrigger",
      to: "}",
      key: ["before insert"],
      note: "This one runs inside Salesforce, not in our API. Salesforce calls it whenever leads are inserted, whoever inserts them.",
    },
    {
      file: `${APEX}/classes/LeadRatingService.cls`,
      from: "    public static void rateDemoRequests",
      to: "    }",
      key: ["FROM Lead", "lead.Rating = "],
      note: "The rating rule, in Apex. One query covers the whole batch, because Salesforce allows only 100 queries per transaction.",
    },
    {
      file: "src/helpers/soql.helper.ts",
      from: "export const escapeSoqlLike",
      to: "  value.replace",
      key: ["value.replace"],
      note: "Escapes search text so it can't change the query (SOQL injection).",
    },
  ],
};

const git = (...args) =>
  execFileSync("git", ["-C", apiRepo, ...args], { encoding: "utf8" });

const sha = git("rev-parse", "HEAD").trim();

const extract = (slug, { file, from, to, extra = 0, key, note }) => {
  const fail = (what) => {
    throw new Error(
      `[${slug}] ${file}: ${what}. Update scripts/sync-snippets.mjs.`,
    );
  };
  const lines = git("show", `${sha}:${file}`).split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith(from));
  if (start === -1) fail(`no line starts with "${from}"`);
  const match = lines.findIndex((l, i) => i >= start && l.startsWith(to));
  if (match === -1) fail(`no line starts with "${to}" after "${from}"`);

  const picked = lines.slice(start, match + extra + 1);
  const indent = Math.min(
    ...picked.filter((l) => l.trim()).map((l) => l.search(/\S/)),
  );
  const highlight = key.flatMap((k) => {
    const hits = picked.flatMap((l, i) =>
      l.includes(k) ? [start + i + 1] : [],
    );
    if (!hits.length) fail(`nothing to highlight for "${k}"`);
    return hits;
  });

  const end = start + picked.length;
  return {
    file,
    startLine: start + 1,
    highlight: [...new Set(highlight)].sort((a, b) => a - b),
    note,
    url: `${REPO_URL}/blob/${sha}/${file}#L${start + 1}-L${end}`,
    code: picked.map((l) => l.slice(indent)).join("\n"),
  };
};

const result = Object.fromEntries(
  Object.entries(SNIPPETS).map(([slug, defs]) => {
    const [main, ...support] = defs.map((d) => extract(slug, d));
    return [slug, { main, support }];
  }),
);

fs.writeFileSync(outFile, `${JSON.stringify(result, null, 2)}\n`);
console.log(
  `Wrote ${path.relative(root, outFile)} from exercise-api@${sha.slice(0, 7)}`,
);

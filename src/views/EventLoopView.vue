<script setup lang="ts">
import { ref } from "vue";
import ExercisePage from "../components/ExercisePage.vue";
import { callApi } from "../composables/useApi";

type Lane = "sync" | "microtask" | "timer";
interface Line {
  label: string;
  lane: Lane;
  code: string;
}

const LINES: Line[] = [
  { label: "1", lane: "sync", code: 'console.log("1");' },
  { label: "2", lane: "timer", code: 'setTimeout(() => console.log("2"), 0);' },
  { label: "3", lane: "microtask", code: 'Promise.resolve().then(() => console.log("3"));' },
  { label: "4", lane: "sync", code: 'console.log("4");' },
];

const LANE_TEXT: Record<Lane, string> = {
  sync: "Call stack: runs right away",
  microtask: "Microtask queue: runs as soon as the stack is empty",
  timer: "Timer queue: runs on a later loop turn",
};

const guess = ref("");
const output = ref<Line[]>([]);
const running = ref(false);
const source = ref<"browser" | "server" | null>(null);
const serverMs = ref<number | null>(null);
const error = ref<string | null>(null);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Shows an observed order step by step, so the sequence is easy to follow. */
const reveal = async (order: string[]) => {
  for (const label of order) {
    const line = LINES.find((l) => l.label === label);
    if (line) output.value.push(line);
    await sleep(700);
  }
};

const start = (from: "browser" | "server") => {
  running.value = true;
  output.value = [];
  error.value = null;
  serverMs.value = null;
  source.value = from;
};

/** Runs the REAL code in the browser (same rules as Node). */
const run = async () => {
  start("browser");
  const order: string[] = [];
  order.push("1");
  setTimeout(() => order.push("2"), 0);
  Promise.resolve().then(() => order.push("3"));
  order.push("4");
  await sleep(20); // let the timer fire

  await reveal(order);
  running.value = false;
};

/** Same code, run by Node inside exercise-api. It replies with the order it saw. */
const runOnServer = async () => {
  start("server");
  try {
    const res = await callApi<{ order?: string[] }>("/api/exercise/event-loop");
    const order = res.body?.order;
    if (!res.ok || !Array.isArray(order)) {
      error.value = res.ok
        ? "The server ran it but didn't return the order. Restart exercise-api to pick up the latest version."
        : `Server answered ${res.status}.`;
      return;
    }
    serverMs.value = res.durationMs;
    await reveal(order);
  } catch (err) {
    error.value = (err as Error).message;
  } finally {
    running.value = false;
  }
};

const verdict = () => {
  const actual = output.value.map((l) => l.label).join("");
  const g = guess.value.replace(/\D/g, "");
  if (!g || actual.length < 4) return null;
  return g === actual;
};
</script>

<template>
  <ExercisePage title="Event Loop" group="Node.js runtime" :endpoints="['GET /api/exercise/event-loop']">
    <template #definition>
      <p>
        JavaScript runs on <strong>one thread</strong>. The event loop decides
        what runs next. It always finishes the code it is running right now,
        then empties the <strong>microtask queue</strong> (promise callbacks),
        and only after that moves on to <strong>timers</strong> like
        <code>setTimeout</code>.
      </p>
      <p>
        So <code>setTimeout(fn, 0)</code> does not mean "run now". It means
        "run on a later turn, after everything already waiting".
      </p>
    </template>

    <template #demo>
      <pre><code v-for="l in LINES" :key="l.label" class="codeline" :class="{ hit: output.at(-1)?.label === l.label }">{{ l.code }}
</code></pre>

      <div class="row">
        <label>Your guess of the print order:
          <input v-model="guess" placeholder="e.g. 1234" maxlength="7" size="8" />
        </label>
        <button :disabled="running" @click="run">Run it</button>
        <button class="ghost" :disabled="running" @click="runOnServer">Run on the server</button>
      </div>

      <p v-if="source" class="ran-on">
        <span class="pill info">{{ source === "server" ? "Ran on the server (Node)" : "Ran in your browser" }}</span>
        <span v-if="serverMs !== null" class="muted">round trip {{ serverMs }} ms. The exercise-api terminal printed the same order.</span>
      </p>

      <ol class="output">
        <li v-for="l in output" :key="l.label" :class="l.lane">
          <strong>{{ l.label }}</strong>
          <span>{{ LANE_TEXT[l.lane] }}</span>
        </li>
      </ol>

      <p v-if="verdict() === true" class="pill ok">Correct!</p>
      <p v-else-if="verdict() === false" class="pill bad">Not quite. The order is 1, 4, 3, 2.</p>
      <p v-if="error" class="error">{{ error }}</p>
    </template>

    <template #takeaways>
      <ul>
        <li>Synchronous lines (1 and 4) always print first, in source order.</li>
        <li>The promise (3) beats the 0ms timer (2) because microtasks run before the loop moves on.</li>
        <li>Browsers and Node follow the same rule, so the demo above runs the real code.</li>
      </ul>
    </template>
  </ExercisePage>
</template>

<style scoped>
.codeline {
  display: block;
  padding: 1px 4px;
  background: transparent;
  border-radius: 4px;
  transition: background 0.2s;
}
.codeline.hit {
  background: var(--accent-bg);
}
.ran-on {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.output {
  list-style: none;
  padding: 0;
  margin: 0 0 12px;
  display: grid;
  gap: 6px;
}
.output li {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 8px 12px;
  border-radius: 8px;
  border-left: 4px solid var(--border);
  background: var(--code-bg);
  animation: pop 0.25s ease-out;
}
.output li strong {
  font-family: var(--mono);
  font-size: 1.2rem;
  color: var(--text-h);
}
.output li.sync { border-left-color: var(--text-h); }
.output li.microtask { border-left-color: var(--accent); }
.output li.timer { border-left-color: var(--warn); }
@keyframes pop {
  from { opacity: 0; transform: translateY(-4px); }
}
</style>

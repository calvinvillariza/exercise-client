<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import ExercisePage from "../components/ExercisePage.vue";
import { callApi } from "../composables/useApi";

/**
 * A "heartbeat" pings /healthz one request at a time. Normally each ping
 * takes a few ms. While cpu-heavy runs, the server's only thread is busy,
 * so the ping in flight waits, and its bar shoots up.
 */
interface Beat {
  ms: number;
  duringJob: boolean;
}

const MAX_BEATS = 40;
const SLOW_MS = 200;

const beats = ref<Beat[]>([]);
const limit = ref(100_000);
const running = ref(false);
const result = ref<{ count: number; durationMs: number } | null>(null);
const error = ref<string | null>(null);
let alive = true;

const heartbeat = async () => {
  while (alive) {
    const duringJob = running.value;
    try {
      const res = await callApi("/healthz");
      beats.value = [...beats.value, { ms: res.durationMs, duringJob: duringJob || running.value }].slice(-MAX_BEATS);
      error.value = null;
    } catch (err) {
      error.value = (err as Error).message;
      await new Promise((r) => setTimeout(r, 2000));
    }
    await new Promise((r) => setTimeout(r, 250));
  }
};

onMounted(heartbeat);
onUnmounted(() => (alive = false)); // stop the loop when leaving the page

const runJob = async () => {
  running.value = true;
  result.value = null;
  try {
    const res = await callApi<{ count: number; durationMs: number }>(
      `/api/exercise/cpu-heavy?limit=${limit.value}`,
    );
    if (res.ok) result.value = res.body;
    else error.value = `Server answered ${res.status}`;
  } catch (err) {
    error.value = (err as Error).message;
  } finally {
    running.value = false;
  }
};

const maxMs = computed(() => Math.max(50, ...beats.value.map((b) => b.ms)));
const worst = computed(() => Math.max(0, ...beats.value.map((b) => b.ms)));
</script>

<template>
  <ExercisePage title="CPU Blocking" group="Node.js runtime" :endpoints="['GET /api/exercise/cpu-heavy?limit=N', 'GET /healthz']">
    <template #definition>
      <p>
        Node handles thousands of requests on <strong>one thread</strong> by
        never waiting. While it waits for a database or the disk, it serves
        other requests. Heavy <strong>calculation</strong> is different:
        there is nothing to wait for, so the thread stays busy and
        <em>every other request is stuck</em> until it finishes.
      </p>
      <p>
        This endpoint counts prime numbers in a deliberately slow way, to
        show the problem.
      </p>
    </template>

    <template #demo>
      <p class="muted">
        Each bar is one quick health-check ping to the server. Watch the bars,
        then start the heavy job.
      </p>

      <div class="chart" role="img" :aria-label="`Health-check response times, worst ${worst} ms`">
        <div
          v-for="(b, i) in beats"
          :key="i"
          class="bar"
          :class="{ slow: b.ms > SLOW_MS }"
          :style="{ height: `${Math.max(2, (b.ms / maxMs) * 100)}%` }"
          :title="`${b.ms} ms${b.duringJob ? ' (during heavy job)' : ''}`"
        />
      </div>
      <div class="axis">
        <span>older</span>
        <span>tallest bar: {{ maxMs }} ms</span>
        <span>now</span>
      </div>

      <div class="row">
        <label>Primes up to
          <input v-model.number="limit" type="range" min="20000" max="250000" step="10000" />
          <strong>{{ limit.toLocaleString() }}</strong>
        </label>
        <button :disabled="running" @click="runJob">
          {{ running ? "Server is busy…" : "Run heavy job" }}
        </button>
      </div>

      <p v-if="result">
        Found <strong>{{ result.count.toLocaleString() }}</strong> primes in
        <strong>{{ result.durationMs.toLocaleString() }} ms</strong>. During
        that time, the server answered no one else. The slowest ping waited
        <strong>{{ worst.toLocaleString() }} ms</strong>.
      </p>
      <p v-if="error" class="error">{{ error }}</p>
    </template>

    <template #takeaways>
      <ul>
        <li>The pings are tiny, yet they wait as long as the heavy job runs. Every user would feel this.</li>
        <li>Waiting (I/O) does not block Node. Calculating (CPU) does.</li>
        <li>Fixes: move the work to a <code>worker_thread</code> or a job queue, or split it into chunks with <code>setImmediate</code>.</li>
        <li>The API rate-limits this route because it is an easy way to freeze the server.</li>
      </ul>
    </template>
  </ExercisePage>
</template>

<style scoped>
.chart {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 160px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 4px;
}
.bar {
  flex: 1;
  min-width: 4px;
  background: var(--accent);
  border-radius: 4px 4px 0 0;
  transition: height 0.2s;
}
.bar.slow {
  background: var(--bad);
}
.axis {
  display: flex;
  justify-content: space-between;
  font-size: 0.75rem;
  color: var(--text);
  margin-bottom: 14px;
}
</style>

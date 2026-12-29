<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import ExercisePage from "../components/ExercisePage.vue";
import { callApi } from "../composables/useApi";

interface ProductBody {
  source?: "cache" | "db";
  name: string;
  price: number;
}
interface LogEntry {
  n: number;
  action: string;
  detail: string;
  ms: number;
  tone: "ok" | "bad" | "info";
}
interface DumpEntry {
  key: string;
  value: ProductBody;
  msRemaining: number;
}

// Must match the TTL in exercise-api's getProduct.
const TTL_MS = 30_000;
// The products seeded in the API's in-memory DB (exercise-api src/db/product.ts).
const PRODUCTS = [
  { id: 1, name: "Wireless Mouse" },
  { id: 2, name: "Mechanical Keyboard" },
  { id: 3, name: "USB-C Hub" },
];

const productId = ref(1);
const log = ref<LogEntry[]>([]);
const dump = ref<DumpEntry[]>([]);
const dumpFetchedAt = ref(0);
const now = ref(Date.now());
const busy = ref(false);
const error = ref<string | null>(null);
let seq = 0;
/** Log entries numbered above this came from the latest click: highlighted. */
const freshAfter = ref(0);

// Local clock so the TTL counts down smoothly without polling the API
// (which is rate-limited).
const tick = setInterval(() => (now.value = Date.now()), 250);
onUnmounted(() => clearInterval(tick));

const addLog = (e: Omit<LogEntry, "n">) => {
  log.value = [{ n: ++seq, ...e }, ...log.value].slice(0, 12);
};

const refreshDump = async () => {
  const res = await callApi<DumpEntry[]>("/api/exercise/cache/debug-dump");
  if (res.ok) {
    dump.value = res.body;
    dumpFetchedAt.value = Date.now();
  }
};

const remaining = (e: DumpEntry) =>
  Math.max(0, e.msRemaining - (now.value - dumpFetchedAt.value));

const guarded = async (fn: () => Promise<void>) => {
  busy.value = true;
  freshAfter.value = seq; // un-highlight older responses right away
  error.value = null;
  try {
    await fn();
    await refreshDump();
  } catch (err) {
    error.value = (err as Error).message;
  } finally {
    busy.value = false;
  }
};

/** Fetches the selected product and logs it. Returns null if it failed. */
const fetchOne = async (label = "GET"): Promise<ProductBody | null> => {
  const res = await callApi<ProductBody>(`/api/exercise/products/${productId.value}`);
  if (!res.ok) {
    addLog({ action: label, detail: `error ${res.status}`, ms: res.durationMs, tone: "bad" });
    return null;
  }
  const hit = res.body.source === "cache";
  addLog({
    action: label,
    detail: `${res.body.name} · $${res.body.price} · from ${hit ? "CACHE" : "DATABASE"}`,
    ms: res.durationMs,
    tone: hit ? "ok" : "info",
  });
  return res.body;
};

const fetchSingle = () =>
  guarded(async () => {
    await fetchOne();
  });

const fetchBurst = () =>
  guarded(async () => {
    await Promise.all(Array.from({ length: 5 }, (_, i) => fetchOne(`burst #${i + 1}`)));
  });

/** One click: read the current price, then save the changed one. The API
 * takes a final price, not a difference, so it has to be read first. */
const changePrice = (delta: number) =>
  guarded(async () => {
    const current = await fetchOne("GET current price");
    if (!current) return;
    // Round to whole cents to avoid float noise, and never go below $0.
    const price = Math.max(0, Math.round((current.price + delta) * 100) / 100);
    const res = await callApi<ProductBody>(`/api/exercise/products/${productId.value}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ price }),
    });
    addLog({
      action: "PUT",
      detail: res.ok ? `$${current.price} → $${res.body.price} · cache entry deleted` : `error ${res.status}`,
      ms: res.durationMs,
      tone: res.ok ? "info" : "bad",
    });
  });

onMounted(() => refreshDump().catch((err) => (error.value = err.message)));
</script>

<template>
  <ExercisePage
    title="Caching & Coalescing"
    group="Performance"
    :endpoints="['GET /api/exercise/products/:id', 'PUT /api/exercise/products/:id', 'GET /api/exercise/cache/debug-dump']"
  >
    <template #definition>
      <p>
        The fake database takes <strong>2 seconds</strong> per lookup.
        A <strong>cache</strong> keeps the answer in memory for 30 seconds,
        so repeat requests come back almost instantly. This is
        <em>cache-aside</em>: check the cache first, and on a miss load from
        the database and save the result in the cache.
      </p>
      <p>
        <strong>Coalescing</strong>: if 5 requests miss at the same moment,
        only <em>one</em> goes to the database and the other 4 share its
        answer. Without it, a burst of traffic hits the database all at once
        (a <em>cache stampede</em>).
      </p>
      <p>
        <strong>Invalidation</strong>: after an update, the cached copy is
        deleted so nobody reads the old price.
      </p>
    </template>

    <template #demo>
      <div class="row">
        <div class="products" role="group" aria-label="Product">
          <button
            v-for="p in PRODUCTS"
            :key="p.id"
            type="button"
            class="ghost product"
            :aria-pressed="productId === p.id"
            :disabled="busy"
            @click="productId = p.id"
          >
            <span class="muted">#{{ p.id }}</span> {{ p.name }}
          </button>
        </div>
      </div>
      <div class="row">
        <button :disabled="busy" @click="fetchSingle">Fetch</button>
        <button :disabled="busy" class="ghost" @click="fetchBurst">Fetch 5 at once</button>
      </div>
      <div class="row">
        <button :disabled="busy" class="ghost" @click="changePrice(5)">Increase price by $5</button>
        <button :disabled="busy" class="ghost" @click="changePrice(-3)">Decrease price by $3</button>
        <span v-if="busy" class="muted">waiting for server…</span>
      </div>

      <div class="cols">
        <div>
          <h3>Requests (newest first)</h3>
          <p v-if="!log.length" class="muted">Click Fetch twice: the first takes about 2 s, the second is instant.</p>
          <ul class="log">
            <li v-for="e in log" :key="e.n" :class="{ fresh: e.n > freshAfter }">
              <span class="pill" :class="e.tone">{{ e.ms.toLocaleString() }} ms</span>
              <span><strong>{{ e.action }}</strong> {{ e.detail }}</span>
            </li>
          </ul>
        </div>
        <div>
          <h3>What's in the cache right now</h3>
          <p v-if="!dump.length" class="muted">Empty.</p>
          <div v-for="e in dump" :key="e.key" class="entry" :class="{ expired: remaining(e) === 0 }">
            <code>{{ e.key }}</code>
            <span>{{ e.value.name }} · ${{ e.value.price }}</span>
            <div class="ttl"><div :style="{ width: `${(remaining(e) / TTL_MS) * 100}%` }" /></div>
            <span class="muted">{{ remaining(e) === 0 ? "expired" : `${(remaining(e) / 1000).toFixed(1)} s left` }}</span>
          </div>
        </div>
      </div>

      <p v-if="error" class="error">{{ error }}</p>
    </template>

    <template #takeaways>
      <ul>
        <li>A cache miss costs about 2000 ms. A hit costs a few ms.</li>
        <li>"Fetch 5 at once" on an empty cache: all 5 wait about 2 s, but the server console shows only <strong>one</strong> <code>DB CALL</code>. That's coalescing.</li>
        <li>After a price change, the entry disappears, so the next fetch gets the new price.</li>
        <li>This cache lives inside one process. With several servers you would use a shared one such as Redis.</li>
      </ul>
    </template>
  </ExercisePage>
</template>

<style scoped>
.products {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.product[aria-pressed="true"] {
  border-color: var(--accent);
  background: var(--accent-bg);
}
h3 {
  font-size: 0.85rem;
  margin: 8px 0;
}
.cols {
  display: grid;
  grid-template-columns: 1.3fr 1fr;
  gap: 20px;
}
@media (max-width: 700px) {
  .cols { grid-template-columns: 1fr; }
}
.log {
  list-style: none;
  padding: 0;
  margin: 0;
  font-size: 0.85rem;
  color: var(--text-h);
}
.log li {
  display: flex;
  gap: 8px;
  align-items: baseline;
  padding: 5px 8px;
  margin-bottom: 4px;
  border: 1px solid var(--border);
  border-radius: 8px;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.log li.fresh {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}
.log .pill {
  min-width: 64px;
  text-align: center;
}
.entry {
  display: grid;
  gap: 4px;
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  margin-bottom: 8px;
  font-size: 0.85rem;
  color: var(--text-h);
}
.entry.expired {
  opacity: 0.5;
}
.ttl {
  height: 6px;
  background: var(--code-bg);
  border-radius: 3px;
}
.ttl div {
  height: 100%;
  background: var(--accent);
  border-radius: 3px;
}
</style>

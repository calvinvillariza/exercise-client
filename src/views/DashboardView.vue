<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { callApi } from "../composables/useApi";
import { countByWeek, topCompanies, type Visitor } from "../utils/visitorStats";

/** Private: lists portfolio visitors for whoever knows the access code. The
 * check is done by exercise-api, which sends no data without the right code.
 * The code is never stored, so every visit asks for it again. */
const router = useRouter();
const dialog = ref<HTMLDialogElement>();
const input = ref<HTMLInputElement>();
const code = ref("");
const error = ref("");
const loading = ref(false);
const visitors = ref<Visitor[] | null>(null);

const weeks = computed(() => countByWeek(visitors.value ?? []));
const companies = computed(() => topCompanies(visitors.value ?? []));
const weekMax = computed(() => Math.max(1, ...weeks.value.map((w) => w.count)));
const companyMax = computed(() => companies.value[0]?.count ?? 1);
const thisWeek = computed(() => weeks.value[weeks.value.length - 1]!.count);

const people = (n: number) => `${n} ${n === 1 ? "visitor" : "visitors"}`;
const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

const load = async () => {
  if (loading.value) return;
  loading.value = true;
  error.value = "";
  try {
    const res = await callApi<{ visitors?: Visitor[]; message?: string }>(
      "/api/exercise/salesforce/visitors",
      // Header values must be plain characters; a code never has others.
      { headers: { "X-Access-Code": code.value.replace(/[^\x21-\x7e]/g, "") } },
    );
    if (res.ok && res.body?.visitors) {
      visitors.value = res.body.visitors;
      dialog.value?.close();
      return;
    }
    error.value =
      res.status === 502
        ? "Salesforce didn't answer. Please try again."
        : (res.body?.message ?? "Something went wrong. Please try again.");
  } catch {
    error.value = "Could not reach the API. Please try again in a minute.";
  } finally {
    loading.value = false;
  }
  if (!visitors.value) {
    await nextTick();
    input.value?.select();
  }
};

const leave = () => void router.push("/");

// Keeps the page out of search results. It holds no data without the code.
const noindex = document.createElement("meta");
noindex.name = "robots";
noindex.content = "noindex";

onMounted(() => {
  document.head.append(noindex);
  dialog.value?.showModal();
});
onBeforeUnmount(() => noindex.remove());
</script>

<template>
  <div class="dashboard">
    <dialog ref="dialog" class="access" aria-labelledby="access-title" @cancel.prevent="leave">
      <form @submit.prevent="load">
        <h2 id="access-title">🔑 Access code</h2>
        <p>This page is private. Enter the code to open it.</p>
        <input
          ref="input"
          v-model="code"
          type="password"
          aria-label="Access code"
          :aria-invalid="error !== ''"
          aria-describedby="access-error"
          autocomplete="off"
          required
          autofocus
        />
        <p id="access-error" class="error" role="alert">{{ error }}</p>
        <div class="actions">
          <button type="button" class="ghost" @click="leave">Back</button>
          <button type="submit" :disabled="loading">{{ loading ? "Checking…" : "Open" }}</button>
        </div>
      </form>
    </dialog>

    <template v-if="visitors">
      <header class="head">
        <div>
          <h1>Portfolio visitors</h1>
          <p class="muted">Entries are deleted after 90 days. Leaving this page locks it again.</p>
        </div>
        <button class="ghost" :disabled="loading" @click="load">{{ loading ? "Loading…" : "Refresh" }}</button>
      </header>
      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <div class="grid">
        <section class="card stats">
          <div><strong>{{ visitors.length }}</strong><span>Total visitors</span></div>
          <div><strong>{{ thisWeek }}</strong><span>This week</span></div>
        </section>

        <section class="card">
          <h2>Visitors per week</h2>
          <ol class="weeks">
            <li v-for="(w, i) in weeks" :key="i" tabindex="0" :aria-label="`Week of ${w.label}: ${people(w.count)}`">
              <span class="tip" aria-hidden="true">{{ w.label }}: {{ people(w.count) }}</span>
              <span class="plot"><span class="column" :style="{ height: `${(w.count / weekMax) * 100}%` }" /></span>
              <span class="tick" aria-hidden="true">{{ w.label }}</span>
            </li>
          </ol>
        </section>

        <section class="card">
          <h2>Top companies</h2>
          <p v-if="!companies.length" class="muted">No visitors yet.</p>
          <ol v-else class="companies">
            <li v-for="c in companies" :key="c.label">
              <span class="company" :title="c.label">{{ c.label }}</span>
              <span class="count">{{ c.count }}</span>
              <span class="track"><span class="bar" :style="{ width: `${(c.count / companyMax) * 100}%` }" /></span>
            </li>
          </ol>
        </section>
      </div>

      <section class="card">
        <h2>Newest visitors</h2>
        <p v-if="!visitors.length" class="muted">No visitors yet.</p>
        <div v-else class="scroll" tabindex="0" role="region" aria-label="Newest visitors">
          <table>
            <thead>
              <tr><th>Name</th><th>Company</th><th>Email</th><th>Date</th></tr>
            </thead>
            <tbody>
              <tr v-for="v in visitors" :key="v.id">
                <td>{{ v.name }}</td>
                <td>{{ v.company }}</td>
                <td><a v-if="v.email" :href="`mailto:${v.email}`">{{ v.email }}</a><span v-else class="muted">–</span></td>
                <td class="date">{{ when(v.createdAt) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.dashboard {
  max-width: 1040px;
  margin: 0 auto;
}
.access {
  width: min(380px, calc(100vw - 32px));
  margin: auto;
  padding: 24px;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--shadow-lg);
}
.access::backdrop {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(2px);
}
.access h2 {
  margin: 0 0 6px;
}
.access p {
  margin: 0 0 14px;
}
.access input {
  width: 100%;
  box-sizing: border-box;
}
.access .error {
  min-height: 1.5em;
  margin: 8px 0;
  font-size: 0.85rem;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}
.head h1 {
  margin: 0 0 4px;
  font-size: 1.6rem;
}
.head p {
  margin: 0;
}
.grid {
  display: grid;
  grid-template-columns: minmax(130px, 0.5fr) 1.3fr 1fr;
  gap: 16px;
  margin-bottom: 16px;
}
.card {
  min-width: 0;
  padding: 18px 20px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}
.card h2 {
  margin: 0 0 14px;
  font-size: 0.95rem;
}
.stats {
  display: flex;
  flex-direction: column;
  justify-content: space-evenly;
  gap: 16px;
}
.stats div {
  display: flex;
  flex-direction: column;
}
.stats strong {
  font-size: 2rem;
  line-height: 1.1;
  color: var(--text-h);
}
.stats span {
  font-size: 0.8rem;
  color: var(--text-muted);
}
ol {
  margin: 0;
  padding: 0;
  list-style: none;
}
.weeks {
  display: flex;
}
.weeks li {
  position: relative;
  flex: 1;
  min-width: 0;
  border-radius: 4px;
}
.plot {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  height: 120px;
  border-bottom: 1px solid var(--border-strong);
}
.column {
  width: min(24px, 60%);
  border-radius: 4px 4px 0 0;
  background: var(--accent);
}
.tick {
  display: block;
  margin-top: 6px;
  font-size: 0.68rem;
  text-align: center;
  white-space: nowrap;
  color: var(--text-muted);
}
.weeks li:nth-child(odd) .tick {
  visibility: hidden; /* every other label, so they don't collide */
}
.tip {
  position: absolute;
  z-index: 1;
  bottom: calc(100% - 20px);
  left: 50%;
  transform: translateX(-50%);
  display: none;
  padding: 4px 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text-h);
  box-shadow: var(--shadow);
  font-size: 0.75rem;
  white-space: nowrap;
  pointer-events: none;
}
.weeks li:last-child .tip {
  left: auto;
  right: 0;
  transform: none;
}
.weeks li:hover .tip,
.weeks li:focus-visible .tip {
  display: block;
}
.weeks li:hover .column {
  filter: brightness(1.12);
}
.companies li {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 4px 12px;
  margin-bottom: 10px;
  font-size: 0.85rem;
  color: var(--text-h);
}
.company {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.count {
  font-variant-numeric: tabular-nums;
}
.track {
  grid-column: 1 / -1;
}
.bar {
  display: block;
  height: 8px;
  border-radius: 0 4px 4px 0;
  background: var(--accent);
}
.scroll {
  max-height: 480px;
  overflow: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}
th,
td {
  padding: 9px 12px 9px 0;
  text-align: left;
  border-bottom: 1px solid var(--border);
}
th {
  position: sticky;
  top: 0;
  background: var(--surface);
  color: var(--text-muted);
  font-weight: 600;
}
td {
  color: var(--text-h);
}
.date {
  white-space: nowrap;
}
@media (max-width: 860px) {
  .grid {
    grid-template-columns: 1fr;
  }
  .stats {
    flex-direction: row;
  }
}
</style>

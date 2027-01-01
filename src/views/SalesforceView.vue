<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import ExercisePage from "../components/ExercisePage.vue";
import { callApi, postJson } from "../composables/useApi";
import type { TimedResponse } from "../composables/useApi";
import { useLeadUpdates } from "../composables/useLeadUpdates";
import { uuid } from "../utils/uuid";

interface Limit {
  max: number;
  remaining: number;
  /** ISO time, or null while the visitor's hour hasn't started. */
  resetsAt: string | null;
}
/** A 429 may carry only one of the two, so both are optional. */
interface Limits {
  visitor?: Limit;
  daily?: Limit;
}
interface Lead {
  id: string;
  name: string;
  company: string;
  status: string;
  /** Absent if the API is older than this page. */
  rating?: string | null;
}
interface Failure {
  error?: string;
  message?: string;
  limits?: Limits;
}
interface Request {
  requestId: string;
  firstName: string;
  lastName: string;
  company: string;
}

const BASE = "/api/exercise/salesforce";

const notice = ref("");
const limits = ref<Limits>({});
const leads = ref<Lead[]>([]);
const leadsSource = ref<string | null>(null);
const loadError = ref<string | null>(null);

const form = reactive({ firstName: "", lastName: "", company: "" });
/** Kept until the server confirms a save. After a failure we can't know if the
 * lead was stored, so sending again must reuse the same id. */
let requestId = uuid();
const lastSaved = ref<Request | null>(null);
const sending = ref(false);
const outcome = ref<{ ok: boolean; created?: boolean; text: string } | null>(null);

const resetting = ref(false);
const resetOutcome = ref<{ ok: boolean; text: string } | null>(null);

/** Our endpoints explain themselves in `message`; the API-wide rate limiter
 * answers in plain text. */
const explain = (res: TimedResponse<unknown>): string => {
  if (typeof res.body === "string" && res.body) return res.body;
  const failure = res.body as Failure | null;
  if (failure?.message) return failure.message;
  return `The API couldn't get an answer from Salesforce (HTTP ${res.status}).`;
};

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** Live updates can start a load while another is running. Only the newest may
 * write its result, or a slow old answer would overwrite a fresh one. */
let latestLoad = 0;

const loadLimits = async (id: number) => {
  const res = await callApi<{ notice: string; limits: Limits }>(`${BASE}/leads/limits`);
  if (id !== latestLoad) return;
  if (!res.ok) throw new Error(explain(res));
  notice.value = res.body.notice;
  limits.value = res.body.limits;
};

const loadLeads = async (id: number) => {
  const res = await callApi<{ leads: Lead[]; source: string }>(`${BASE}/leads`);
  if (id !== latestLoad) return;
  if (!res.ok) throw new Error(explain(res));
  leads.value = res.body.leads;
  leadsSource.value = res.body.source;
};

const load = async () => {
  const id = ++latestLoad;
  // allSettled: one failing must not hide what the other loaded.
  const results = await Promise.allSettled([loadLimits(id), loadLeads(id)]);
  if (id !== latestLoad) return;
  const failed = results.find((r) => r.status === "rejected");
  loadError.value = failed ? (failed.reason as Error).message : null;
};

const send = async (request: Request) => {
  sending.value = true;
  outcome.value = null;
  try {
    const res = await postJson<Failure & { created?: boolean }>(`${BASE}/leads`, request);
    if (res.body?.limits) limits.value = { ...limits.value, ...res.body.limits };

    if (!res.ok) {
      outcome.value = { ok: false, text: explain(res) };
      return false;
    }
    outcome.value = {
      ok: true,
      created: res.body.created,
      text: res.body.message ?? "Saved.",
    };
    lastSaved.value = request;
    await load();
    return true;
  } catch (err) {
    outcome.value = { ok: false, text: (err as Error).message };
    return false;
  } finally {
    sending.value = false;
  }
};

const submit = async () => {
  if (sending.value) return;
  if (await send({ requestId, ...form })) {
    requestId = uuid();
    Object.assign(form, { firstName: "", lastName: "", company: "" });
  }
};

const reset = async () => {
  if (resetting.value) return;
  resetting.value = true;
  resetOutcome.value = null;
  try {
    const res = await callApi<Failure & { deleted?: number }>(`${BASE}/reset`, { method: "POST" });
    if (!res.ok) {
      resetOutcome.value = { ok: false, text: explain(res) };
      return;
    }
    resetOutcome.value = {
      ok: true,
      text: `Deleted ${res.body.deleted} demo lead(s). ${res.body.message ?? ""}`,
    };
    // The saved request is gone, so "Send it again" would create it anew.
    lastSaved.value = null;
    outcome.value = null;
    await load();
  } catch (err) {
    resetOutcome.value = { ok: false, text: (err as Error).message };
  } finally {
    resetting.value = false;
  }
};

const lastChange = ref<string | null>(null);
const { live } = useLeadUpdates((changes) => {
  if (changes.length)
    lastChange.value = `Lead ${changes.join(" and ")} in Salesforce at ${new Date().toLocaleTimeString()}`;
  void load();
});

onMounted(load);
</script>

<template>
  <ExercisePage
    title="Salesforce Leads"
    group="Integration"
    :endpoints="[
      `GET ${BASE}/leads`,
      `GET ${BASE}/leads/limits`,
      `POST ${BASE}/leads`,
      `POST ${BASE}/reset`,
    ]"
  >
    <template #definition>
      <p>
        <strong>Salesforce</strong> is a cloud app where companies track their
        customers. A person who might become a customer is called a
        <strong>Lead</strong>.
      </p>
      <p>
        This form creates a real Lead in a Salesforce test account. Your browser
        only talks to exercise-api, which holds the Salesforce credentials and
        calls Salesforce for you. The app has no database of its own:
        <strong>Salesforce is the database</strong>.
      </p>

      <div class="for-devs">
        <h3>For developers</h3>
        <p>
          Salesforce is also a platform you build on: a hosted database, business
          logic, UI and APIs in one place. You work with it in two ways:
        </p>
        <ul>
          <li><strong>From outside</strong> (this demo): your own app calls Salesforce's APIs over HTTP, in any language.</li>
          <li><strong>From inside</strong>: you add code or automation that runs on Salesforce's servers.</li>
        </ul>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>You need</th><th>Salesforce has</th></tr>
            </thead>
            <tbody>
              <tr><td>Tables</td><td>Objects, such as Lead, Contact and Account, plus your own custom ones</td></tr>
              <tr><td>Queries</td><td>SOQL: like SQL, but it only reads, and it follows relationships instead of free-form joins</td></tr>
              <tr><td>Backend code</td><td>Apex: a typed language similar to Java, with database triggers</td></tr>
              <tr><td>Frontend</td><td>Lightning Web Components: JavaScript and standard web components</td></tr>
              <tr><td>Automation without code</td><td>Flow: a visual builder</td></tr>
              <tr><td>Integration</td><td>REST API for everyday calls, Bulk API for large data loads, Platform Events for messaging</td></tr>
              <tr><td>A place to test</td><td>Sandboxes (copies of a company's org) or a free Developer Edition org</td></tr>
            </tbody>
          </table>
        </div>
        <p>
          The main surprise is limits. Servers are shared between customers, so
          Salesforce caps API calls per day and the work each Apex transaction can
          do. Plan for fewer, larger calls.
          <a href="https://developer.salesforce.com/docs" target="_blank" rel="noopener noreferrer">Salesforce developer docs</a>
        </p>
      </div>
    </template>

    <template #demo>
      <p v-if="notice" class="notice">{{ notice }}</p>

      <div class="row limits" aria-live="polite">
        <span v-if="limits.visitor" class="pill" :class="limits.visitor.remaining ? 'info' : 'bad'">
          You: {{ limits.visitor.remaining }} of {{ limits.visitor.max }} left this hour
          <template v-if="limits.visitor.resetsAt">(resets {{ time(limits.visitor.resetsAt) }})</template>
        </span>
        <span v-if="limits.daily" class="pill" :class="limits.daily.remaining ? 'info' : 'bad'">
          Everyone: {{ limits.daily.remaining }} of {{ limits.daily.max }} left today
          <template v-if="limits.daily.resetsAt">(resets {{ time(limits.daily.resetsAt) }})</template>
        </span>
      </div>

      <form class="lead-form" @submit.prevent="submit">
        <label>First name <input v-model="form.firstName" name="firstName" maxlength="40" autocomplete="off" /></label>
        <label>Last name * <input v-model="form.lastName" name="lastName" maxlength="80" required autocomplete="off" /></label>
        <label>Company * <input v-model="form.company" name="company" maxlength="100" required autocomplete="off" /></label>
        <div class="row actions">
          <button type="submit" :disabled="sending">{{ sending ? "Sending…" : "Request a demo" }}</button>
          <button
            v-if="lastSaved"
            type="button"
            class="ghost resend"
            :disabled="sending"
            @click="send(lastSaved)"
          >
            Send it again (same request ID)
          </button>
        </div>
      </form>

      <div role="status">
        <p v-if="outcome" class="outcome" :class="{ error: !outcome.ok }">
          <span v-if="outcome.ok" class="pill ok">created: {{ outcome.created }}</span>
          {{ outcome.text }}
        </p>
      </div>
      <p v-if="lastSaved" class="muted">Request ID: <code>{{ lastSaved.requestId }}</code></p>

      <div class="row list-head">
        <h3>Newest leads</h3>
        <span class="pill live-state" :class="live ? 'ok' : 'info'">{{ live ? "● live" : "live updates off" }}</span>
        <span v-if="leadsSource" class="pill info">from {{ leadsSource }}</span>
        <button type="button" class="ghost refresh" @click="load">Refresh</button>
        <button type="button" class="ghost reset" :disabled="resetting" @click="reset">
          {{ resetting ? "Resetting…" : "Reset demo" }}
        </button>
      </div>
      <p class="muted">
        Out of requests? Reset deletes the leads created with this form, by
        everyone, and restores the limits. You can do it 5 times an hour.
      </p>
      <div role="status">
        <p v-if="resetOutcome" class="reset-outcome" :class="{ error: !resetOutcome.ok }">{{ resetOutcome.text }}</p>
      </div>
      <p v-if="lastChange" class="muted last-change" role="status">{{ lastChange }}</p>
      <p v-if="loadError" class="error load-error">{{ loadError }}</p>
      <div v-if="leads.length" class="table-wrap">
        <table>
          <thead>
            <tr><th>Name</th><th>Company</th><th>Status</th><th>Rating</th></tr>
          </thead>
          <tbody>
            <tr v-for="lead in leads" :key="lead.id">
              <td>{{ lead.name }}</td>
              <td>{{ lead.company }}</td>
              <td>{{ lead.status }}</td>
              <td>
                <span v-if="lead.rating" class="pill" :class="lead.rating === 'Hot' ? 'bad' : 'info'">{{ lead.rating }}</span>
                <span v-else class="muted">–</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else-if="leadsSource" class="muted">No leads yet.</p>
    </template>

    <template #takeaways>
      <ul>
        <li>Press "Send it again": the answer changes to <code>created: false</code> and the list doesn't grow. The request ID is what stops the duplicate.</li>
        <li>That makes retrying safe. After a timeout nobody knows whether the first try worked, so the form keeps the same ID until the server confirms.</li>
        <li>Open this page in two tabs and send a request in one. The other updates by itself: Salesforce tells the API, and the API tells every open page.</li>
        <li>Send two requests with the same company. The first is rated Warm, the second Hot. Neither this page nor the API decides that: an Apex trigger does, inside Salesforce.</li>
        <li>Press Refresh twice: the second answer comes from the API's cache, which saves the daily Salesforce quota.</li>
        <li>The limits are enforced on the server. This page only displays them.</li>
        <li>Reset only deletes leads that have a request ID, so leads added directly in Salesforce are safe.</li>
      </ul>
    </template>
  </ExercisePage>
</template>

<style scoped>
.notice {
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  background: var(--warn-bg);
  color: var(--warn);
  font-size: 0.875rem;
}
.limits .pill {
  white-space: normal;
}
.lead-form {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.lead-form label {
  flex-direction: column;
  align-items: stretch;
}
.lead-form .actions {
  grid-column: 1 / -1;
}
h3 {
  margin: 0;
}
.for-devs {
  margin-top: 20px;
  padding-top: 18px;
  border-top: 1px solid var(--border);
}
.for-devs h3 {
  margin-bottom: 8px;
}
.for-devs li {
  color: var(--text-h);
  max-width: 70ch;
}
.for-devs .table-wrap {
  margin: 14px 0;
}
.list-head {
  margin-top: 20px;
}
.list-head .refresh {
  margin-left: auto;
}
.table-wrap {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
  color: var(--text-h);
}
th,
td {
  text-align: left;
  padding: 8px 10px;
  border-bottom: 1px solid var(--border);
  overflow-wrap: anywhere;
}
th {
  color: var(--text-muted);
  font-weight: 600;
}
@media (max-width: 700px) {
  .lead-form {
    grid-template-columns: 1fr;
  }
}
</style>

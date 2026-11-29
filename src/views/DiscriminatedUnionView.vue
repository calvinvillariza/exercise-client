<script setup lang="ts">
import { computed, ref } from "vue";
import ExercisePage from "../components/ExercisePage.vue";
import { postJson } from "../composables/useApi";

const status = ref<"pending" | "shipped">("shipped");
const id = ref(1001);
const trackingNumber = ref("1z999aa10123456784");
const response = ref<{ status: number; body: unknown } | null>(null);
const error = ref<string | null>(null);

const body = computed(() =>
  status.value === "pending"
    ? { status: "pending", id: id.value }
    : { status: "shipped", id: id.value, ...(trackingNumber.value ? { trackingNumber: trackingNumber.value } : {}) },
);

const send = async () => {
  error.value = null;
  try {
    const res = await postJson("/api/exercise/ts-discriminated-union", body.value);
    response.value = { status: res.status, body: res.body };
  } catch (err) {
    error.value = (err as Error).message;
  }
};

const UNION_SRC = `// ✅ Discriminated union: status decides the shape
type Order =
  | { status: "pending"; id: number }
  | { status: "shipped"; id: number; trackingNumber: string };`;

const FLAT_SRC = `// ❌ Flat interface: trackingNumber is "maybe" everywhere
interface IOrder {
  id: number;
  status: "pending" | "shipped";
  trackingNumber?: string;
}
order.trackingNumber!.toUpperCase(); // "trust me": crashes if wrong`;
</script>

<template>
  <ExercisePage title="Discriminated Union" group="TypeScript" :endpoints="['POST /api/exercise/ts-discriminated-union']">
    <template #definition>
      <p>
        Some data changes shape depending on its state. A
        <strong>pending</strong> order has no tracking number. A
        <strong>shipped</strong> order always has one. A
        <em>discriminated union</em> describes each state separately, and one
        shared field (<code>status</code>) tells them apart.
      </p>
      <div class="compare">
        <pre>{{ UNION_SRC }}</pre>
        <pre>{{ FLAT_SRC }}</pre>
      </div>
      <p>
        After you check <code>status === "shipped"</code>, TypeScript
        <em>knows</em> <code>trackingNumber</code> exists. No <code>!</code>,
        no guessing.
      </p>
    </template>

    <template #demo>
      <div class="row">
        <label><input v-model="status" type="radio" value="pending" /> pending</label>
        <label><input v-model="status" type="radio" value="shipped" /> shipped</label>
        <label>id <input v-model.number="id" type="number" style="width: 7em" /></label>
      </div>
      <div v-if="status === 'shipped'" class="row">
        <label>trackingNumber <input v-model="trackingNumber" placeholder="clear me to break the rules" /></label>
      </div>

      <h3 class="small">Request body</h3>
      <pre>{{ JSON.stringify(body, null, 2) }}</pre>
      <div class="row"><button @click="send">Send order</button></div>

      <template v-if="response">
        <h3 class="small">
          Response
          <span class="pill" :class="response.status < 400 ? 'ok' : 'bad'">HTTP {{ response.status }}</span>
        </h3>
        <pre>{{ JSON.stringify(response.body, null, 2) }}</pre>
        <p v-if="response.status >= 500" class="muted">
          A "shipped" order without a tracking number got past TypeScript, and
          <code>trackingNumber.toUpperCase()</code> crashed. Types are checked
          at <strong>compile time</strong> only. Data arriving over the network
          still has to be validated at runtime (for example with zod).
        </p>
      </template>
      <p v-if="error" class="error">{{ error }}</p>
    </template>

    <template #takeaways>
      <ul>
        <li>Model "which fields exist" with the state itself, not with a pile of optional fields.</li>
        <li>A <code>switch (order.status)</code> gives each branch the exact fields it can use.</li>
        <li>Clear the tracking number and send: the type is a promise about your code, not about incoming JSON.</li>
      </ul>
    </template>
  </ExercisePage>
</template>

<style scoped>
.compare {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
@media (max-width: 700px) {
  .compare { grid-template-columns: 1fr; }
}
.small {
  font-size: 0.85rem;
  margin: 12px 0 6px;
  display: flex;
  gap: 8px;
  align-items: center;
}
</style>

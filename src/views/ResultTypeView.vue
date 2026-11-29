<script setup lang="ts">
import { ref, watch } from "vue";
import ExercisePage from "../components/ExercisePage.vue";
import { callApi } from "../composables/useApi";

type ApiResult = { ok: true; value: { input: number } } | { ok: false; error: string };

const input = ref("42");
const result = ref<ApiResult | null>(null);
const error = ref<string | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
let latest = 0;

const check = async () => {
  const id = ++latest;
  try {
    const res = await callApi<ApiResult>(
      `/api/exercise/generic-constrain?input=${encodeURIComponent(input.value)}`,
    );
    if (id !== latest) return; // a newer keystroke already fired — ignore stale answer
    result.value = res.body;
    error.value = null;
  } catch (err) {
    error.value = (err as Error).message;
  }
};

// Debounced so typing "123" sends one request, not three.
watch(
  input,
  () => {
    clearTimeout(timer);
    timer = setTimeout(check, 300);
  },
  { immediate: true },
);

const TYPE_SRC = `type Result<T, E> =
  | { ok: true;  value: T }
  | { ok: false; error: E };`;

const USAGE_SRC = `const r = validateAge(input);
if (r.ok) {
  r.value;   // ✅ only exists when ok is true
} else {
  r.error;   // ✅ only exists when ok is false
}`;
</script>

<template>
  <ExercisePage title="Result Type" group="TypeScript" :endpoints="['GET /api/exercise/generic-constrain?input=…']">
    <template #definition>
      <p>
        Instead of <strong>throwing</strong> an error, a function can
        <strong>return</strong> it, wrapped in a <code>Result</code>: either
        "ok, here's the value" or "not ok, here's why". The type system then
        makes the caller handle both cases. You can't forget the error path
        the way you can forget a <code>try/catch</code>.
      </p>
      <pre>{{ TYPE_SRC }}</pre>
      <p>
        This endpoint checks whether the input is a plausible age (a number
        from 0 to 150) and answers with a <code>Result</code>.
      </p>
    </template>

    <template #demo>
      <div class="row">
        <label>Age: <input v-model="input" placeholder="try 42, -5, 200, abc" /></label>
        <span v-if="result?.ok" class="pill ok">ok: true</span>
        <span v-else-if="result" class="pill bad">ok: false</span>
      </div>

      <p v-if="result?.ok">Valid. <code>value.input</code> = <strong>{{ result.value.input }}</strong></p>
      <p v-else-if="result" class="error">{{ result.error }}</p>

      <h3 class="small">Raw response (always HTTP 200)</h3>
      <pre>{{ JSON.stringify(result, null, 2) }}</pre>
      <p v-if="error" class="error">{{ error }}</p>
    </template>

    <template #takeaways>
      <ul>
        <li>Both outcomes are ordinary data. Success or failure is in the <code>ok</code> flag, not in an exception.</li>
        <li>Checking <code>r.ok</code> narrows the type, so TypeScript knows which fields exist:</li>
      </ul>
      <pre>{{ USAGE_SRC }}</pre>
      <ul>
        <li><code>mapResult</code> transforms a success value and passes errors through unchanged, so you write no <code>if (!ok)</code> checks.</li>
      </ul>
    </template>
  </ExercisePage>
</template>

<style scoped>
.small {
  font-size: 0.85rem;
  margin: 12px 0 6px;
}
</style>

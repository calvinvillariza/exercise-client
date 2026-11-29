<script setup lang="ts">
import { computed, ref } from "vue";
import ExercisePage from "../components/ExercisePage.vue";
import { callApi } from "../composables/useApi";

interface Result {
  bufferedDurationMs: number;
  streamedDurationMs: number;
}

const result = ref<Result | null>(null);
const missingFile = ref(false);
const error = ref<string | null>(null);
const running = ref(false);

const run = async () => {
  running.value = true;
  error.value = null;
  missingFile.value = false;
  try {
    const res = await callApi<Result>("/api/exercise/file-io");
    if (res.status === 404) missingFile.value = true;
    else if (res.ok) result.value = res.body;
    else {
      const detail = (res.body as { error?: string } | null)?.error;
      error.value = `Server answered ${res.status}${detail ? `: ${detail}` : ""}`;
    }
  } catch (err) {
    error.value = (err as Error).message;
  } finally {
    running.value = false;
  }
};

const bars = computed(() => {
  if (!result.value) return [];
  const { bufferedDurationMs: b, streamedDurationMs: s } = result.value;
  const max = Math.max(b, s, 1);
  return [
    { label: "Buffered (readFileSync)", ms: b, pct: (b / max) * 100, note: "Blocks the server. Whole file in memory." },
    { label: "Streamed (.pipe)", ms: s, pct: (s / max) * 100, note: "Server stays responsive. Uses about 64 KB at a time." },
  ];
});
</script>

<template>
  <ExercisePage title="File I/O: Buffer vs Stream" group="Node.js runtime" :endpoints="['GET /api/exercise/file-io']">
    <template #definition>
      <p>
        There are two ways to copy a file. <strong>Buffered</strong>: read the
        whole file into memory, then write it out. <strong>Streamed</strong>:
        pass it through in small chunks, like water through a pipe.
      </p>
      <p>
        The buffered version here uses <code>readFileSync</code>, which
        blocks the server's only thread, and it needs as much memory as the
        file is big. The streamed version uses little memory however large
        the file is, and it slows down by itself if the destination can't
        keep up (<em>backpressure</em>).
      </p>
    </template>

    <template #demo>
      <div class="row">
        <button :disabled="running" @click="run">
          {{ running ? "Copying…" : "Copy big-file.txt both ways" }}
        </button>
      </div>

      <div v-if="missingFile" class="notice">
        <p><strong>No test file yet.</strong> In the exercise-api folder, create one (about 200 MB):</p>
        <pre>head -c 200M /dev/urandom &gt; storage/big-file.txt</pre>
      </div>

      <div v-for="b in bars" :key="b.label" class="hbar">
        <div class="hbar-label">
          <span>{{ b.label }}</span>
          <strong>{{ b.ms.toLocaleString() }} ms</strong>
        </div>
        <div class="track">
          <div class="fill" :style="{ width: `${Math.max(1, b.pct)}%` }" :title="`${b.ms} ms`" />
        </div>
        <p class="muted">{{ b.note }}</p>
      </div>

      <p v-if="error" class="error">{{ error }}</p>
    </template>

    <template #takeaways>
      <ul>
        <li>Speed is not the point. Either one can be faster. Memory use and blocking are what differ.</li>
        <li>Buffered copying needs memory as big as the file, so a 10 GB file can crash the server.</li>
        <li>For large files or uploads, use streams, ideally <code>stream.pipeline()</code>, which also handles errors.</li>
      </ul>
    </template>
  </ExercisePage>
</template>

<style scoped>
.notice {
  border: 1px dashed var(--border);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 12px;
}
.hbar {
  margin-bottom: 14px;
}
.hbar-label {
  display: flex;
  justify-content: space-between;
  color: var(--text-h);
  font-size: 0.9rem;
  margin-bottom: 4px;
}
.track {
  height: 14px;
  background: var(--code-bg);
  border-radius: 4px;
  margin-bottom: 4px;
}
.fill {
  height: 100%;
  background: var(--accent);
  border-radius: 0 4px 4px 0;
  transition: width 0.4s;
}
</style>

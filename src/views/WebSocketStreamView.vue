<script setup lang="ts">
import { onUnmounted, reactive } from "vue";
import ExercisePage from "../components/ExercisePage.vue";
import { WS_URL } from "../config";

interface Conn {
  key: number;
  socket: WebSocket;
  state: "connecting" | "open" | "closed";
  clientId: number | null;
  prices: number[];
  received: number;
}

const MAX_POINTS = 40;
const MAX_CONNS = 6;
const conns = reactive<Conn[]>([]);
let nextKey = 1;

const open = () => {
  const conn = reactive<Conn>({
    key: nextKey++,
    socket: new WebSocket(WS_URL),
    state: "connecting",
    clientId: null,
    prices: [],
    received: 0,
  }) as Conn;

  conn.socket.addEventListener("open", () => (conn.state = "open"));
  conn.socket.addEventListener("close", () => (conn.state = "closed"));
  conn.socket.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data as string);
    if (typeof msg.price !== "number") return; // notes traffic shares this socket
    conn.clientId = msg.clientId;
    conn.received++;
    conn.prices.push(msg.price);
    if (conn.prices.length > MAX_POINTS) conn.prices.shift();
  });

  conns.push(conn);
};

const close = (conn: Conn) => {
  conn.socket.close();
  conns.splice(conns.indexOf(conn), 1);
};

// The very lesson of this page: leaving without closing would leak a
// listener on the server for every socket.
onUnmounted(() => {
  for (const c of conns) c.socket.close();
});

const points = (prices: number[]) =>
  prices
    .map((p, i) => `${(i / (MAX_POINTS - 1)) * 200},${48 - (p / 100) * 44}`)
    .join(" ");
</script>

<template>
  <ExercisePage title="WebSocket Stream" group="Realtime" :endpoints="[WS_URL]">
    <template #definition>
      <p>
        A <strong>WebSocket</strong> keeps one connection open, so the
        <em>server</em> can send data whenever it wants, with no polling.
        Here the server sends a fake price every 500 ms to every connected
        client.
      </p>
      <p>
        Inside the server, each connection adds a <strong>listener</strong>
        to an <code>EventEmitter</code>. When a client disconnects, its
        listener <em>must be removed</em>. Otherwise listeners pile up and
        memory grows without limit (a <em>memory leak</em>).
      </p>
    </template>

    <template #demo>
      <div class="row">
        <button :disabled="conns.length >= MAX_CONNS" @click="open">+ Open connection</button>
        <span class="muted">{{ conns.length }} open from this tab. Each one is a listener on the server.</span>
      </div>

      <p v-if="!conns.length" class="muted">Open a connection to start receiving prices.</p>

      <div class="grid">
        <div v-for="c in conns" :key="c.key" class="conn">
          <div class="head">
            <strong>Client #{{ c.clientId ?? "…" }}</strong>
            <span class="pill" :class="c.state === 'open' ? 'ok' : c.state === 'closed' ? 'bad' : 'info'">{{ c.state }}</span>
          </div>
          <svg viewBox="0 0 200 50" preserveAspectRatio="none" role="img" :aria-label="`Latest price ${c.prices.at(-1)?.toFixed(2) ?? 'none'}`">
            <polyline :points="points(c.prices)" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke" />
          </svg>
          <div class="foot">
            <span>{{ c.prices.at(-1)?.toFixed(2) ?? "–" }}</span>
            <span class="muted">{{ c.received }} msgs</span>
            <button class="ghost" @click="close(c)">Close</button>
          </div>
        </div>
      </div>

      <p class="muted">
        Look at the exercise-api terminal: <code>[CONNECT]</code> and
        <code>[DISCONNECT] … listener count is now: N</code> lines appear as
        you open and close connections, and the <code>STATUS</code> line
        shows the listener count and heap.
      </p>
    </template>

    <template #takeaways>
      <ul>
        <li>Every client gets the same broadcast, labelled with its own <code>clientId</code>.</li>
        <li>Closing a connection removes its server listener with <code>emitter.off</code>, so the count goes back down.</li>
        <li>This page also cleans up after itself: leaving it closes every socket you opened.</li>
      </ul>
    </template>
  </ExercisePage>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}
.conn {
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px;
}
.head,
.foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  color: var(--text-h);
  font-size: 0.85rem;
}
.foot button {
  padding: 2px 10px;
  font-size: 0.8rem;
}
svg {
  width: 100%;
  height: 50px;
  margin: 6px 0;
  background: var(--code-bg);
  border-radius: 4px;
}
</style>

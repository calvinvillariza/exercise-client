// vitest/config's defineConfig is Vite's, plus the typed `test` block.
import { defineConfig } from "vitest/config";
import vue from "@vitejs/plugin-vue";

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  test: {
    environment: "jsdom",
    // The integration tests share ONE real server on :8686, which
    // broadcasts every save to every client. Run files one at a time so one
    // file's broadcasts don't land in another file's "next message".
    fileParallelism: false,
  },
});

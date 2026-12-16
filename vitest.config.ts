import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Node environment by default. A test file that needs the DOM opts in with a
// first-line comment: // @vitest-environment jsdom
// IndexedDB tests import "fake-indexeddb/auto" (or use the helpers in
// src/lib/storage/testing.ts).
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "scripts/**/*.test.mjs"],
    exclude: ["node_modules", "out", ".next*"],
    restoreMocks: true,
    // The cloud machines are slow; CPU-heavy engine tests need more than 5 s.
    testTimeout: 30_000,
  },
});

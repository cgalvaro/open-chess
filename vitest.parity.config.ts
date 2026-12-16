import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// The parity suite (docs/cleanroom/README.md): runs an adapter over the
// fixtures and compares it with the goldens in parity/golden. Kept out of the
// normal `npm test`; run it with `npm run parity -- <item|all>`.
process.env.TZ = "UTC";
process.env.LC_ALL = "en_US.UTF-8";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["parity/**/*.parity.test.ts"],
    exclude: ["node_modules", "out", ".next*"],
    testTimeout: 300_000,
    restoreMocks: true,
  },
});

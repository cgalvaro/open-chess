// `npm run wasm:check`: format check, clippy (warnings are errors) and the
// native tests of the Rust workspace (their TS reference data in
// rust/daro-core/tests/data is frozen since B1f removed the TS engine), then
// a fresh WebAssembly build compared byte for byte with the committed one,
// then the Node tests of the engine on the committed binary. Runs cargo inside rust/ so rust-toolchain.toml picks the toolchain.
// Needs the Rust toolchain; nothing in lint, test or build calls it.
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const rust = join(root, "rust");

const steps = [
  ["cargo", ["fmt", "--all", "--", "--check"], rust],
  [
    "cargo",
    [
      "clippy",
      "--workspace",
      "--all-targets",
      "--locked",
      "--",
      "-D",
      "warnings",
    ],
    rust,
  ],
  ["cargo", ["test", "--workspace", "--locked", "--release"], rust],
  ["node", [join(root, "scripts", "wasm", "build.mjs"), "--check"], root],
  ["npx", ["vitest", "run", "src/lib/engines/daro"], root],
];

for (const [cmd, args, cwd] of steps) {
  console.log(`\nwasm:check: ${cmd} ${args.join(" ")}`);
  try {
    execFileSync(cmd, args, { cwd, stdio: "inherit" });
  } catch (error) {
    console.error(
      error.code === "ENOENT"
        ? `wasm:check: ${cmd} not found (see rust/README.md)`
        : `wasm:check: failed at ${cmd} ${args.join(" ")}`
    );
    process.exit(1);
  }
}
console.log("\nwasm:check: all passed");

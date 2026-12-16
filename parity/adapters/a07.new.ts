// Adapter for A07 (engine registry), new implementation. Output shape follows
// parity/golden/a07.json, as described in docs/cleanroom/specs/A06.md
// section 14.5.
import {
  createEngine,
  getEngineEntry,
  isEngineSupported,
} from "../../src/lib/uci";
import { EngineName } from "../../src/types/enums";
import { installFakeWindow } from "../lib/common";

export const item = "a07";

export const sources = [
  "src/lib/uci/index.ts",
  "src/lib/uci/registry.ts",
  "src/lib/uci/support.ts",
  "src/lib/uci/engine.ts",
];

export const run = async (): Promise<unknown> => {
  const out: Record<string, unknown> = {};
  for (const name of Object.values(EngineName)) {
    const fake = installFakeWindow(() => undefined);
    try {
      const engine = await createEngine(name);
      engine.shutdown();
      out[name] = {
        engineName: engine.name,
        supported: isEngineSupported(name),
        label: getEngineEntry(name).label,
        workerUrls: [...fake.log.created],
        startupCommands: [...(fake.log.workers[0] ?? [])],
      };
    } finally {
      fake.restore();
    }
  }
  return out;
};

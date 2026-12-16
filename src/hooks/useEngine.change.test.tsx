// @vitest-environment jsdom
// Decision Q2: a change of engine name shuts the held engine down at once.
// Only one engine exists today, so the name mapping and the engine creation
// are replaced by fakes here.
import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { UciEngine } from "@/lib/uci";
import type { EngineName } from "@/types/enums";
import { useEngine } from "./useEngine";

const created = vi.hoisted(
  () => [] as { name: string; shutdown: () => void; down: boolean }[]
);

vi.mock("@/constants", () => ({ normalizeEngineName: (name: string) => name }));
vi.mock("@/lib/uci", () => ({
  isWasmSupported: () => true,
  createEngine: async (name: string) => {
    const engine = {
      name,
      down: false,
      shutdown() {
        engine.down = true;
      },
    };
    created.push(engine);
    return engine;
  },
}));

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let seen: (UciEngine | null)[] = [];

function Probe({ name }: { name: string }) {
  seen.push(useEngine(name as EngineName));
  return null;
}

const render = async (name: string) => {
  await act(async () => {
    root.render(<Probe name={name} />);
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
};

beforeEach(() => {
  created.length = 0;
  seen = [];
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
});

it("shuts the old engine down when the name changes and returns the new one", async () => {
  await render("engine_a");
  expect(seen.at(-1)?.name).toBe("engine_a");
  await render("engine_b");
  expect(created.map((e) => e.name)).toEqual(["engine_a", "engine_b"]);
  expect(created[0].down).toBe(true);
  expect(created[1].down).toBe(false);
  expect(seen.at(-1)?.name).toBe("engine_b");
  // Between the change and the new engine, the old one was never returned again.
  const names = seen.map((e) => (e ? String(e.name) : null));
  const afterChange = names.slice(names.indexOf("engine_a"));
  const firstB = afterChange.indexOf("engine_b");
  const between = afterChange.slice(0, firstB);
  expect(between.at(-1)).toBeNull();
});

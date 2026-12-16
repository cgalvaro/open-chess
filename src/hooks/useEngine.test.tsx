// @vitest-environment jsdom
import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UciEngine } from "@/lib/uci";
import { FakeEngineEnv, installFakeEngine, waitUntil } from "@/lib/uci/testing";
import { EngineName } from "@/types/enums";
import { useEngine } from "./useEngine";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let env: FakeEngineEnv;
let root: Root;
let container: HTMLDivElement;
let seen: (UciEngine | null)[] = [];

function Probe({ name }: { name: EngineName | undefined }) {
  seen.push(useEngine(name));
  return null;
}

const render = async (name: EngineName | undefined) => {
  await act(async () => {
    root.render(<Probe name={name} />);
  });
};

const settle = async () => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
};

const latest = () => seen.at(-1) ?? null;

beforeEach(() => {
  seen = [];
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  env?.restore();
  vi.unstubAllGlobals();
});

describe("useEngine", () => {
  it("returns null, then the ready engine", async () => {
    env = installFakeEngine();
    await render(EngineName.Stockfish18Lite);
    expect(seen[0]).toBeNull();
    for (let i = 0; i < 20 && !latest(); i++) await settle();
    const engine = latest();
    expect(engine?.name).toBe(EngineName.Stockfish18Lite);
    expect(engine?.getIsReady()).toBe(true);
    expect(env.workers).toHaveLength(1);
  });

  it("maps a removed engine name to the default", async () => {
    env = installFakeEngine();
    await render("stockfish_11" as EngineName);
    for (let i = 0; i < 20 && !latest(); i++) await settle();
    expect(latest()?.name).toBe(EngineName.Stockfish18Lite);
  });

  it("shuts its engine down on unmount (decision Q2)", async () => {
    env = installFakeEngine();
    await render(EngineName.Stockfish18Lite);
    for (let i = 0; i < 20 && !latest(); i++) await settle();
    const engine = latest();
    expect(engine).not.toBeNull();
    act(() => root.unmount());
    expect(engine?.getIsReady()).toBe(false);
    expect(env.workers[0].commands.at(-1)).toBe("quit");
    expect(env.workers[0].terminated).toBe(true);
    root = createRoot(container);
  });

  it("shuts a late engine down when unmounted before it was ready", async () => {
    env = installFakeEngine({ manualUci: () => true });
    await render(EngineName.Stockfish18Lite);
    await waitUntil(() => env.workers.length === 1, "the worker");
    act(() => root.unmount());
    root = createRoot(container);
    env.workers[0].answerUci();
    await waitUntil(() => env.workers[0].terminated, "the late shutdown");
    expect(env.workers[0].commands.at(-1)).toBe("quit");
    expect(seen.every((e) => e === null)).toBe(true);
  });

  it("keeps the engine when the name becomes undefined", async () => {
    env = installFakeEngine();
    await render(EngineName.Stockfish18Lite);
    for (let i = 0; i < 20 && !latest(); i++) await settle();
    const engine = latest();
    await render(undefined);
    await settle();
    expect(latest()).toBe(engine);
    expect(engine?.getIsReady()).toBe(true);
    expect(env.workers).toHaveLength(1);
  });

  it("does nothing without a name", async () => {
    env = installFakeEngine();
    await render(undefined);
    await settle();
    expect(latest()).toBeNull();
    expect(env.workers).toHaveLength(0);
  });

  it("stays null when WebAssembly is unsupported", async () => {
    env = installFakeEngine();
    vi.stubGlobal("WebAssembly", undefined);
    await render(EngineName.Stockfish18Lite);
    await settle();
    expect(latest()).toBeNull();
    expect(env.workers).toHaveLength(0);
  });
});

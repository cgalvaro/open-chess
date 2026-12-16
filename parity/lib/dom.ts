// A jsdom page, React act and a tiny renderHook for adapters that drive hooks.
import { JSDOM } from "jsdom";
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

type G = Record<string, unknown>;

export interface DomEnv {
  window: Window & typeof globalThis;
  restore: () => void;
}

/** Installs a jsdom window (document, localStorage, ...) as globals. */
export const installDom = (url = "http://parity.invalid/"): DomEnv => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url, pretendToBeVisual: true });
  const g = globalThis as unknown as G;
  const names = ["window", "document", "localStorage", "sessionStorage", "HTMLElement", "Node", "MutationObserver", "Event", "KeyboardEvent", "getComputedStyle"];
  const saved = new Map<string, { had: boolean; value: unknown }>();
  for (const n of names) {
    saved.set(n, { had: n in g, value: g[n] });
    Object.defineProperty(g, n, {
      configurable: true,
      writable: true,
      value: n === "window" ? dom.window : (dom.window as unknown as G)[n],
    });
  }
  // Node 22 has its own `navigator`; keep it, jsdom's is for the window only.
  (g as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  return {
    window: dom.window as unknown as Window & typeof globalThis,
    restore: () => {
      for (const [n, s] of saved) {
        if (s.had) Object.defineProperty(g, n, { configurable: true, writable: true, value: s.value });
        else delete g[n];
      }
      dom.window.close();
    },
  };
};

export interface HookHandle<R> {
  current: R;
  rerender: (wrapper?: (c: ReactNode) => ReactNode) => Promise<void>;
  unmount: () => Promise<void>;
}

/** Renders a hook inside a root; `current` always holds the latest result. */
export const renderHook = async <R>(
  hook: () => R,
  wrapper: (children: ReactNode) => ReactNode = (c) => c
): Promise<HookHandle<R>> => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root: Root = createRoot(container);
  const handle = { current: undefined as unknown as R } as HookHandle<R>;
  const Probe = () => {
    handle.current = hook();
    return null;
  };
  const render = async (w = wrapper) => {
    await act(async () => {
      root.render(w(createElement(Probe)) as ReactNode);
    });
  };
  await render();
  handle.rerender = (w) => render(w);
  handle.unmount = async () => {
    await act(async () => root.unmount());
    container.remove();
  };
  return handle;
};

export const flush = async (ms = 0) => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
};

export { act };

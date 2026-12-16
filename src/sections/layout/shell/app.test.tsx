// @vitest-environment jsdom
import { createRoot } from "react-dom/client";
import { act, Children, type ReactElement } from "react";
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
import { useQueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

const seen = vi.hoisted(() => ({
  clients: [] as unknown[],
  head: [] as unknown[],
}));

vi.mock("@fontsource-variable/epilogue/index.css", () => ({}));
vi.mock("@fontsource/ibm-plex-mono/400.css", () => ({}));
vi.mock("@fontsource/ibm-plex-mono/500.css", () => ({}));
vi.mock("@/theme/global.css", () => ({}));
vi.mock("@/lib/icons", () => ({}));
vi.mock("@/sections/layout", () => ({
  default: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="layout">{children}</div>
  ),
}));
vi.mock("next/head", () => ({
  default: ({ children }: { children?: React.ReactNode }) => {
    seen.head.push(
      Children.toArray(children).map((c) => {
        const el = c as ReactElement<{
          children?: unknown;
          name?: string;
          content?: string;
        }>;
        return {
          type: el.type,
          name: el.props.name,
          content: el.props.content,
          text: el.props.children,
        };
      })
    );
    return null;
  },
}));

import MyApp from "@/pages/_app";
import type { AppProps } from "next/app";

const Page = ({ label }: { label: string }) => {
  seen.clients.push(useQueryClient());
  return <p>{label}</p>;
};

let root: ReturnType<typeof createRoot> | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  seen.clients.length = 0;
  seen.head.length = 0;
});

const mount = (label: string, host: HTMLElement) => {
  root ??= createRoot(host);
  act(() =>
    root!.render(
      <MyApp
        {...({
          Component: Page,
          pageProps: { label },
          router: {},
        } as unknown as AppProps)}
      />
    )
  );
};

describe("_app", () => {
  it("keeps one query client across renders", () => {
    const host = document.createElement("div");
    mount("a", host);
    mount("b", host);
    expect(seen.clients.length).toBeGreaterThanOrEqual(2);
    expect(new Set(seen.clients).size).toBe(1);
    expect(host.textContent).toBe("b");
    expect(host.querySelector("[data-testid=layout]")).not.toBeNull();
  });

  it("declares the viewport and default title", () => {
    mount("a", document.createElement("div"));
    expect(seen.head[0]).toEqual([
      {
        type: "meta",
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
        text: undefined,
      },
      {
        type: "title",
        name: undefined,
        content: undefined,
        text: "Open Chess",
      },
    ]);
  });
});

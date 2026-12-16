// @vitest-environment jsdom
import { createRoot } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ pathname: "/", mounts: 0, unmounts: 0 }));

vi.mock("next/router", () => ({
  useRouter: () => ({ pathname: state.pathname }),
}));
vi.mock("@/theme", () => ({
  AppThemeProvider: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="theme">{children}</div>
  ),
}));
vi.mock("@/sections/appServices", async () => {
  const React = await import("react");
  return {
    default: function AppServicesMock() {
      React.useEffect(() => {
        state.mounts++;
        return () => {
          state.unmounts++;
        };
      }, []);
      return null;
    },
  };
});
vi.mock("./SideNav", () => ({
  SideNav: ({
    pathname,
    collapsed,
  }: {
    pathname: string;
    collapsed: boolean;
  }) => (
    <nav
      data-testid="side"
      data-path={pathname}
      data-collapsed={String(collapsed)}
    />
  ),
}));
vi.mock("./MobileNav", () => ({
  MobileTopBar: ({ section }: { section: string }) => (
    <header data-testid="top">{section}</header>
  ),
  MobileBottomBar: ({ pathname }: { pathname: string }) => (
    <footer data-testid="bottom">{pathname}</footer>
  ),
}));

import Layout from "./index";

let host: HTMLElement;
let root: ReturnType<typeof createRoot>;
const draw = () =>
  act(() =>
    root.render(
      <Layout>
        <p id="kid">kid</p>
      </Layout>
    )
  );

beforeEach(() => {
  state.pathname = "/";
  state.mounts = 0;
  state.unmounts = 0;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("Layout", () => {
  it("renders the children on the first render inside one main", () => {
    draw();
    expect(host.querySelectorAll("main")).toHaveLength(1);
    const main = host.querySelector("main")!;
    expect(main.id).toBe("main");
    expect(main.getAttribute("tabindex")).toBe("-1");
    expect(main.querySelector("#kid")).not.toBeNull();
    expect(
      host
        .querySelector("[data-testid=theme]")!
        .contains(host.querySelector("[data-testid=bottom]"))
    ).toBe(true);
  });

  it("puts the skip link first, pointing at #main", () => {
    draw();
    const focusable = host.querySelector(
      "a, button, [tabindex='0']"
    ) as HTMLAnchorElement;
    expect(focusable.textContent).toBe("Skip to content");
    expect(focusable.getAttribute("href")).toBe("#main");
  });

  it("flags workspaces on main and the side nav", () => {
    state.pathname = "/analysis";
    draw();
    expect(host.querySelector("main")!.dataset.workspace).toBe("true");
    expect(
      host.querySelector<HTMLElement>("[data-testid=side]")!.dataset.collapsed
    ).toBe("true");
    act(() => root.unmount());
    root = createRoot(host);
    state.pathname = "/";
    draw();
    expect(host.querySelector("main")!.dataset.workspace).toBe("false");
    expect(
      host.querySelector<HTMLElement>("[data-testid=side]")!.dataset.collapsed
    ).toBe("false");
  });

  it("mounts the services once and replaces main on navigation", () => {
    draw();
    const before = host.querySelector("main");
    state.pathname = "/play";
    draw();
    expect(host.querySelector("main")).not.toBe(before);
    expect(state.mounts).toBe(1);
    expect(state.unmounts).toBe(0);
    expect(host.querySelector("[data-testid=top]")!.textContent).not.toBe("");
  });
});

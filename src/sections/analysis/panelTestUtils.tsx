import { createStore, Provider } from "jotai";
import { ReactNode, act } from "react";
import { createRoot, type Root } from "react-dom/client";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

type Store = ReturnType<typeof createStore>;

export interface Mounted {
  container: HTMLElement;
  store: Store;
  unmount: () => Promise<void>;
}

/** Renders a component in a jotai provider on the document. */
export const mount = async (
  ui: ReactNode,
  store: Store = createStore()
): Promise<Mounted> => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root: Root = createRoot(container);
  await act(async () => {
    root.render(<Provider store={store}>{ui}</Provider>);
  });
  return {
    container,
    store,
    unmount: async () => {
      await act(async () => root.unmount());
      container.remove();
    },
  };
};

export const settle = (ms = 20) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

const IMPLICIT: Record<string, string> = {
  button: "button",
  a: "link",
  h1: "heading",
  h2: "heading",
  h3: "heading",
  section: "region",
  header: "banner",
};

const normalize = (text: string | null | undefined) =>
  (text ?? "").replace(/\s+/g, " ").trim();

/** The accessible name, the part of the algorithm these tests need. */
export const nameOf = (el: Element): string => {
  const label = el.getAttribute("aria-label");
  if (label) return normalize(label);
  const by = el.getAttribute("aria-labelledby");
  if (by) {
    return normalize(
      by
        .split(/\s+/)
        .map((id) => el.ownerDocument.getElementById(id)?.textContent)
        .join(" ")
    );
  }
  if (el instanceof HTMLInputElement && el.id) {
    const lab = el.ownerDocument.querySelector(`label[for="${el.id}"]`);
    if (lab) return normalize(lab.textContent);
  }
  const wrapping = el.closest("label");
  if (el instanceof HTMLInputElement && wrapping) {
    return normalize(wrapping.textContent);
  }
  return normalize(el.textContent);
};

const roleOf = (el: Element): string | undefined => {
  const explicit = el.getAttribute("role");
  if (explicit) return explicit;
  if (el instanceof HTMLInputElement && el.type === "checkbox") {
    return "checkbox";
  }
  if (el instanceof HTMLInputElement && el.type === "range") return "slider";
  if (el instanceof HTMLLegendElement) return "legend";
  return IMPLICIT[el.tagName.toLowerCase()];
};

/** All elements with a role (explicit or implicit) and, if given, a name. */
export const allByRole = (
  root: ParentNode,
  role: string,
  name?: string | RegExp
): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>("*")).filter((el) => {
    if (roleOf(el) !== role) return false;
    if (name === undefined) return true;
    const n = nameOf(el);
    return typeof name === "string" ? n === name : name.test(n);
  });

/** The one element with this role and name; throws when there is not one. */
export const byRole = (
  root: ParentNode,
  role: string,
  name?: string | RegExp
): HTMLElement => {
  const found = allByRole(root, role, name);
  if (found.length !== 1) {
    throw new Error(
      `Expected one ${role} named ${String(name)}, found ${found.length}`
    );
  }
  return found[0];
};

export const queryByRole = (
  root: ParentNode,
  role: string,
  name?: string | RegExp
): HTMLElement | undefined => allByRole(root, role, name)[0];

export const click = (el: Element) =>
  act(async () => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });

export const press = (key: string) =>
  act(async () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });

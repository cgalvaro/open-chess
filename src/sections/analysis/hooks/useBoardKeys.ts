import { useEffect, useRef } from "react";

const isTypingTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
};

/** A menu or listbox owns the arrow keys while it is open or focused. */
const isMenuOpen = (target: EventTarget | null) =>
  (target instanceof Element &&
    !!target.closest("[role='menu'], [role='listbox'], [role='menubar']")) ||
  !!document.querySelector("[role='menu'], [role='listbox']");

/**
 * Board navigation keys. Unlike useKeyboardShortcut from the kit, held keys
 * repeat (stepping through a game). Ignored while typing, with modifiers,
 * while a dialog is open or while a menu (the move actions) is open.
 */
export function useBoardKeys(bindings: Record<string, () => void>) {
  const ref = useRef(bindings);
  useEffect(() => {
    ref.current = bindings;
  }, [bindings]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      if (document.querySelector("[role='dialog'][aria-modal='true']")) return;
      if (isMenuOpen(e.target)) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const handler = ref.current[key];
      if (!handler) return;
      // Arrow keys would otherwise scroll the page or a list.
      e.preventDefault();
      handler();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

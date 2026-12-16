import { useEffect, useRef } from "react";
import type { PuzzlePlayer } from "./usePuzzlePlayer";

const isTyping = (target: EventTarget | null) => {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return (
    el.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) ||
    (el.getAttribute("role") === "combobox" &&
      el.getAttribute("aria-expanded") === "true") ||
    el.getAttribute("role") === "option"
  );
};

/** Elements that already act on Enter or Space themselves. */
const isActivatable = (target: EventTarget | null) => {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return (
    ["BUTTON", "A"].includes(el.tagName) ||
    ["button", "tab", "link", "menuitem", "combobox"].includes(
      el.getAttribute("role") ?? ""
    )
  );
};

/**
 * Puzzle keys: Enter or Space for the next puzzle, H for a hint, S for the
 * solution, and the arrow keys to step through the solution afterwards.
 */
export const usePuzzleKeys = (player: PuzzlePlayer) => {
  const ref = useRef(player);
  useEffect(() => {
    ref.current = player;
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTyping(e.target)) return;
      if (document.querySelector("[role='dialog'][aria-modal='true']")) return;
      const p = ref.current;
      const key = e.key.toLowerCase();
      if (p.status !== "ready") return;
      if (p.phase === "done") {
        if (key === "enter" || key === " ") {
          // A focused button or link keeps its own Enter, except Next itself.
          if (
            isActivatable(e.target) &&
            !(e.target as HTMLElement).dataset.next
          )
            return;
          if (e.repeat) return;
          e.preventDefault();
          void p.next();
        } else if (key === "arrowleft") {
          e.preventDefault();
          p.viewMove(p.shownIndex - 1);
        } else if (key === "arrowright") {
          e.preventDefault();
          p.viewMove(p.shownIndex + 1);
        }
        return;
      }
      if (e.repeat) return;
      if (key === "h") {
        e.preventDefault();
        p.hint();
      } else if (key === "s") {
        e.preventDefault();
        p.showSolution();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
};

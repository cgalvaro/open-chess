import { useEffect, useRef } from "react";
import type { LessonPlayer } from "./useLessonPlayer";

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.tagName === "INPUT" ||
    t.tagName === "TEXTAREA" ||
    t.tagName === "SELECT" ||
    t.isContentEditable);

/** A focused control handles Enter itself. */
const isControl = (t: EventTarget | null) =>
  t instanceof HTMLElement && !!t.closest("button, a, [role='button']");

/**
 * Lesson keys: Left and Right step through the moves already seen, H takes a
 * hint, Enter runs the panel's primary action (marked data-learn-primary).
 */
export const useLessonKeys = (p: LessonPlayer) => {
  const ref = useRef(p);
  useEffect(() => {
    ref.current = p;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTyping(e.target)) return;
      if (document.querySelector("[role='dialog'][aria-modal='true']")) return;
      const cur = ref.current;
      switch (e.key) {
        case "ArrowLeft":
          if (cur.phase !== "guided") return;
          e.preventDefault();
          cur.actions.back();
          return;
        case "ArrowRight":
          if (cur.phase !== "guided") return;
          e.preventDefault();
          cur.actions.forward();
          return;
        case "h":
        case "H":
          if (cur.phase !== "guided") return;
          e.preventDefault();
          cur.actions.hint();
          return;
        case "Enter": {
          if (isControl(e.target)) return;
          const primary = document.querySelector<HTMLElement>(
            "[data-learn-primary]"
          );
          if (!primary) return;
          e.preventDefault();
          primary.click();
          return;
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
};

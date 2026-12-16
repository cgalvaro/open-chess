import { styled } from "@mui/material/styles";
import { useEffect, useRef } from "react";

const Kbd = styled("kbd", {
  shouldForwardProp: (p) => p !== "tone",
})<{ tone: "default" | "onAccent" | "subtle" }>(({ tone }) => ({
  display: "inline-grid",
  placeItems: "center",
  minWidth: 18,
  height: 18,
  padding: "0 4px",
  borderRadius: "var(--radius-sm)",
  fontFamily: "var(--font-body)",
  fontSize: 11,
  fontWeight: 600,
  lineHeight: 1,
  textTransform: "none",
  ...(tone === "default" && {
    color: "var(--color-ink-2)",
    background: "var(--color-paper)",
    boxShadow: "inset 0 0 0 1px var(--color-rule)",
  }),
  ...(tone === "subtle" && {
    color: "var(--color-muted)",
    boxShadow: "inset 0 0 0 1px var(--color-rule)",
  }),
  ...(tone === "onAccent" && {
    color: "inherit",
    boxShadow:
      "inset 0 0 0 1px color-mix(in oklab, currentColor 40%, transparent)",
  }),
}));

/**
 * Screens where keyboard hints are noise: touch screens and phone widths.
 * Use it to hide sentences that only talk about keys, as KeyHint does.
 */
export const NO_KEYBOARD_MEDIA =
  "@media (hover: none), (pointer: coarse), (max-width: 599.95px)";

const Row = styled("span")({
  display: "inline-flex",
  alignItems: "center",
  gap: 3,
  marginLeft: 10,
  [NO_KEYBOARD_MEDIA]: { display: "none" },
});

export interface KeyHintProps {
  /** Keys pressed together, e.g. ["P"] or ["Shift", "N"]. */
  keys: string[];
  /** "onAccent" inside a filled (primary) button, "subtle" next to quiet text. */
  tone?: "default" | "onAccent" | "subtle";
  /** Removes the leading gap when used on its own. */
  standalone?: boolean;
}

/**
 * Visible keyboard shortcut, placed inside or next to the action it triggers.
 * Hidden on touch screens and at phone widths (NO_KEYBOARD_MEDIA).
 */
export function KeyHint({ keys, tone = "default", standalone }: KeyHintProps) {
  return (
    <Row
      style={standalone ? { marginLeft: 0 } : undefined}
      aria-label={`Shortcut: ${keys.join(" plus ")}`}
    >
      {keys.map((k) => (
        <Kbd key={k} tone={tone} aria-hidden>
          {k}
        </Kbd>
      ))}
    </Row>
  );
}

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

/**
 * Runs `handler` when a single key is pressed without modifiers, outside text
 * fields and while no dialog is open. `key` is compared case-insensitively.
 */
export function useKeyboardShortcut(
  key: string | undefined,
  handler: () => void,
  enabled = true
) {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!key || !enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      if (document.querySelector("[role='dialog'][aria-modal='true']")) return;
      if (e.key.toLowerCase() !== key.toLowerCase()) return;
      e.preventDefault();
      handlerRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [key, enabled]);
}

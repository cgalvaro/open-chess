import { useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion/viewTransition";
import { VisuallyHidden } from "./Typography";

/** What the figure shows at a moment of the count, from 0 to 1. Slows down as it lands. */
export const countAt = (from: number, to: number, progress: number): number => {
  const t = Math.min(1, Math.max(0, progress));
  return Math.round(from + (to - from) * (1 - (1 - t) ** 3));
};

const DURATION = 800;

/**
 * A whole number that runs from its last value to the new one when it
 * changes. `from` starts the first run; without it the number is simply
 * there. Screen readers only get the final value.
 */
export function CountUp({ value, from }: { value: number; from?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(from ?? value);
  useLayoutEffect(() => {
    const el = ref.current;
    const start = shown.current;
    if (!el || start === value || prefersReducedMotion()) {
      shown.current = value;
      if (el) el.textContent = String(value);
      return;
    }
    let frame = 0;
    let began: number | undefined;
    const tick = (now: number) => {
      began ??= now;
      const progress = (now - began) / DURATION;
      shown.current = countAt(start, value, progress);
      el.textContent = String(shown.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    el.textContent = String(start);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <>
      <span
        ref={ref}
        aria-hidden
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {value}
      </span>
      <VisuallyHidden>{value}</VisuallyHidden>
    </>
  );
}

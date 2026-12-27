// The way a page arrives: its blocks rise into place one after another, in
// reading order. It looks at the page as it is, so no screen has to opt in.
import { useLayoutEffect, useRef, type RefObject } from "react";
import { prefersReducedMotion } from "./viewTransition";

/** A block is a section, a card, a panel, or whatever stands beside them. */
const SURFACE = "section, [data-card], [data-panel], [data-board-frame]";
/** Blocks holding something docked to the screen must not get a transform. */
const DOCKED = "[data-docked]";
const MAX_DEPTH = 6;

export const pageBlocks = (root: Element, depth = 0): HTMLElement[] => {
  const el = root as HTMLElement;
  if (depth > 0 && root.matches(SURFACE)) return [el];
  const children = Array.from(root.children);
  const split =
    depth < MAX_DEPTH &&
    children.length > 0 &&
    (depth === 0 || children.length === 1 || !!root.querySelector(SURFACE));
  return split ? children.flatMap((c) => pageBlocks(c, depth + 1)) : [el];
};

/** Later blocks wait a little longer, up to a limit so nobody waits. */
export const enterDelay = (top: number, left: number, height: number) =>
  Math.round(
    Math.min(260, Math.max(0, (top / Math.max(1, height)) * 220 + left / 30))
  );

/** Plays the arrival when `key` changes; the very first page is left alone. */
export const usePageEnter = (
  ref: RefObject<HTMLElement | null>,
  key: string
): void => {
  const last = useRef(key);
  useLayoutEffect(() => {
    if (last.current === key) return;
    last.current = key;
    const root = ref.current;
    if (!root?.animate || prefersReducedMotion()) return;
    const height = window.innerHeight;
    const blocks = pageBlocks(root)
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.height > 0 && box.top < height);
    for (const { el, box } of blocks) {
      const docked = el.matches(DOCKED) || !!el.querySelector(DOCKED);
      el.animate(
        docked
          ? { opacity: [0, 1] }
          : { opacity: [0, 1], translate: ["0 18px", "0 0"] },
        {
          duration: 520,
          delay: enterDelay(box.top, box.left, height),
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          fill: "backwards",
        }
      );
    }
  }, [key, ref]);
};

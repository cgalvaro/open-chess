import { RefObject, useLayoutEffect, useState } from "react";

export interface AvailableSize {
  width: number;
  height: number;
}

/**
 * Content-box size of an element, kept current with a ResizeObserver.
 * Returns zeros until the first measurement (before the first paint on the
 * client). Sub-pixel jitter is ignored so layouts do not oscillate.
 */
export function useAvailableSize(
  ref: RefObject<HTMLElement | null>
): AvailableSize {
  const [size, setSize] = useState<AvailableSize>({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = (width: number, height: number) => {
      setSize((prev) =>
        Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1
          ? prev
          : { width, height }
      );
    };

    const rect = el.getBoundingClientRect();
    update(el.clientWidth || rect.width, el.clientHeight || rect.height);

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      update(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}

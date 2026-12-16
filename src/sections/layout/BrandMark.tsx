/**
 * The Open Chess mark: four board squares in the house green and cream. Drawn
 * inline with token colours, so it follows the mode.
 */
export function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden
      focusable="false"
      style={{ flex: "none", display: "block" }}
    >
      <rect width="24" height="24" rx="6" fill="var(--color-accent)" />
      <rect
        x="5"
        y="5"
        width="7"
        height="7"
        rx="1"
        fill="var(--color-accent-ink)"
      />
      <rect
        x="12"
        y="12"
        width="7"
        height="7"
        rx="1"
        fill="var(--color-accent-ink)"
      />
      <rect
        x="12"
        y="5"
        width="7"
        height="7"
        rx="1"
        fill="var(--color-accent-ink)"
        opacity="0.35"
      />
      <rect
        x="5"
        y="12"
        width="7"
        height="7"
        rx="1"
        fill="var(--color-accent-ink)"
        opacity="0.35"
      />
    </svg>
  );
}

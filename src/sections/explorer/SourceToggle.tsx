import { styled } from "@mui/material/styles";
import { KeyboardEvent, useRef } from "react";
import type { Source } from "./PositionMoves";

const OPTIONS: { value: Source; label: string }[] = [
  { value: "masters", label: "Masters" },
  { value: "mine", label: "My games" },
];

const Track = styled("div")({
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 4,
  padding: 4,
  borderRadius: "var(--radius-control)",
  background: "var(--color-inset)",
});

const Option = styled("button")({
  minHeight: 44,
  padding: "0 var(--space-sm)",
  border: "none",
  borderRadius: "calc(var(--radius-control) - 3px)",
  background: "transparent",
  color: "var(--color-ink-2)",
  font: "inherit",
  fontSize: "var(--text-md)",
  fontWeight: 600,
  cursor: "pointer",
  transition:
    "background-color var(--dur-micro) var(--ease-out), transform var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover": { background: "var(--color-paper-3)" },
  },
  "&[aria-checked='true']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
    boxShadow: "0 var(--edge-press) 0 0 var(--color-accent-soft-edge)",
  },
  "&:active": { transform: "translateY(1px)" },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: 1,
  },
  "@media (prefers-reduced-motion: reduce)": {
    transition: "none",
    "&:active": { transform: "none" },
  },
});

/** Where the moves come from: the masters database or the owner's own games. */
export function SourceToggle({
  value,
  onChange,
  label = "Source of games",
}: {
  value: Source;
  onChange: (value: Source) => void;
  label?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + OPTIONS.length) % OPTIONS.length;
    onChange(OPTIONS[next].value);
    refs.current[next]?.focus();
  };
  return (
    <Track role="radiogroup" aria-label={label}>
      {OPTIONS.map((option, i) => (
        <Option
          key={option.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          tabIndex={value === option.value ? 0 : -1}
          onClick={() => onChange(option.value)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {option.label}
        </Option>
      ))}
    </Track>
  );
}

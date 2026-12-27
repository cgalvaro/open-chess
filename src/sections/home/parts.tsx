import { styled } from "@mui/material/styles";
import { ReactNode } from "react";
import { BlockState } from "./hooks";

const Bars = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-xs)",
  "& i": {
    display: "block",
    height: 52,
    borderRadius: "var(--radius-control)",
    background: "var(--color-paper-2)",
  },
});

/** Quiet placeholder rows while a block reads its data. */
export function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <Bars aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <i key={i} />
      ))}
    </Bars>
  );
}

const Note = styled("p")({
  margin: 0,
  fontSize: "var(--text-sm)",
  lineHeight: 1.5,
  color: "var(--color-ink-2)",
  maxWidth: "52ch",
});

/** One sentence when a block could not read its data. */
export function BlockError({ what }: { what: string }) {
  return (
    <Note role="alert">
      {what} could not be read on this device. Reload the page to try again.
    </Note>
  );
}

/** Renders the right face of a block state. */
export function Block<T>({
  state,
  skeleton,
  what,
  children,
}: {
  state: BlockState<T>;
  skeleton: ReactNode;
  what: string;
  children: (data: T) => ReactNode;
}) {
  if (state.status === "loading") return <div aria-busy>{skeleton}</div>;
  if (state.status === "error") return <BlockError what={what} />;
  return <>{children(state.data)}</>;
}

/** The icon that leads a plan row; a check once it is done. */
export const IconStep = styled("span")({
  display: "inline-grid",
  // On the left edge of the row, in the width a bot's mark takes.
  placeItems: "center start",
  width: 40,
  height: 40,
  color: "var(--color-ink-2)",
  "[data-state='due'] &, [data-state='going'] &, [data-state='done'] &": {
    color: "var(--color-accent)",
  },
});

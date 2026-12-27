import { styled } from "@mui/material/styles";
import { useState } from "react";
import { Section } from "@/components/ui";
import type { Profile } from "@/lib/insights";

const FILES = "abcdefgh";
const squareName = (i: number) => `${FILES[i % 8]}${Math.floor(i / 8) + 1}`;

/** Eight ranks from the top, a1 at the bottom left like the owner's White side. */
const ORDER = Array.from({ length: 64 }, (_, i) => {
  const rank = 7 - Math.floor(i / 8);
  return rank * 8 + (i % 8);
});

const Board = styled("div")({
  display: "grid",
  gridTemplateColumns: "repeat(8, minmax(0, 1fr))",
  aspectRatio: "1",
  maxWidth: 380,
  border: "1px solid var(--color-rule)",
  "& i": {
    position: "relative",
    display: "block",
    background: "var(--color-paper)",
  },
  "& i.dark": { background: "var(--color-paper-3)" },
  // One hue, stronger where more was lost. Drawn over the square's own shade.
  "& i::after": {
    content: '""',
    position: "absolute",
    inset: 0,
    background: "var(--q-mistake)",
    opacity: "var(--heat)",
  },
  "& i:hover::after": { boxShadow: "inset 0 0 0 2px var(--color-ink)" },
});

const Said = styled("p")({
  margin: "var(--space-sm) 0 0",
  minHeight: "3em",
  fontSize: "var(--text-md)",
  lineHeight: 1.5,
  color: "var(--color-ink-2)",
  fontVariantNumeric: "tabular-nums",
});

/** Where on the board the owner's bad moves land. */
export function Heat({ profile }: { profile: Profile }) {
  const [over, setOver] = useState<number>();
  const { squares } = profile;
  const total = squares.reduce((a, b) => a + b, 0);
  const most = Math.max(...squares);
  if (!total) return null;
  const top = squares
    .map((lost, i) => ({ lost, i }))
    .filter((s) => s.lost > 0)
    .sort((a, b) => b.lost - a.lost)
    .slice(0, 3)
    .map((s) => squareName(s.i));
  const sentence =
    top.length === 1
      ? `Your costly moves land on ${top[0]}.`
      : `Your costliest moves land on ${top.slice(0, -1).join(", ")} and ${top.at(-1)}.`;
  return (
    <Section title="Where on the board">
      <Board
        role="img"
        aria-label={sentence}
        onPointerLeave={() => setOver(undefined)}
      >
        {ORDER.map((i) => (
          <i
            key={i}
            className={(i + Math.floor(i / 8)) % 2 === 0 ? "dark" : undefined}
            style={
              {
                "--heat": squares[i] ? 0.14 + 0.8 * (squares[i] / most) : 0,
              } as React.CSSProperties
            }
            onPointerEnter={() => setOver(i)}
          />
        ))}
      </Board>
      <Said>
        {over === undefined
          ? sentence
          : `${squareName(over)}: ${
              squares[over]
                ? `${Math.max(1, Math.round((squares[over] / total) * 100))}% of what you lose`
                : "nothing lost here"
            }.`}
      </Said>
    </Section>
  );
}

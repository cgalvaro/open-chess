import { styled } from "@mui/material/styles";
import { KeyboardEvent, useEffect, useRef } from "react";
import { assetPath } from "@/lib/assetPath";
import { squareToXY, Orientation } from "./geometry";

export type PromotionPiece = "q" | "r" | "b" | "n";

const OPTIONS: { piece: PromotionPiece; name: string }[] = [
  { piece: "q", name: "queen" },
  { piece: "n", name: "knight" },
  { piece: "r", name: "rook" },
  { piece: "b", name: "bishop" },
];

const Scrim = styled("div")({
  position: "absolute",
  inset: 0,
  zIndex: 20,
  background: "var(--color-scrim)",
  borderRadius: "var(--board-radius)",
});

/* A floating column of four pieces: the one place on the board with a shadow. */
const Column = styled("div")({
  position: "absolute",
  zIndex: 21,
  display: "flex",
  flexDirection: "column",
  gap: 2,
  padding: 3,
  background: "var(--color-paper)",
  borderRadius: "var(--radius-card)",
  boxShadow: "var(--shadow-card)",
});

const Option = styled("button")({
  display: "grid",
  placeItems: "center",
  padding: 0,
  border: 0,
  borderRadius: "var(--radius-control)",
  background: "transparent",
  cursor: "pointer",
  transition:
    "background-color var(--dur-micro) var(--ease-out), transform var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover": { background: "var(--color-accent-soft)" },
  },
  "&:active": {
    background: "var(--color-accent-soft)",
    transform: "scale(0.96)",
  },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: -2,
  },
  "@media (prefers-reduced-motion: reduce)": {
    "&:active": { transform: "none" },
  },
  "& img": { display: "block", pointerEvents: "none" },
});

interface Props {
  /** Board size in px. */
  size: number;
  orientation: Orientation;
  /** Promotion square. */
  to: string;
  color: "w" | "b";
  pieceSet: string;
  onSelect: (piece: PromotionPiece) => void;
  onCancel: () => void;
}

/**
 * The promotion choice: four pieces in a column on the promotion file, from
 * the board edge inward, over a scrim. Keyboard: arrows move, Enter picks,
 * Escape cancels; the queen has focus first.
 */
export default function PromotionPicker({
  size,
  orientation,
  to,
  color,
  pieceSet,
  onSelect,
  onCancel,
}: Props) {
  const sq = size / 8;
  const [x, y] = squareToXY(to, orientation);
  const fromTop = y === 0;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    refs.current[0]?.focus({ preventScroll: true });
  }, []);

  const options = fromTop ? OPTIONS : [...OPTIONS].reverse();

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onCancel();
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    e.stopPropagation();
    const current = refs.current.findIndex(
      (el) => el === document.activeElement
    );
    const order = fromTop ? 1 : -1;
    const step = (e.key === "ArrowDown" ? 1 : -1) * order;
    const next = (current + step + OPTIONS.length) % OPTIONS.length;
    refs.current[next]?.focus({ preventScroll: true });
  };

  return (
    <>
      <Scrim aria-hidden onClick={onCancel} />
      <Column
        role="dialog"
        aria-label="Promote the pawn"
        onKeyDown={onKeyDown}
        style={{
          left: x * sq - 3,
          top: fromTop ? -3 : undefined,
          bottom: fromTop ? undefined : -3,
          width: sq + 6,
        }}
      >
        {options.map(({ piece, name }) => {
          const index = OPTIONS.findIndex((o) => o.piece === piece);
          return (
            <Option
              key={piece}
              type="button"
              ref={(el) => {
                refs.current[index] = el;
              }}
              aria-label={`Promote to ${name}`}
              data-piece={`${color}${piece.toUpperCase()}`}
              onClick={() => onSelect(piece)}
              style={{ width: sq, height: sq }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetPath(
                  `/piece/${pieceSet}/${color}${piece.toUpperCase()}.svg`
                )}
                alt=""
                width={Math.round(sq * 0.86)}
                height={Math.round(sq * 0.86)}
                draggable={false}
              />
            </Option>
          );
        })}
      </Column>
    </>
  );
}

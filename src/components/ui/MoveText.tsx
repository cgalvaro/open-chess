import { styled } from "@mui/material/styles";
import { useAtomValue } from "jotai";
import { ComponentPropsWithoutRef, memo } from "react";
import { assetPath } from "@/lib/assetPath";
import { NotationStyle, notationStyleAtom } from "@/theme/notation";
import { board } from "@/theme/tokens";
import { parseSan, PIECE_NAMES } from "./san";

const Root = styled("span")({
  whiteSpace: "nowrap",
  fontVariantNumeric: "tabular-nums lining-nums",
  // The figurine is sized to the text: about a cap height and a bit, sat on the baseline.
  "& .fig": {
    display: "inline-block",
    width: "1.12em",
    height: "1.12em",
    margin: "0 0.01em 0 -0.08em",
    verticalAlign: "-0.22em",
    userSelect: "none",
  },
  // On dark paper a pure black body vanishes and only a rim would show, so the
  // piece read as hollow (the print sign of White). Lift the black body to a
  // dark grey that still sits well below the white piece, then draw a crisp
  // light rim so the shape holds on dark and on green or tinted surfaces:
  // White reads light and solid, Black dark with a clear edge.
  '[data-theme="dark"] &[data-side="b"] .fig': {
    filter:
      "invert(0.4) drop-shadow(0 0 0.4px var(--color-ink)) drop-shadow(0 0 0.4px var(--color-ink)) drop-shadow(0 0 1px var(--figurine-halo)) drop-shadow(0 0 1px var(--figurine-halo))",
  },
});

/* Copyable, speakable letter behind every figurine. */
const Letter = styled("span")({
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});

export interface MoveTextProps
  extends Omit<ComponentPropsWithoutRef<"span">, "children"> {
  /** The move in SAN, e.g. "Nbxd7+" or "exd8=Q#". */
  san: string;
  /** Side that played the move: picks the white or black figurine. */
  side: "w" | "b";
  /** Overrides the stored notation setting. */
  notation?: NotationStyle;
}

function MoveTextImpl({ san, side, notation, ...rest }: MoveTextProps) {
  const stored = useAtomValue(notationStyleAtom);
  const style = notation ?? stored;
  if (style === "letters") {
    return (
      <Root data-side={side} {...rest}>
        {san}
      </Root>
    );
  }
  const { parts } = parseSan(san);
  return (
    <Root data-side={side} {...rest}>
      {parts.map((p, i) =>
        p.kind === "text" ? (
          p.text
        ) : (
          <span key={i}>
            {/* eslint-disable-next-line @next/next/no-img-element -- static export, a tiny local SVG */}
            <img
              className="fig"
              src={assetPath(
                `/piece/${board.figurineSet}/${side}${p.piece}.svg`
              )}
              alt=""
              aria-hidden
              draggable={false}
              title={PIECE_NAMES[p.piece]}
            />
            <Letter>{p.piece}</Letter>
          </span>
        )
      )}
    </Root>
  );
}

/**
 * One move in SAN with figurine notation: K, Q, R, B and N become a small
 * piece of the moving side, pawns have none, promotions show the new piece,
 * castling and check marks stay text. The letter stays in the DOM for copy
 * and screen readers. Follows the notation setting (figurines or letters).
 */
export const MoveText = memo(MoveTextImpl);

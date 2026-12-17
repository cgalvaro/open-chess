import { styled } from "@mui/material/styles";
import { Fragment, useMemo } from "react";
import { MoveText } from "@/components/ui";
import { splitMoveText } from "@/lib/lessons/textMoves";

export interface MoveProseProps {
  text: string;
  /** Position the text talks about, to pick the side of each piece move. */
  fen?: string;
  /** Side used when the position does not tell. */
  fallback?: "w" | "b";
}

/* A figurine keeps a thin ring in the text colour, so a black piece stays
 * readable on the dark cards and a white one on the light ones. */
const Prose = styled("span")({
  "& img": {
    filter:
      "drop-shadow(0 0 0.9px var(--color-ink)) drop-shadow(0 0 0.9px var(--color-ink))",
  },
});

/** Lesson prose with every move in it drawn through MoveText (figurines). */
export function MoveProse({ text, fen, fallback = "w" }: MoveProseProps) {
  const parts = useMemo(
    () => splitMoveText(text, { fen, fallback }),
    [text, fen, fallback]
  );
  return (
    <Prose>
      {parts.map((p, i) =>
        p.kind === "text" ? (
          <Fragment key={i}>{p.text}</Fragment>
        ) : (
          <Fragment key={i}>
            {p.number}
            <MoveText san={p.san} side={p.side} />
          </Fragment>
        )
      )}
    </Prose>
  );
}

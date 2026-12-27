import { QualityBadge } from "@/components/ui";
import type { MoveQuality } from "@/theme/tokens";
import { arrowGeometry, badgePosition, Orientation } from "./geometry";
import type { BoardArrow, BoardArrowKind, Square } from "./types";

export const ARROW_COLOR: Record<BoardArrowKind, string> = {
  best: "var(--arrow-best)",
  idea: "var(--arrow-idea)",
  alternative: "var(--arrow-alt)",
  bad: "var(--arrow-bad)",
};

interface Props {
  size: number;
  orientation: Orientation;
  arrows: BoardArrow[];
  badges: { square: Square; quality: MoveQuality }[];
}

/**
 * Arrows and quality badges drawn above the pieces. It sits outside the
 * board's hue filter, ignores the pointer and is hidden from assistive tech
 * (the badges are announced by the move list and the review headline).
 */
export default function BoardOverlay({
  size,
  orientation,
  arrows,
  badges,
}: Props) {
  if (!arrows.length && !badges.length) return null;
  const badgeSize = Math.round((size / 8) * 0.38);

  return (
    <div
      aria-hidden
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 10,
      }}
    >
      {arrows.length > 0 && (
        <svg
          viewBox="0 0 8 8"
          width={size}
          height={size}
          style={{ position: "absolute", inset: 0, overflow: "visible" }}
        >
          {arrows.map((arrow) => {
            const g = arrowGeometry(arrow.from, arrow.to, orientation);
            if (!g) return null;
            const color = arrow.color ?? ARROW_COLOR[arrow.kind ?? "idea"];
            return (
              <g
                key={`${arrow.from}${arrow.to}${arrow.kind ?? ""}`}
                className="oc-arrow"
                style={{ opacity: "var(--arrow-opacity)" }}
              >
                <line
                  pathLength={1}
                  x1={g.x1}
                  y1={g.y1}
                  x2={g.x2}
                  y2={g.y2}
                  style={{ stroke: color }}
                  strokeWidth={0.17}
                  strokeLinecap="butt"
                />
                <polygon points={g.head} style={{ fill: color }} />
              </g>
            );
          })}
        </svg>
      )}

      {badges.map(({ square, quality }) => {
        const { left, top } = badgePosition(
          square,
          orientation,
          size,
          badgeSize
        );
        return (
          <span
            key={`${square}-${quality}`}
            className="oc-pop oc-land"
            style={{ position: "absolute", left, top, lineHeight: 0 }}
          >
            <QualityBadge quality={quality} size={badgeSize} ring />
          </span>
        );
      })}
    </div>
  );
}

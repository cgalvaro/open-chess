import {
  ILLO,
  Piece,
  PieceKind,
  STROKE,
} from "@/components/ui/illustrations/parts";
import type { CourseGroup } from "@/lib/lessons";

/* A chess glyph on a coloured square for a course. Each course gets its own
 * combination of piece, colour and side, picked from its id, so the cards can
 * be told apart at a glance; the group still decides the family of pieces.
 * Drawn with the spot-illustration parts, so it follows light and dark.
 * Decorative: the course name always sits beside it. */

const PIECES: Record<CourseGroup, PieceKind[]> = {
  openings: ["pawn", "bishop", "knight", "rook", "king"],
  principles: ["king", "pawn"],
  tactics: ["knight", "bishop", "rook"],
  middlegame: ["bishop", "knight"],
  endgames: ["rook", "king", "pawn"],
};

const TONES = [
  { bg: ILLO.sky, side: "white" },
  { bg: ILLO.gold, side: "black" },
  { bg: ILLO.green, side: "white" },
  { bg: ILLO.cream, side: "black" },
  { bg: ILLO.ink, side: "white" },
] as const;

const hash = (id: string) => {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
};

export function CourseBadge({
  group,
  courseId,
  size = 64,
}: {
  group: CourseGroup;
  courseId: string;
  size?: number;
}) {
  const h = hash(courseId);
  const pieces = PIECES[group];
  const kind = pieces[h % pieces.length];
  const tone = TONES[Math.floor(h / 7) % TONES.length];
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden
      focusable="false"
      style={{ flex: "none", display: "block" }}
    >
      <rect
        x={1.5}
        y={1.5}
        width={61}
        height={61}
        rx={16}
        strokeWidth={STROKE / 2}
        style={{ fill: tone.bg, stroke: ILLO.line }}
      />
      <Piece kind={kind} x={16.5} y={9} s={0.78} side={tone.side} />
    </svg>
  );
}

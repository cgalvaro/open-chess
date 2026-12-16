import {
  Board,
  Ground,
  ILLO,
  Line,
  Piece,
  Solid,
  Spot,
  rect,
  sparkle,
  star,
} from "./parts";

/*
 * The scenes. Each is drawn on a 160 by 160 grid around the round spot, with
 * one subject, at most two supporting marks and a ground shadow. They read
 * from 64 to 160 px.
 */

/** Puzzles: a white knight on a small board, a spark of the winning idea. */
export function PuzzlesScene() {
  return (
    <>
      <Spot />
      <Ground cx={80} cy={146} rx={46} />
      <Board x={38} y={78} n={4} cell={21} />
      <Piece kind="knight" x={58} y={34} s={1.15} />
      <Solid d="M120 18l-12 20h9l-5 16 14-21h-9l5-15z" tone="gold" depth={3} />
      <Solid d={sparkle(34, 50, 10)} tone="gold" depth={2} />
      <Solid d={sparkle(132, 70, 6)} tone="sky" depth={2} />
    </>
  );
}

/** Play: a pawn climbing a stair of squares to a flag. */
export function PlayScene() {
  return (
    <>
      <Spot />
      <Ground cx={84} cy={146} rx={60} />
      <Solid d={rect(22, 112, 40, 30, 4)} tone="cream" depth={5} />
      <Solid d={rect(62, 88, 40, 54, 4)} tone="green" depth={5} />
      <Solid d={rect(102, 64, 40, 78, 4)} tone="cream" depth={5} />
      <Line d="M122 64V20" width={4} />
      <Solid d="M124 20h22l-6 9 6 9h-22z" tone="gold" depth={3} />
      <Piece kind="pawn" x={26} y={64} s={0.78} />
      <Line d="M70 104h24M70 116h24" width={3} color={ILLO.greenEdge} />
      <Solid d={sparkle(48, 40, 7)} tone="gold" depth={2} />
    </>
  );
}

/** Learn: an open book with a king standing behind it. */
export function LearnScene() {
  return (
    <>
      <Spot />
      <Ground cx={80} cy={148} rx={58} />
      <Piece kind="king" x={60} y={30} s={1.05} side="black" />
      <Solid
        d="M18 102c20-9 42-9 62 2v38c-20-11-42-11-62-2z"
        tone="cream"
        depth={6}
      />
      <Solid
        d="M80 104c20-11 42-11 62-2v38c-20-9-42-9-62 2z"
        tone="cream"
        depth={6}
      />
      <Line d="M30 112c12-4 26-4 38 1M30 122c12-4 26-4 38 1" width={2.5} />
      <Line d="M92 113c12-5 26-5 38-1M92 123c12-5 26-5 38-1" width={2.5} />
      <Solid d={sparkle(120, 42, 9)} tone="gold" depth={2} />
      <Solid d={sparkle(36, 60, 6)} tone="sky" depth={2} />
    </>
  );
}

/** Review: a board under a lens, the best move starred. */
export function ReviewScene() {
  return (
    <>
      <Spot />
      <Ground cx={78} cy={146} rx={52} />
      <Board x={24} y={70} n={3} cell={22} />
      <Piece kind="pawn" x={47} y={66} s={0.5} side="black" />
      <Solid d="M112 102l26 26-9 9-26-26z" tone="ink" depth={3} />
      <Solid
        d="M100 52a28 28 0 1 1 0 56a28 28 0 1 1 0-56z"
        tone="cream"
        depth={5}
      />
      <circle cx={100} cy={80} r={18} style={{ fill: ILLO.sky }} />
      <Line d="M100 62a18 18 0 1 1 0 36a18 18 0 1 1 0-36z" width={3} />
      <Line d="M91 72c3-3 7-4 11-3" width={3} color={ILLO.cream} />
      <Solid d={star(124, 34, 16)} tone="green" depth={3} />
    </>
  );
}

/** Games: a stack of score sheets, the top one stamped with a win. */
export function GamesScene() {
  return (
    <>
      <Spot />
      <Ground cx={78} cy={146} rx={56} />
      <Solid d={rect(40, 30, 70, 92, 8)} tone="cream" depth={4} />
      <Solid d={rect(32, 40, 70, 92, 8)} tone="cream" depth={4} />
      <Solid d={rect(24, 50, 70, 92, 8)} tone="cream" depth={5} />
      <Solid d={rect(34, 62, 20, 20, 4)} tone="green" depth={3} />
      <Line d="M44 66v12M38 72h12" width={3} color={ILLO.cream} />
      <Line d="M62 68h22M62 78h16M36 96h46M36 108h46M36 120h30" width={3} />
      <Piece kind="rook" x={104} y={78} s={0.9} side="black" />
    </>
  );
}

/** Explorer: a path of squares that branches like an opening tree. */
export function ExplorerScene() {
  return (
    <>
      <Spot />
      <Ground cx={84} cy={146} rx={56} />
      <Line
        d="M40 118L80 80M40 118L84 128M80 80L124 48M80 80L126 96"
        width={7}
      />
      <Line
        d="M40 118L80 80M40 118L84 128M80 80L124 48M80 80L126 96"
        width={3}
        color={ILLO.creamEdge}
      />
      <Solid d={rect(26, 104, 28, 28, 6)} tone="green" depth={4} />
      <Solid d={rect(66, 66, 28, 28, 6)} tone="cream" depth={4} />
      <Solid d={rect(70, 114, 28, 28, 6)} tone="sky" depth={4} />
      <Solid d={rect(110, 34, 28, 28, 6)} tone="gold" depth={4} />
      <Solid d={rect(112, 82, 28, 28, 6)} tone="cream" depth={4} />
      <Piece kind="pawn" x={30} y={66} s={0.68} />
    </>
  );
}

/** No games yet: an empty board, a lone pawn waiting, a plus to add one. */
export function EmptyGamesScene() {
  return (
    <>
      <Spot />
      <Ground cx={80} cy={146} rx={50} />
      <Board x={36} y={72} n={4} cell={22} />
      <Piece kind="pawn" x={44} y={52} s={0.72} />
      <Solid
        d="M124 30a16 16 0 1 1 0 32a16 16 0 1 1 0-32z"
        tone="green"
        depth={4}
      />
      <Line d="M124 38v16M116 46h16" width={4} color={ILLO.cream} />
    </>
  );
}

/** Offline: a cloud crossed out, the rook holding the fort on this device. */
export function OfflineScene() {
  return (
    <>
      <Spot />
      <Ground cx={86} cy={146} rx={52} />
      <Solid
        d="M44 88c-12 0-20-8-20-18s8-18 20-18c3-14 15-22 28-22 14 0 25 9 28 22 12 0 22 8 22 19s-9 17-21 17z"
        tone="sky"
        depth={5}
      />
      <Line d="M30 28L98 88" width={10} />
      <Line d="M30 28L98 88" width={4} color={ILLO.cream} />
      <Piece kind="rook" x={100} y={84} s={0.95} />
    </>
  );
}

/** All done: a trophy with a star, a little confetti. */
export function AllDoneScene() {
  return (
    <>
      <Spot />
      <Ground cx={80} cy={146} rx={44} />
      <Line d="M50 50H36c0 18 8 28 20 30M110 50h14c0 18-8 28-20 30" width={9} />
      <Line
        d="M50 50H36c0 18 8 28 20 30M110 50h14c0 18-8 28-20 30"
        width={4}
        color={ILLO.gold}
      />
      <Solid d={rect(72, 94, 16, 20, 2)} tone="gold" depth={0} />
      <Solid
        d="M48 32h64v24c0 24-14 40-32 40S48 80 48 56z"
        tone="gold"
        depth={5}
      />
      <Solid d={star(80, 58, 14)} tone="cream" depth={2} />
      <Solid d={rect(52, 112, 56, 24, 5)} tone="ink" depth={5} />
      <Line d="M68 124h24" width={3} color={ILLO.gold} />
      <Solid d={rect(24, 34, 10, 10, 2)} tone="green" depth={2} />
      <Solid d={rect(128, 26, 9, 9, 2)} tone="sky" depth={2} />
      <Solid d={sparkle(134, 84, 7)} tone="green" depth={2} />
      <Solid d={sparkle(26, 92, 6)} tone="sky" depth={2} />
    </>
  );
}

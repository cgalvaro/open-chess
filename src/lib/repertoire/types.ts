import { DEFAULT_POSITION } from "chess.js";
import { positionKey } from "@/lib/explorer/key";
import { COLLECTIONS, defineCollection } from "@/lib/storage/collections";

/**
 * The opening repertoire: what the owner plays as White and as Black. One
 * small mutable record per move, so two devices that edit different moves
 * never collide. Positions are explorer position keys, so transpositions are
 * one position. See docs/REPERTOIRE.md.
 */

export type Side = "w" | "b";

export const START_KEY = positionKey(DEFAULT_POSITION);

export interface RepertoireMove {
  v: 1;
  /** Whose repertoire the move belongs to, not who plays it. */
  side: Side;
  /** Position before the move (positionKey). */
  key: string;
  uci: string;
  addedAt: string;
  /**
   * Own moves only: when the owner chose this as the move to play here. The
   * latest choice at a position is the main move, the others are set aside.
   */
  mainAt?: string;
  /** The owner's own words about the move. */
  note?: string;
}

export const NOTE_MAX = 500;

export const moveId = (side: Side, key: string, uci: string): string =>
  `${side}:${key}:${uci}`;

/** The side to move in a position key. */
export const turnOf = (key: string): Side =>
  key.split(" ")[1] === "b" ? "b" : "w";

/** A FEN chess.js can load; the move counters are not part of a position. */
export const fenOfKey = (key: string): string => `${key} 0 1`;

export const isRepertoireMove = (data: unknown): data is RepertoireMove => {
  const d = data as Partial<RepertoireMove> | null;
  return (
    !!d &&
    (d.side === "w" || d.side === "b") &&
    typeof d.key === "string" &&
    typeof d.uci === "string" &&
    typeof d.addedAt === "string"
  );
};

export const repertoireMoves = defineCollection<RepertoireMove>(
  COLLECTIONS.repertoire
);

export const sideWord = (side: Side): "White" | "Black" =>
  side === "w" ? "White" : "Black";

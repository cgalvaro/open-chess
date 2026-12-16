import { atomWithStorage } from "jotai/utils";

/**
 * How moves are written everywhere in the app: "figurine" draws the piece as a
 * small icon (Nf3 shows a knight), "letters" keeps plain SAN. Stored like the
 * other appearance choices (jotai atomWithStorage, this browser only).
 */
export type NotationStyle = "figurine" | "letters";

export const NOTATION_STORAGE_KEY = "notation-style";
export const DEFAULT_NOTATION: NotationStyle = "figurine";

export const notationStyleAtom = atomWithStorage<NotationStyle>(
  NOTATION_STORAGE_KEY,
  DEFAULT_NOTATION
);

export const NOTATION_LABELS: Record<NotationStyle, string> = {
  figurine: "Figurines",
  letters: "Letters",
};

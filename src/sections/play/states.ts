import { Chess } from "chess.js";
import { atom } from "jotai";

/** The position of the game against a bot. */
export const gameAtom = atom(new Chess());

/** uid of the game whose end card was put away ("View the board"). */
export const endCardDismissedAtom = atom<string | null>(null);

/** The board is turned to show the other side at the bottom ("Flip board"). */
export const flippedAtom = atom(false);

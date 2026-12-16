import { Chess } from "chess.js";
import { atom } from "jotai";

/** The position of the game against a bot. */
export const gameAtom = atom(new Chess());

/** uid of the game whose end card was put away ("View the board"). */
export const endCardDismissedAtom = atom<string | null>(null);

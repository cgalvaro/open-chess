import { Chess } from "chess.js";
import { atom } from "jotai";

/** The position of the game against a bot. */
export const gameAtom = atom(new Chess());

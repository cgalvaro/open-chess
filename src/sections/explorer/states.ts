import { atom } from "jotai";
import { Chess } from "chess.js";

/** The explorer board's game. It always stands on the current path. */
export const explorerGameAtom = atom(new Chess());

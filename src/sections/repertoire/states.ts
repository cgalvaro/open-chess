import { atom } from "jotai";
import { Chess } from "chess.js";

/** The builder's board. It always stands on the path in the address. */
export const builderGameAtom = atom(new Chess());

/** The training board. */
export const trainerGameAtom = atom(new Chess());

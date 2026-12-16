import { atom } from "jotai";
import { Chess } from "chess.js";

/** The position on the lesson board. Replaced, never mutated. */
export const lessonGameAtom = atom(new Chess());

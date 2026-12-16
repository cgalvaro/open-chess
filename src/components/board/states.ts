import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { normalizePieceSet, type PieceSet } from "@/constants";
import { board } from "@/theme/tokens";

const storedPieceSetAtom = atomWithStorage<string>("pieceSet", board.pieceSet);

/** The piece set in use; a stored name that no longer exists reads as the house set. */
export const pieceSetAtom = atom(
  (get) => normalizePieceSet(get(storedPieceSetAtom)),
  (_get, set, next: PieceSet) => set(storedPieceSetAtom, next)
);

export const boardHueAtom = atomWithStorage("boardHue", 0);

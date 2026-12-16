// A compact built-in opening book and per-bot repertoires.
//
// Each line is a mainstream sequence in SAN with a popularity weight. A bot
// plays from the book while the game still follows one of its lines, picking
// among matching lines by weight times its repertoire preference, so its
// openings vary from game to game but stay recognisable. A richer moves
// database (src/lib/explorer) can replace getBookMove later without changing
// the bots.

import { Chess } from "chess.js";
import type { Rng } from "@/lib/rng";
import { toUci } from "./position";

export interface BookLine {
  id: string;
  name: string;
  /** Moves in SAN from the start position. */
  san: string;
  /** Relative popularity among club players. */
  weight: number;
}

export const BOOK_LINES: readonly BookLine[] = [
  // 1.e4 e5
  {
    id: "italian",
    name: "Italian Game",
    san: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O",
    weight: 10,
  },
  {
    id: "italian-two-knights",
    name: "Two Knights Defence",
    san: "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6",
    weight: 6,
  },
  {
    id: "fried-liver",
    name: "Two Knights, Ng5 attack",
    san: "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6",
    weight: 3,
  },
  {
    id: "ruy-lopez",
    name: "Ruy Lopez",
    san: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6",
    weight: 9,
  },
  {
    id: "ruy-berlin",
    name: "Ruy Lopez, Berlin",
    san: "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6",
    weight: 4,
  },
  {
    id: "scotch",
    name: "Scotch Game",
    san: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7",
    weight: 5,
  },
  {
    id: "four-knights",
    name: "Four Knights Game",
    san: "e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6",
    weight: 4,
  },
  {
    id: "petrov",
    name: "Petrov Defence",
    san: "e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6",
    weight: 3,
  },
  {
    id: "philidor",
    name: "Philidor Defence",
    san: "e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 O-O O-O",
    weight: 3,
  },
  {
    id: "kings-gambit",
    name: "King's Gambit",
    san: "e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6",
    weight: 2,
  },
  {
    id: "vienna",
    name: "Vienna Game",
    san: "e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7",
    weight: 3,
  },
  {
    id: "wayward-queen",
    name: "Wayward Queen Attack",
    san: "e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Ne2 Bg7",
    weight: 1,
  },
  {
    id: "scholars-try",
    name: "Queen and bishop attack on f7",
    san: "e4 e5 Bc4 Nc6 Qf3 Nf6 Ne2 Bc5 c3 O-O d3 d6",
    weight: 1,
  },
  // Sicilian
  {
    id: "najdorf",
    name: "Sicilian, Najdorf",
    san: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6",
    weight: 6,
  },
  {
    id: "dragon",
    name: "Sicilian, Dragon",
    san: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6",
    weight: 4,
  },
  {
    id: "sicilian-classical",
    name: "Sicilian, open with Nc6",
    san: "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6",
    weight: 4,
  },
  {
    id: "alapin",
    name: "Sicilian, Alapin",
    san: "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6",
    weight: 4,
  },
  {
    id: "closed-sicilian",
    name: "Closed Sicilian",
    san: "e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 Be3 e6",
    weight: 3,
  },
  // French, Caro-Kann, others against 1.e4
  {
    id: "french-advance",
    name: "French, Advance",
    san: "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Be2 cxd4 cxd4",
    weight: 4,
  },
  {
    id: "french-winawer",
    name: "French, Winawer",
    san: "e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7",
    weight: 3,
  },
  {
    id: "caro-classical",
    name: "Caro-Kann, Classical",
    san: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7",
    weight: 4,
  },
  {
    id: "caro-advance",
    name: "Caro-Kann, Advance",
    san: "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3",
    weight: 3,
  },
  {
    id: "scandinavian",
    name: "Scandinavian Defence",
    san: "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5",
    weight: 3,
  },
  {
    id: "pirc",
    name: "Pirc Defence",
    san: "e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6",
    weight: 2,
  },
  {
    id: "alekhine",
    name: "Alekhine Defence",
    san: "e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O Be7",
    weight: 1,
  },
  // 1.d4
  {
    id: "qgd",
    name: "Queen's Gambit Declined",
    san: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6",
    weight: 7,
  },
  {
    id: "qga",
    name: "Queen's Gambit Accepted",
    san: "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6",
    weight: 4,
  },
  {
    id: "slav",
    name: "Slav Defence",
    san: "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4",
    weight: 5,
  },
  {
    id: "london",
    name: "London System",
    san: "d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O",
    weight: 6,
  },
  {
    id: "london-nf6",
    name: "London System against Nf6",
    san: "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 c5",
    weight: 4,
  },
  {
    id: "kings-indian",
    name: "King's Indian Defence",
    san: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6",
    weight: 5,
  },
  {
    id: "nimzo",
    name: "Nimzo-Indian Defence",
    san: "d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O",
    weight: 4,
  },
  {
    id: "queens-indian",
    name: "Queen's Indian Defence",
    san: "d4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7 O-O O-O",
    weight: 3,
  },
  {
    id: "grunfeld",
    name: "Grunfeld Defence",
    san: "d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5",
    weight: 3,
  },
  {
    id: "dutch",
    name: "Dutch Defence",
    san: "d4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6",
    weight: 2,
  },
  // Flank openings
  {
    id: "english",
    name: "English Opening",
    san: "c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6",
    weight: 4,
  },
  {
    id: "english-symmetrical",
    name: "English, Symmetrical",
    san: "c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 e6 O-O Nge7",
    weight: 2,
  },
  {
    id: "reti",
    name: "Reti Opening",
    san: "Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7 d3 O-O Nbd2 c5",
    weight: 3,
  },
];

export interface Repertoire {
  /** Lines this bot plays as White, by id, with a preference weight. */
  white?: Record<string, number>;
  /** Lines this bot plays as Black, by id, with a preference weight. */
  black?: Record<string, number>;
  /**
   * Weight given to book lines outside the repertoire once the opponent has
   * left it (0 means switch to the engine instead). Default 0.25.
   */
  otherLines?: number;
}

interface CompiledLine extends BookLine {
  uci: string[];
}

let compiled: CompiledLine[] | undefined;

/** The book lines as UCI, converted once with chess.js. */
export const compiledBook = (): CompiledLine[] => {
  if (!compiled) {
    compiled = BOOK_LINES.map((line) => {
      const chess = new Chess();
      const uci = line.san.split(" ").map((san) => toUci(chess.move(san)));
      return { ...line, uci };
    });
  }
  return compiled;
};

export const bookLineIds = (): string[] => BOOK_LINES.map((l) => l.id);

export interface BookCandidate {
  uci: string;
  weight: number;
  lines: string[];
}

/**
 * Book moves available after history (UCI from the start position), with
 * weights for the side to move under a repertoire. Empty when out of book.
 */
export const bookCandidates = (
  history: readonly string[],
  repertoire: Repertoire = {}
): BookCandidate[] => {
  const ply = history.length;
  const side = ply % 2 === 0 ? "white" : "black";
  const prefs = repertoire[side] ?? {};
  const hasPrefs = Object.keys(prefs).length > 0;
  const other = repertoire.otherLines ?? 0.25;
  const byMove = new Map<string, BookCandidate>();
  for (const line of compiledBook()) {
    if (line.uci.length <= ply) continue;
    let matches = true;
    for (let i = 0; i < ply; i++) {
      if (line.uci[i] !== history[i]) {
        matches = false;
        break;
      }
    }
    if (!matches) continue;
    const pref = prefs[line.id];
    const weight = line.weight * (pref ?? (hasPrefs ? other : 1));
    if (weight <= 0) continue;
    const uci = line.uci[ply];
    const entry = byMove.get(uci) ?? { uci, weight: 0, lines: [] };
    entry.weight += weight;
    entry.lines.push(line.id);
    byMove.set(uci, entry);
  }
  return [...byMove.values()].sort(
    (a, b) => b.weight - a.weight || (a.uci < b.uci ? -1 : 1)
  );
};

/** One book move sampled by weight, or null when out of book. */
export const getBookMove = (
  history: readonly string[],
  repertoire: Repertoire | undefined,
  rng: Rng
): string | null => {
  const candidates = bookCandidates(history, repertoire);
  const total = candidates.reduce((s, c) => s + c.weight, 0);
  if (total <= 0) return null;
  let r = rng() * total;
  for (const c of candidates) {
    r -= c.weight;
    if (r < 0) return c.uci;
  }
  return candidates[candidates.length - 1].uci;
};

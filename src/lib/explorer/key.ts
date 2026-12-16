// Position keys and chunk addressing. Shared by the build script and the
// browser, so both sides always agree on where a position lives.

/** cyrb53: a fast 53 bit string hash. */
export const cyrb53 = (text: string, seed = 0): number => {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
};

const FILES = "abcdefgh";

/**
 * True when a pawn of the side to move stands next to the en passant target,
 * so an en passant capture is at least pseudo legal. chess.js only writes the
 * en passant square in that case; other tools write it after every double
 * push. Dropping it otherwise makes both spellings produce the same key.
 */
const epIsCapturable = (board: string, side: string, ep: string): boolean => {
  const file = FILES.indexOf(ep[0]);
  const rank = Number(ep[1]);
  if (file < 0 || (rank !== 3 && rank !== 6)) return false;
  // The capturing pawn stands on rank 5 (white to move) or rank 4 (black).
  const pawnRank = side === "w" ? 5 : 4;
  const rows = board.split("/");
  const row = rows[8 - pawnRank];
  if (!row) return false;
  const squares: string[] = [];
  for (const ch of row) {
    if (ch >= "1" && ch <= "8")
      for (let i = 0; i < Number(ch); i++) squares.push("");
    else squares.push(ch);
  }
  const pawn = side === "w" ? "P" : "p";
  return squares[file - 1] === pawn || squares[file + 1] === pawn;
};

/**
 * Position key: the first four FEN fields (placement, side to move, castling
 * rights, en passant square). Move counters are dropped. A FEN with fewer than
 * four fields is padded with the usual defaults.
 */
export const positionKey = (fen: string): string => {
  const parts = fen.trim().split(/\s+/);
  const board = parts[0];
  const side = parts[1] ?? "w";
  const castling = parts[2] ?? "-";
  let ep = parts[3] ?? "-";
  if (ep !== "-" && !epIsCapturable(board, side, ep)) ep = "-";
  return `${board} ${side} ${castling} ${ep}`;
};

/** Short id of a position inside a chunk (11 or 12 base 36 characters). */
export const positionId = (key: string): string => cyrb53(key, 1).toString(36);

/** Chunk number of a position for a chunk count of 2^bits. */
export const chunkNumber = (key: string, bits: number): number =>
  cyrb53(key, 0) % 2 ** bits;

/** File name stem of a chunk, a fixed width lowercase hex string. */
export const chunkName = (chunk: number, bits: number): string =>
  chunk.toString(16).padStart(Math.max(1, Math.ceil(bits / 4)), "0");

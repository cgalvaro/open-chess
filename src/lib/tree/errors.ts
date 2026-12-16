/** Base class for every error thrown by the move tree library. */
export class TreeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TreeError";
  }
}

/** A move that is not legal in the given position, or that cannot be read. */
export class IllegalMoveError extends TreeError {
  readonly fen: string;
  readonly move: string;

  constructor(fen: string, move: string) {
    super(`Illegal move "${move}" in position ${fen}`);
    this.name = "IllegalMoveError";
    this.fen = fen;
    this.move = move;
  }
}

/** A node id that does not exist in the tree. */
export class NodeNotFoundError extends TreeError {
  readonly nodeId: string;

  constructor(nodeId: string) {
    super(`Node not found: ${nodeId}`);
    this.name = "NodeNotFoundError";
    this.nodeId = nodeId;
  }
}

/** A FEN that chess.js refuses. */
export class InvalidFenError extends TreeError {
  readonly fen: string;

  constructor(fen: string, reason?: string) {
    super(`Invalid FEN "${fen}"${reason ? `: ${reason}` : ""}`);
    this.name = "InvalidFenError";
    this.fen = fen;
  }
}

/** PGN text that cannot be parsed. offset is the character index in the input. */
export class PgnParseError extends TreeError {
  readonly offset: number;

  constructor(message: string, offset: number) {
    super(`PGN parse error at ${offset}: ${message}`);
    this.name = "PgnParseError";
    this.offset = offset;
  }
}

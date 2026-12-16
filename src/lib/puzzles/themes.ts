/**
 * Human readable names and descriptions for every Lichess puzzle theme key.
 * Descriptions follow the wording of the Lichess theme pages, shortened.
 */

export type ThemeGroup =
  | "motif"
  | "mate"
  | "goal"
  | "phase"
  | "length"
  | "origin";

export interface ThemeInfo {
  name: string;
  description: string;
  group: ThemeGroup;
}

export const PUZZLE_THEMES: Readonly<Record<string, ThemeInfo>> = {
  advancedPawn: {
    name: "Advanced pawn",
    group: "motif",
    description:
      "A pawn deep in the opponent's side of the board is the key to the tactic, often close to promoting.",
  },
  advantage: {
    name: "Advantage",
    group: "goal",
    description: "Seize your chance to get a decisive advantage.",
  },
  anastasiaMate: {
    name: "Anastasia's mate",
    group: "mate",
    description:
      "A knight and a rook or queen trap the enemy king between the edge of the board and one of its own pieces.",
  },
  arabianMate: {
    name: "Arabian mate",
    group: "mate",
    description:
      "A knight and a rook trap the enemy king on a corner of the board.",
  },
  attackingF2F7: {
    name: "Attacking f2 or f7",
    group: "motif",
    description:
      "An attack focused on the f2 or f7 pawn, as in the Fried Liver Attack.",
  },
  attraction: {
    name: "Attraction",
    group: "motif",
    description:
      "An exchange or sacrifice that drags an enemy piece onto a square where it can be exploited.",
  },
  backRankMate: {
    name: "Back rank mate",
    group: "mate",
    description:
      "Checkmate the king on its home rank, where it is blocked in by its own pieces.",
  },
  balestraMate: {
    name: "Balestra mate",
    group: "mate",
    description:
      "A bishop gives checkmate while a queen blocks the king's escape squares.",
  },
  bishopEndgame: {
    name: "Bishop endgame",
    group: "phase",
    description: "An endgame with only bishops and pawns.",
  },
  blindSwineMate: {
    name: "Blind swine mate",
    group: "mate",
    description:
      "Two rooks team up to mate the king inside a small area of 2 by 2 squares.",
  },
  bodenMate: {
    name: "Boden's mate",
    group: "mate",
    description:
      "Two attacking bishops on criss-crossing diagonals give mate to a king hemmed in by its own pieces.",
  },
  capturingDefender: {
    name: "Capturing the defender",
    group: "motif",
    description:
      "Remove a piece that defends another one, then take the piece it was guarding.",
  },
  castling: {
    name: "Castling",
    group: "motif",
    description: "Bring the king to safety and put the rook into play.",
  },
  clearance: {
    name: "Clearance",
    group: "motif",
    description:
      "A move, often with tempo, that frees a square, file or diagonal for a follow-up idea.",
  },
  collinearMove: {
    name: "Collinear move",
    group: "motif",
    description:
      "Two enemy pieces face each other on a line, and one slides along that line without capturing.",
  },
  cornerMate: {
    name: "Corner mate",
    group: "mate",
    description: "Trap the king in a corner with a rook or queen and a knight.",
  },
  crushing: {
    name: "Crushing",
    group: "goal",
    description: "Spot the opponent's blunder to obtain a crushing advantage.",
  },
  defensiveMove: {
    name: "Defensive move",
    group: "goal",
    description:
      "A precise move or sequence that is needed to avoid losing material or another advantage.",
  },
  deflection: {
    name: "Deflection",
    group: "motif",
    description:
      "A move that distracts an enemy piece from a duty it has, such as guarding a key square.",
  },
  discoveredAttack: {
    name: "Discovered attack",
    group: "motif",
    description:
      "Move a piece that was blocking a line and unleash an attack by the piece behind it.",
  },
  discoveredCheck: {
    name: "Discovered check",
    group: "motif",
    description:
      "Move a piece out of the way of a friendly piece that then gives check.",
  },
  doubleBishopMate: {
    name: "Double bishop mate",
    group: "mate",
    description:
      "Two bishops on adjacent diagonals give checkmate to a king trapped by its own pieces.",
  },
  doubleCheck: {
    name: "Double check",
    group: "motif",
    description: "Check with two pieces at once, so the king must move.",
  },
  dovetailMate: {
    name: "Dovetail mate",
    group: "mate",
    description:
      "A queen mates the king next to it, and the king's only two escape squares are blocked by its own pieces.",
  },
  enPassant: {
    name: "En passant",
    group: "motif",
    description:
      "A pawn captures an enemy pawn that has just advanced two squares, as if it had moved one.",
  },
  endgame: {
    name: "Endgame",
    group: "phase",
    description: "A tactic during the last phase of the game.",
  },
  epauletteMate: {
    name: "Epaulette mate",
    group: "mate",
    description:
      "A king in check has two neighbouring escape squares blocked by other pieces.",
  },
  equality: {
    name: "Equality",
    group: "goal",
    description:
      "Come back from a losing position and secure a draw or a balanced position.",
  },
  exposedKing: {
    name: "Exposed king",
    group: "motif",
    description:
      "A tactic around a king with few defenders, often leading to checkmate.",
  },
  fork: {
    name: "Fork",
    group: "motif",
    description:
      "A move where one piece attacks two or more enemy pieces at once.",
  },
  hangingPiece: {
    name: "Hanging piece",
    group: "motif",
    description:
      "An opponent piece is undefended or insufficiently defended and free to take.",
  },
  hookMate: {
    name: "Hook mate",
    group: "mate",
    description:
      "Checkmate with a rook, a knight and a pawn, where an enemy pawn blocks the king's escape.",
  },
  interference: {
    name: "Interference",
    group: "motif",
    description:
      "Move a piece between two enemy pieces so that one or both are left undefended.",
  },
  intermezzo: {
    name: "Intermezzo",
    group: "motif",
    description:
      "Instead of the expected move, first play another move that poses an immediate threat.",
  },
  kingsideAttack: {
    name: "Kingside attack",
    group: "motif",
    description:
      "An attack on the opponent's king after they castled on the kingside.",
  },
  killBoxMate: {
    name: "Kill box mate",
    group: "mate",
    description:
      "A rook next to the king is protected by a queen, and the two cover all the king's escape squares.",
  },
  knightEndgame: {
    name: "Knight endgame",
    group: "phase",
    description: "An endgame with only knights and pawns.",
  },
  long: {
    name: "Long puzzle",
    group: "length",
    description: "Three moves to win.",
  },
  master: {
    name: "Master games",
    group: "origin",
    description: "Puzzles from games played by titled players.",
  },
  masterVsMaster: {
    name: "Master vs master games",
    group: "origin",
    description: "Puzzles from games between two titled players.",
  },
  mate: {
    name: "Checkmate",
    group: "mate",
    description: "Win the game with a checkmate.",
  },
  mateIn1: {
    name: "Mate in 1",
    group: "mate",
    description: "Deliver checkmate in one move.",
  },
  mateIn2: {
    name: "Mate in 2",
    group: "mate",
    description: "Deliver checkmate in two moves.",
  },
  mateIn3: {
    name: "Mate in 3",
    group: "mate",
    description: "Deliver checkmate in three moves.",
  },
  mateIn4: {
    name: "Mate in 4",
    group: "mate",
    description: "Deliver checkmate in four moves.",
  },
  mateIn5: {
    name: "Mate in 5 or more",
    group: "mate",
    description: "Figure out a long sequence that ends in checkmate.",
  },
  middlegame: {
    name: "Middlegame",
    group: "phase",
    description: "A tactic during the second phase of the game.",
  },
  mix: {
    name: "Mixed",
    group: "origin",
    description: "A mix of several themes.",
  },
  morphysMate: {
    name: "Morphy's mate",
    group: "mate",
    description:
      "A bishop gives checkmate while a rook helps to box the king in.",
  },
  oneMove: {
    name: "One-move puzzle",
    group: "length",
    description: "A puzzle that is only one move long.",
  },
  opening: {
    name: "Opening",
    group: "phase",
    description: "A tactic during the first phase of the game.",
  },
  operaMate: {
    name: "Opera mate",
    group: "mate",
    description: "A rook checks the king, and a bishop defends the rook.",
  },
  pawnEndgame: {
    name: "Pawn endgame",
    group: "phase",
    description: "An endgame with only pawns.",
  },
  pillsburysMate: {
    name: "Pillsbury's mate",
    group: "mate",
    description:
      "A rook gives checkmate while a bishop helps to box the king in.",
  },
  pin: {
    name: "Pin",
    group: "motif",
    description:
      "A piece cannot move without exposing a more valuable piece behind it to capture.",
  },
  promotion: {
    name: "Promotion",
    group: "motif",
    description: "Promote a pawn to a queen or another piece.",
  },
  queenEndgame: {
    name: "Queen endgame",
    group: "phase",
    description: "An endgame with only queens and pawns.",
  },
  queenRookEndgame: {
    name: "Queen and rook endgame",
    group: "phase",
    description: "An endgame with only queens, rooks and pawns.",
  },
  queensideAttack: {
    name: "Queenside attack",
    group: "motif",
    description:
      "An attack on the opponent's king after they castled on the queenside.",
  },
  quietMove: {
    name: "Quiet move",
    group: "motif",
    description:
      "A move that makes no check or capture, yet sets up an unavoidable threat.",
  },
  rookEndgame: {
    name: "Rook endgame",
    group: "phase",
    description: "An endgame with only rooks and pawns.",
  },
  sacrifice: {
    name: "Sacrifice",
    group: "motif",
    description:
      "Give up material in the short term to gain an advantage after a forced sequence.",
  },
  short: {
    name: "Short puzzle",
    group: "length",
    description: "Two moves to win.",
  },
  skewer: {
    name: "Skewer",
    group: "motif",
    description:
      "A valuable piece is attacked and must move, which exposes a less valuable piece behind it.",
  },
  smotheredMate: {
    name: "Smothered mate",
    group: "mate",
    description:
      "A knight checkmates a king that is surrounded by its own pieces.",
  },
  superGM: {
    name: "Super GM games",
    group: "origin",
    description: "Puzzles from games played by the best players in the world.",
  },
  swallowstailMate: {
    name: "Swallow's tail mate",
    group: "mate",
    description:
      "A queen checks the king from directly in front, and its own two pieces block the squares on either side.",
  },
  trappedPiece: {
    name: "Trapped piece",
    group: "motif",
    description: "A piece cannot escape capture because its moves are limited.",
  },
  triangleMate: {
    name: "Triangle mate",
    group: "mate",
    description:
      "A queen and a rook on the same line, one square apart, form a triangle with the king and give mate.",
  },
  underPromotion: {
    name: "Underpromotion",
    group: "motif",
    description: "Promote to a knight, bishop or rook instead of a queen.",
  },
  veryLong: {
    name: "Very long puzzle",
    group: "length",
    description: "Four moves or more to win.",
  },
  vukovicMate: {
    name: "Vukovic mate",
    group: "mate",
    description:
      "A rook gives mate supported by another piece, while a knight covers the king's escape squares.",
  },
  xRayAttack: {
    name: "X-ray attack",
    group: "motif",
    description: "A piece attacks or defends a square through an enemy piece.",
  },
  zugzwang: {
    name: "Zugzwang",
    group: "motif",
    description:
      "The opponent has to move and every legal move makes their position worse.",
  },
};

/** Splits a camelCase key into words as a fallback name. */
const fallbackName = (key: string): string => {
  const words = key.replace(/([a-z])([A-Z0-9])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const themeName = (key: string): string =>
  PUZZLE_THEMES[key]?.name ?? fallbackName(key);

export const themeDescription = (key: string): string =>
  PUZZLE_THEMES[key]?.description ?? "";

export const themeGroup = (key: string): ThemeGroup | undefined =>
  PUZZLE_THEMES[key]?.group;

/** "Sicilian_Defense_Najdorf_Variation" becomes "Sicilian Defense Najdorf Variation". */
export const openingTagName = (tag: string): string => tag.replace(/_/g, " ");

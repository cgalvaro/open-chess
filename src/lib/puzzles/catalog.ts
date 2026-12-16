/**
 * What the owner can choose to train: themes in a few readable groups and the
 * common openings as families (one family can cover several Lichess tags).
 */

export interface ThemeGroupDef {
  id: "mates" | "tactics" | "endgames" | "phases";
  label: string;
  /** Theme keys, most useful for an improving player first. */
  themes: readonly string[];
}

export const TRAINING_THEME_GROUPS: readonly ThemeGroupDef[] = [
  {
    id: "mates",
    label: "Checkmates",
    themes: [
      "mateIn1",
      "mateIn2",
      "mateIn3",
      "mate",
      "backRankMate",
      "smotheredMate",
      "anastasiaMate",
      "arabianMate",
      "bodenMate",
      "cornerMate",
      "doubleBishopMate",
      "dovetailMate",
      "epauletteMate",
      "hookMate",
      "killBoxMate",
      "morphysMate",
      "operaMate",
      "pillsburysMate",
      "swallowstailMate",
      "triangleMate",
      "vukovicMate",
      "balestraMate",
      "blindSwineMate",
    ],
  },
  {
    id: "tactics",
    label: "Tactics",
    themes: [
      "hangingPiece",
      "fork",
      "pin",
      "skewer",
      "discoveredAttack",
      "discoveredCheck",
      "doubleCheck",
      "trappedPiece",
      "capturingDefender",
      "deflection",
      "attraction",
      "sacrifice",
      "attackingF2F7",
      "exposedKing",
      "kingsideAttack",
      "queensideAttack",
      "advancedPawn",
      "promotion",
      "underPromotion",
      "intermezzo",
      "quietMove",
      "defensiveMove",
      "clearance",
      "interference",
      "xRayAttack",
      "collinearMove",
      "zugzwang",
      "enPassant",
      "castling",
    ],
  },
  {
    id: "endgames",
    label: "Endgames",
    themes: [
      "pawnEndgame",
      "rookEndgame",
      "bishopEndgame",
      "knightEndgame",
      "queenEndgame",
      "queenRookEndgame",
    ],
  },
  {
    id: "phases",
    label: "Game phase",
    themes: ["opening", "middlegame", "endgame"],
  },
];

/** Every theme that can be trained on its own. */
export const TRAINING_THEMES: ReadonlySet<string> = new Set(
  TRAINING_THEME_GROUPS.flatMap((g) => g.themes)
);

/** A few themes to offer first, the bread and butter of beginner games. */
export const SUGGESTED_THEMES: readonly string[] = [
  "mateIn1",
  "mateIn2",
  "hangingPiece",
  "fork",
  "pin",
  "backRankMate",
];

/**
 * Themes worth showing as tags on a puzzle: the lengths ("short", "long"),
 * goals ("crushing", "advantage") and sources ("master") say little to the
 * owner, so they are left out.
 */
export const isDisplayTheme = (key: string): boolean =>
  TRAINING_THEMES.has(key);

export interface OpeningFamily {
  key: string;
  name: string;
  /** Lichess opening tags that belong to the family. */
  tags: readonly string[];
  group: "e4e5" | "e4" | "d4" | "other";
}

export const OPENING_GROUP_LABEL: Readonly<
  Record<OpeningFamily["group"], string>
> = {
  e4e5: "After 1.e4 e5",
  e4: "Against 1.e4",
  d4: "1.d4 openings",
  other: "Other first moves",
};

export const OPENING_FAMILIES: readonly OpeningFamily[] = [
  {
    key: "italian",
    name: "Italian Game",
    tags: ["Italian_Game"],
    group: "e4e5",
  },
  { key: "ruy-lopez", name: "Ruy Lopez", tags: ["Ruy_Lopez"], group: "e4e5" },
  { key: "scotch", name: "Scotch Game", tags: ["Scotch_Game"], group: "e4e5" },
  {
    key: "four-knights",
    name: "Four Knights Game",
    tags: ["Four_Knights_Game"],
    group: "e4e5",
  },
  {
    key: "petrov",
    name: "Petrov's Defense",
    tags: ["Petrovs_Defense", "Russian_Game"],
    group: "e4e5",
  },
  {
    key: "philidor",
    name: "Philidor Defense",
    tags: ["Philidor_Defense"],
    group: "e4e5",
  },
  { key: "vienna", name: "Vienna Game", tags: ["Vienna_Game"], group: "e4e5" },
  {
    key: "bishops-opening",
    name: "Bishop's Opening",
    tags: ["Bishops_Opening"],
    group: "e4e5",
  },
  {
    key: "kings-gambit",
    name: "King's Gambit",
    tags: ["Kings_Gambit", "Kings_Gambit_Accepted", "Kings_Gambit_Declined"],
    group: "e4e5",
  },
  {
    key: "sicilian",
    name: "Sicilian Defense",
    tags: ["Sicilian_Defense"],
    group: "e4",
  },
  {
    key: "french",
    name: "French Defense",
    tags: ["French_Defense"],
    group: "e4",
  },
  {
    key: "caro-kann",
    name: "Caro-Kann Defense",
    tags: ["Caro-Kann_Defense"],
    group: "e4",
  },
  {
    key: "scandinavian",
    name: "Scandinavian Defense",
    tags: ["Scandinavian_Defense"],
    group: "e4",
  },
  {
    key: "pirc-modern",
    name: "Pirc and Modern Defense",
    tags: ["Pirc_Defense", "Modern_Defense"],
    group: "e4",
  },
  {
    key: "alekhine",
    name: "Alekhine Defense",
    tags: ["Alekhine_Defense"],
    group: "e4",
  },
  {
    key: "queens-gambit",
    name: "Queen's Gambit",
    tags: ["Queens_Gambit", "Queens_Gambit_Accepted", "Queens_Gambit_Declined"],
    group: "d4",
  },
  { key: "slav", name: "Slav Defense", tags: ["Slav_Defense"], group: "d4" },
  {
    key: "london",
    name: "London System",
    tags: ["London_System", "Queens_Pawn_Game_London_System"],
    group: "d4",
  },
  {
    key: "queens-pawn",
    name: "Queen's Pawn Game",
    tags: ["Queens_Pawn_Game"],
    group: "d4",
  },
  {
    key: "kings-indian",
    name: "King's Indian Defense",
    tags: ["Kings_Indian_Defense"],
    group: "d4",
  },
  {
    key: "nimzo-indian",
    name: "Nimzo-Indian Defense",
    tags: ["Nimzo-Indian_Defense"],
    group: "d4",
  },
  { key: "dutch", name: "Dutch Defense", tags: ["Dutch_Defense"], group: "d4" },
  {
    key: "english",
    name: "English Opening",
    tags: ["English_Opening"],
    group: "other",
  },
];

export const openingFamily = (key: string | undefined) =>
  key ? OPENING_FAMILIES.find((f) => f.key === key) : undefined;

import type { StarterRecipe } from "./growStarter";

/** What each starter is. Everything not pinned is the most played master move. */
export const RECIPES: Record<string, StarterRecipe> = {
  italian: {
    side: "w",
    pins: [
      "e4 e5 Nf3 Nc6 Bc4",
      "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2",
      "e4 e6 d4",
      "e4 c6 d4",
    ],
    minReach: 0.015,
    minShare: 0.12,
    alwaysReach: 0.03,
    maxMoves: 8,
  },
  "queens-gambit": {
    side: "w",
    pins: ["d4 d5 c4", "d4 Nf6 c4"],
    minReach: 0.015,
    minShare: 0.12,
    alwaysReach: 0.03,
    maxMoves: 8,
  },
  "caro-qgd": {
    side: "b",
    pins: ["e4 c6", "d4 d5 c4 e6", "c4 e6", "Nf3 d5"],
    minReach: 0.015,
    minShare: 0.12,
    alwaysReach: 0.03,
    maxMoves: 8,
  },
  "open-games-slav": {
    side: "b",
    pins: ["e4 e5", "d4 d5 c4 c6", "d4 d5 Nf3 Nf6 c4 c6", "c4 c6", "Nf3 d5"],
    minReach: 0.015,
    minShare: 0.12,
    alwaysReach: 0.03,
    maxMoves: 8,
  },
};

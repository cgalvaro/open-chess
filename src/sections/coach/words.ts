// The coach's voice: what each habit is called, what it looks like and the
// one thing to do about it. Plain words, one idea each.
import type { Habit, HabitId, Profile } from "@/lib/insights";
import { themeName } from "@/lib/puzzles/themes";

interface HabitWords {
  /** In the list. */
  name: string;
  /** Over the photograph, said to the owner. */
  headline: string;
  /** What to do at the board. */
  advice: string;
  /** Puzzle theme when the errors do not point to one. */
  theme?: string;
}

export const HABITS: Record<HabitId, HabitWords> = {
  hanging: {
    name: "Pieces left where they can be taken",
    headline: "You leave pieces where they can be taken",
    advice:
      "Before you let go of a piece, count who attacks its square and who defends it. Then look at what it was guarding.",
    theme: "hangingPiece",
  },
  allowedTactics: {
    name: "Tactics you allowed",
    headline: "You walk into your opponent's tactics",
    advice:
      "Choose your move, then find every check and capture it gives your opponent. If one of them hurts, choose again.",
  },
  missedTactics: {
    name: "Tactics you missed",
    headline: "You miss tactics that win material",
    advice:
      "On every move look at checks first, then captures, then threats. Most of what you missed starts with one of them.",
  },
  freeMaterial: {
    name: "Free pieces you left",
    headline: "You leave free pieces on the board",
    advice:
      "When your opponent moves, ask what the move stopped defending. Take the free piece before going back to your plan.",
    theme: "hangingPiece",
  },
  allowedMate: {
    name: "Mates you allowed",
    headline: "Checkmate catches you by surprise",
    advice:
      "Look at the squares around your king whenever a queen or rook can reach them. Give the king a way out early.",
    theme: "mateIn2",
  },
  missedMate: {
    name: "Mates you missed",
    headline: "You let checkmates go",
    advice:
      "When the enemy king has few squares, stop and look at every check, even the ones that give up a piece.",
    theme: "mateIn2",
  },
  quiet: {
    name: "Quiet moves",
    headline: "Your quiet moves cost you the most",
    advice:
      "Nothing is lost at once here: the position gets a little worse. Open the game and compare your move with the engine's.",
  },
};

/** The puzzles that train a habit. */
export const themeOf = (habit: Habit): string | undefined =>
  habit.id === "quiet" ? undefined : (habit.theme ?? HABITS[habit.id].theme);

export const trainLabel = (theme: string) =>
  `Practise: ${themeName(theme).toLowerCase()}`;

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

export const percent = (share: number) => `${Math.round(share * 100)}%`;

export const habitFacts = (h: Habit) =>
  `${plural(h.count, "time")} in ${plural(h.games, "game")}`;

/** Errors per hundred moves, or undefined when too few moves say anything. */
export const errorRate = (t: { moves: number; errors: number }) =>
  t.moves >= 20 ? (t.errors / t.moves) * 100 : undefined;

/** "Most errors come in the endgame": only when one stands clearly out. */
export const standsOut = <K extends string>(
  rows: { key: K; rate?: number }[]
): K | undefined => {
  const known = rows
    .filter((r): r is { key: K; rate: number } => r.rate !== undefined)
    .sort((a, b) => b.rate - a.rate);
  if (known.length < 2) return undefined;
  return known[0].rate >= 1.4 * known[1].rate && known[0].rate >= 3
    ? known[0].key
    : undefined;
};

export const conversionText = ({ winning }: Pick<Profile, "winning">) =>
  winning.won === winning.games
    ? `You won all ${winning.games} games where you were clearly ahead.`
    : `You were clearly ahead in ${plural(winning.games, "game")} and won ${winning.won}.`;

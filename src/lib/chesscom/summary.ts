import { requestJson, statsUrl } from "./client";
import { ChessComClientOptions, ChessComTimeClass } from "./types";

type ClassRatings = Partial<Record<ChessComTimeClass, number>>;

export interface ChessComAccountSummary {
  /** Current rating per time class, only for classes the account has played. */
  ratings: ClassRatings;
  /** Best rating per time class. */
  best: ClassRatings;
  /** Games won, lost and drawn per time class (all time). */
  record: Partial<
    Record<ChessComTimeClass, { win: number; loss: number; draw: number }>
  >;
  /**
   * A starting point for the app's play rating: rapid first, then blitz,
   * daily and bullet. Undefined when the account has no rated games.
   */
  suggestedPlayRating?: number;
  /** Which class the suggestion came from. */
  suggestedFrom?: ChessComTimeClass;
  /** Tactics trainer ratings (peak and lowest), when the account has used it. */
  tactics?: { highest?: number; lowest?: number };
}

interface StatsBlock {
  last?: { rating?: unknown };
  best?: { rating?: unknown };
  record?: { win?: unknown; loss?: unknown; draw?: unknown };
}

const CLASSES: ChessComTimeClass[] = ["rapid", "blitz", "daily", "bullet"];
const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined;

/** Reads /pub/player/{username}/stats and keeps what the app needs. */
export const getChessComAccountSummary = async (
  options: ChessComClientOptions & { username: string }
): Promise<ChessComAccountSummary> => {
  const data = await requestJson<Record<string, unknown>>(
    statsUrl(options.username),
    options
  );
  const summary: ChessComAccountSummary = { ratings: {}, best: {}, record: {} };
  for (const cls of CLASSES) {
    const block = data?.[`chess_${cls}`] as StatsBlock | undefined;
    const rating = num(block?.last?.rating);
    if (rating !== undefined) summary.ratings[cls] = rating;
    const best = num(block?.best?.rating);
    if (best !== undefined) summary.best[cls] = best;
    const rec = block?.record;
    if (rec && typeof rec === "object") {
      summary.record[cls] = {
        win: Number(rec.win) || 0,
        loss: Number(rec.loss) || 0,
        draw: Number(rec.draw) || 0,
      };
    }
  }
  const tac = data?.tactics as
    | { highest?: { rating?: unknown }; lowest?: { rating?: unknown } }
    | undefined;
  const highest = num(tac?.highest?.rating);
  const lowest = num(tac?.lowest?.rating);
  if (highest !== undefined || lowest !== undefined) {
    summary.tactics = {
      ...(highest !== undefined ? { highest } : {}),
      ...(lowest !== undefined ? { lowest } : {}),
    };
  }
  const from = CLASSES.find((c) => summary.ratings[c] !== undefined);
  if (from) {
    summary.suggestedFrom = from;
    summary.suggestedPlayRating = summary.ratings[from];
  }
  return summary;
};

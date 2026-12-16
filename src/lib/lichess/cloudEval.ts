import { atomWithStorage } from "jotai/utils";
import { formatUciPv } from "@/lib/chess";
import { logError } from "@/lib/errors";
import { sortLines } from "@/lib/review";
import type { LineEval, PositionEval } from "@/types/eval";
import { LichessError, type LichessEvalBody } from "@/types/lichess";

export const LICHESS_CLOUD_EVAL_KEY = "useLichessCloudEval";

export const useLichessCloudEvalAtom = atomWithStorage<boolean>(
  LICHESS_CLOUD_EVAL_KEY,
  false
);

const TIMEOUT_MS = 500;

const isEnabled = (): boolean => {
  try {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(LICHESS_CLOUD_EVAL_KEY) === "true";
  } catch {
    return false;
  }
};

const empty = (): PositionEval => ({ bestMove: "", lines: [] });

/** Cloud evaluation of a position. Makes no request while the setting is off. */
export const getLichessEval = async (
  fen: string,
  multiPv = 1
): Promise<PositionEval> => {
  if (!isEnabled()) return empty();

  let body: Partial<LichessEvalBody> & { error?: string };
  try {
    const response = await fetch(
      `https://lichess.org/api/cloud-eval?fen=${fen}&multiPv=${multiPv}`,
      { method: "GET", signal: AbortSignal.timeout(TIMEOUT_MS) }
    );
    body = await response.json();
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    if (name !== "TimeoutError" && name !== "AbortError") logError(error);
    return empty();
  }

  if (body.error) {
    if (body.error !== (LichessError.NotFound as string)) {
      logError(new Error(body.error), { fen, multiPv });
    }
    return empty();
  }

  try {
    const lines: LineEval[] = (body.pvs as NonNullable<typeof body.pvs>).map(
      (pv, index) => ({
        pv: formatUciPv(fen, pv.moves.split(" ")),
        cp: pv.cp,
        mate: pv.mate,
        depth: body.depth as number,
        multiPv: index + 1,
      })
    );
    lines.sort(sortLines);
    if (fen.split(" ")[1] !== "w") lines.reverse();
    const bestMove = lines[0].pv[0];
    return { bestMove, lines: lines.slice(0, multiPv) };
  } catch (error) {
    logError(error, { fen, multiPv });
    return empty();
  }
};

import { ChessComClientOptions, ChessComError, ChessComRawGame } from "./types";

const API_ROOT = "https://api.chess.com/pub/player/";
const USERNAME_RE = /^[A-Za-z0-9_-]{1,50}$/;
const MAX_WAIT_MS = 30_000;

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Validates and normalises a chess.com username for use in a URL. */
export const normaliseUsername = (username: string): string => {
  const name = (username ?? "").trim();
  if (!USERNAME_RE.test(name)) {
    throw new ChessComError(
      "invalid-username",
      "That does not look like a chess.com username."
    );
  }
  return name.toLowerCase();
};

const retryDelay = (res: Response, attempt: number): number => {
  const header = Number(res.headers?.get?.("retry-after"));
  const wait =
    Number.isFinite(header) && header > 0 ? header * 1000 : 1000 * 2 ** attempt;
  return Math.min(wait, MAX_WAIT_MS);
};

/**
 * GET a JSON document. Sequential by design (the caller awaits each call).
 * Retries 429 and 5xx answers with backoff, honouring Retry-After. No custom
 * headers are sent, so browsers do not need a CORS preflight.
 */
export const requestJson = async <T>(
  url: string,
  options: ChessComClientOptions = {}
): Promise<T> => {
  const doFetch = options.fetch ?? globalThis.fetch;
  const sleep = options.sleep ?? defaultSleep;
  const maxRetries = options.maxRetries ?? 3;

  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await doFetch(url, { method: "GET", signal: options.signal });
    } catch (error) {
      if (options.signal?.aborted) throw error;
      throw new ChessComError("network", "Could not reach chess.com.");
    }

    if (res.ok) {
      try {
        return (await res.json()) as T;
      } catch {
        throw new ChessComError(
          "invalid-response",
          "chess.com sent an answer that is not valid JSON."
        );
      }
    }

    const retryable = res.status === 429 || res.status >= 500;
    if (retryable && attempt < maxRetries) {
      await sleep(retryDelay(res, attempt));
      continue;
    }
    if (res.status === 404 || res.status === 410) {
      throw new ChessComError(
        "not-found",
        "chess.com has no data for that username.",
        res.status
      );
    }
    if (res.status === 429) {
      throw new ChessComError(
        "rate-limited",
        "chess.com is limiting requests. Try again in a few minutes.",
        429
      );
    }
    throw new ChessComError(
      "http",
      `chess.com answered with status ${res.status}.`,
      res.status
    );
  }
};

/** Monthly archive URLs, oldest first as chess.com lists them. */
export const fetchArchiveUrls = async (
  username: string,
  options: ChessComClientOptions = {}
): Promise<string[]> => {
  const name = normaliseUsername(username);
  const data = await requestJson<{ archives?: unknown }>(
    `${API_ROOT}${encodeURIComponent(name)}/games/archives`,
    options
  );
  if (!Array.isArray(data?.archives)) {
    throw new ChessComError(
      "invalid-response",
      "chess.com sent an unexpected archive list."
    );
  }
  return data.archives
    .filter(
      (u): u is string =>
        typeof u === "string" &&
        u.startsWith(API_ROOT) &&
        /\/games\/\d{4}\/\d{2}$/.test(u)
    )
    .sort();
};

/** Fetches one monthly archive. Only chess.com player archive URLs are allowed. */
export const fetchArchiveMonth = async (
  archiveUrl: string,
  options: ChessComClientOptions = {}
): Promise<ChessComRawGame[]> => {
  if (!archiveUrl.startsWith(API_ROOT)) {
    throw new ChessComError("invalid-response", "Unexpected archive URL.");
  }
  const data = await requestJson<{ games?: unknown }>(archiveUrl, options);
  return Array.isArray(data?.games) ? (data.games as ChessComRawGame[]) : [];
};

export const statsUrl = (username: string) =>
  `${API_ROOT}${encodeURIComponent(normaliseUsername(username))}/stats`;

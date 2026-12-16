/**
 * The game id in a Lichess game URL, such as "https://lichess.org/AbCd1234",
 * the player view ".../AbCd1234wxyz", ".../AbCd1234/black" or ".../AbCd1234#12".
 * Lichess ids are 8 case-sensitive letters and digits; other pages
 * (".../training/...", ".../@/name") give undefined.
 */
const LICHESS_GAME_URL_RE =
  /^(?:https?:\/\/)?(?:www\.)?lichess\.org\/([A-Za-z0-9]{8})(?:[A-Za-z0-9]{4})?(?:\/(?:white|black))?\/?(?:[?#].*)?$/;

export const lichessGameIdFromUrl = (
  url: string | undefined
): string | undefined => {
  if (!url) return undefined;
  return LICHESS_GAME_URL_RE.exec(url.trim())?.[1];
};

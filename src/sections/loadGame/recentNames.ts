/**
 * The username lists ("chesscom-username", "lichess-username") hold the
 * owner's linked account first, then recent searches. Searching another
 * player must never take the owner's place: that name decides which side is
 * "me", and it is synced and exported. With no owner linked yet, a search is
 * not remembered (linking happens in Settings, not by searching).
 */
export const withRecentSearch = (list: string[], name: string): string[] => {
  const trimmed = name.trim();
  if (!trimmed || list.length === 0) return list;
  const [owner, ...rest] = list;
  const lower = trimmed.toLowerCase();
  if (owner.toLowerCase() === lower) return list;
  return [
    owner,
    trimmed,
    ...rest.filter((u) => u.toLowerCase() !== lower),
  ].slice(0, 8);
};

/** Forgets a recent search. The owner's name (first) is kept. */
export const withoutRecentSearch = (list: string[], name: string): string[] =>
  list.length === 0
    ? list
    : [list[0], ...list.slice(1).filter((u) => u !== name)];

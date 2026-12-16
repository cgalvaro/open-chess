import { identityKeys } from "@/lib/chesscom/mapGame";
import { listGames, StoredGame } from "@/lib/storage/games";

/** The fields that identify a stored game outside the app. */
export interface KnownGameIdentity {
  id?: number;
  uid?: string;
  url?: string;
  site?: string;
  chessComUuid?: string;
  pgn?: string;
  deleted?: boolean;
}

export type StoredMatch =
  | { kind: "live"; id: number | undefined; uid: string | undefined }
  | { kind: "deleted" };

/**
 * The stored game a PGN is a copy of, by the same keys the chess.com import
 * uses (the uuid and game id in the PGN's Link header, the game URL) and the
 * Lichess game id in the PGN's Site header, so picking the same Lichess game
 * twice saves it once. A PGN
 * without such a link matches nothing: two games are only the same when a
 * site says so. A live game wins over a tombstone with the same keys.
 */
export const findStoredMatch = (
  pgn: string,
  known: readonly KnownGameIdentity[]
): StoredMatch | undefined => {
  const keys = new Set(identityKeys({ pgn }));
  if (keys.size === 0) return undefined;

  let deleted = false;
  for (const game of known) {
    // A pasted PGN has no uid, so only the site's keys can match.
    if (!identityKeys(game).some((k) => keys.has(k))) continue;
    if (!game.deleted) return { kind: "live", id: game.id, uid: game.uid };
    deleted = true;
  }
  return deleted ? { kind: "deleted" } : undefined;
};

/** Looks the PGN up in the saved games, tombstones included. */
export const findStoredGame = async (
  pgn: string
): Promise<StoredMatch | undefined> => {
  const all = await listGames({ includeDeleted: true });
  return findStoredMatch(
    pgn,
    all.map((g: StoredGame) => {
      const extra = g as StoredGame & { url?: string; chessComUuid?: string };
      return {
        id: g.id,
        uid: g.uid,
        url: extra.url,
        site: g.site,
        chessComUuid: extra.chessComUuid,
        pgn: g.pgn,
        deleted: g.deleted,
      };
    })
  );
};

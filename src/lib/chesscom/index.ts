/**
 * chess.com account link. UI code imports from "@/lib/chesscom" only.
 * See docs/CHESSCOM.md.
 */
export {
  syncChessComGames,
  fetchRecentGames,
  importChessComGames,
  gamesStore,
} from "./importer";
export type {
  ChessComStore,
  FetchRecentOptions,
  ImportResult,
  KnownGame,
  SyncChessComOptions,
  SyncChessComResult,
} from "./importer";
export { getChessComAccountSummary } from "./summary";
export type { ChessComAccountSummary } from "./summary";
export {
  fetchArchiveMonth,
  fetchArchiveUrls,
  normaliseUsername,
} from "./client";
export {
  chessComUid,
  formatTimeControl,
  isImportableGame,
  mapChessComGame,
} from "./mapGame";
export { ChessComError } from "./types";
export type {
  ChessComClientOptions,
  ChessComColor,
  ChessComErrorCode,
  ChessComOwnerResult,
  ChessComRawGame,
  ChessComSavedGame,
  ChessComTimeClass,
} from "./types";
export {
  CHESS_COM_AVATARS_KEY,
  fetchChessComAvatarsAtom,
  getChessComUserAvatar,
  getChessComUserRecentGames,
  isChessComAvatarFetchEnabled,
} from "./games";
export type { ChessComListedGame } from "./games";

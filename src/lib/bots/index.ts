// Bot engines for the ladder. See docs/BOTS.md.
export * from "./types";
export {
  instantThinking,
  createThinkingModel,
  humanDelayMs,
  positionComplexity,
} from "./thinking";
export type { ThinkingModel, ThinkingOptions, ThinkContext } from "./thinking";
export { BOOK_LINES, bookCandidates, getBookMove } from "./book";
export type { BookLine, Repertoire } from "./book";
export { OPENING_PLIES, explorerCandidates, getExplorerMove } from "./opening";
export type { OpeningExplorer } from "./opening";
export { DaroBot } from "./daroBot";
export type { DaroBotOptions } from "./daroBot";
export { MaiaBot, maiaRatingFor, MAIA_ELO_MAP } from "./maiaBot";
export type { MaiaBotOptions } from "./maiaBot";
export {
  StockfishBot,
  STOCKFISH_MIN_ELO,
  STOCKFISH_MAX_ELO,
  STOCKFISH_MIN_UCI_ELO,
  STOCKFISH_MAX_UCI_ELO,
} from "./stockfishBot";
export { CHESSCOM_ENGINE_MAP, chessComFor, engineEloFor } from "./scale";
export type { StockfishBotOptions, StockfishLike } from "./stockfishBot";
export {
  MAIA_DOWNLOAD_MB,
  MAIA_MODEL,
  maiaModelCacheName,
  maiaModelUrl,
} from "./maia/model";
export { isAssetCached } from "./maia/assetCache";
export { DEFAULT_SAMPLING, filterPolicy, sampleMove } from "./maia/sampling";
export type { SamplingOptions } from "./maia/sampling";
export {
  LADDER,
  createLadderBot,
  disposeSharedMaiaClient,
  getLadderBot,
  getSharedMaiaClient,
  ladderIndex,
} from "./ladder";
export type { CreateBotOptions, LadderBot } from "./ladder";
export { deriveLadderState, resultPoints, sortLadderGames } from "./match";
export type {
  BotLadderState,
  BotStatus,
  GameRecord,
  LadderGame,
  LadderResult,
  LadderState,
  PlayerColor,
} from "./match";
export {
  BOT_RATING_DEVIATION,
  buildLadderGame,
  ladderGames,
  recordLadderGame,
} from "./record";
export type { FinishedLadderGame, RecordedLadderGame } from "./record";
export {
  isPlaySeedEvent,
  PLAY_INITIAL_RATING,
  PLAY_MAX_CHANGE,
  PLAY_PROVISIONAL_DEVIATION,
  PLAY_RATING_OPTIONS,
  PLAY_SEED_DEVIATION,
  PLAY_SEED_SOURCE,
  PLAY_START_DEVIATION,
  playRating,
  playRatingEvent,
  playRatingSeries,
  replayPlayRating,
  seedStart,
} from "./playRating";
export type { PlayRatingReplay, PlayRatingStep } from "./playRating";
export { useLadderState, usePlayRating } from "./hooks";
export type { LadderView, PlayRatingView } from "./hooks";
export { isMaiaCached } from "./maia/status";

// Public API of the storage layer. See docs/STORAGE.md.
export type {
  StoredRecord,
  RecordChange,
  RecordChangeOrigin,
  MergeCounts,
} from "./types";
export { newId, nowIso } from "./ids";
export { getDeviceId } from "./deviceId";
export {
  compareVersions,
  mergeRecord,
  mergeRecordSets,
  recordKey,
} from "./merge";
export {
  getRecord,
  putRecord,
  putRecords,
  deleteRecord,
  listRecords,
  listAllRecords,
  listCollections,
  putMany,
  clearAllRecords,
} from "./records";
export type { PutManyResult, ListOptions } from "./records";
export { subscribeRecords } from "./events";
export {
  defineCollection,
  COLLECTIONS,
  isValidCollectionName,
} from "./collections";
export type { Collection, CollectionName } from "./collections";
export { useRecords, useRecord } from "./hooks";
export type { RecordsState, RecordState } from "./hooks";
export {
  listGames,
  getGameById,
  getGameByUid,
  addGame,
  setGameEval,
  deleteGame,
  mergeGames,
  mergeGameVersions,
  subscribeGames,
  toPortableGame,
  clearAllGames,
  GAMES_CHANNEL,
} from "./games";
export type { StoredGame, PortableGame } from "./games";
export {
  requestPersistentStorage,
  getPersistenceStatus,
  getStorageUsage,
  formatBytes,
} from "./persist";
export type { PersistenceStatus, StorageUsage } from "./persist";
export {
  buildExport,
  parseExport,
  importExport,
  describeImport,
  serialiseExport,
  exportFileName,
  ImportError,
  EXPORT_FORMAT,
  EXPORT_SCHEMA_VERSION,
} from "./exportImport";
export type { ExportFile, ImportSummary } from "./exportImport";

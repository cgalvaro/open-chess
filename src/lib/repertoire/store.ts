import {
  activityHasKind,
  localDateKey,
  mergeActivityDay,
} from "@/lib/puzzles/attempts";
import { COLLECTIONS } from "@/lib/storage/collections";
import { getDeviceId } from "@/lib/storage/deviceId";
import { nextTimestamp } from "@/lib/storage/ids";
import {
  getRecord,
  listRecords,
  putMany,
  putRecord,
  putRecords,
} from "@/lib/storage/records";
import type { StoredRecord } from "@/lib/storage/types";
import type { Change } from "./edit";
import type { GraphMove } from "./graph";
import {
  cardId,
  gradeCard,
  isRepertoireCard,
  type RepertoireCard,
} from "./srs";
import type { RepertoireMove, Side } from "./types";

/**
 * Writes a change and returns the one that undoes it. Removals are written as
 * tombstones in one transaction, so a big removal is one change event.
 */
export const applyChange = async (change: Change): Promise<Change> => {
  const before = new Map(
    (await listRecords<RepertoireMove>(COLLECTIONS.repertoire)).map((r) => [
      r.id,
      r,
    ])
  );
  const inverse: Change = { put: [], remove: [] };
  for (const { id } of change.put) {
    const old = before.get(id);
    if (old) inverse.put.push({ id, data: old.data });
    else inverse.remove.push(id);
  }
  const gone: StoredRecord<null>[] = [];
  for (const id of change.remove) {
    const old = before.get(id);
    if (!old) continue;
    inverse.put.push({ id, data: old.data });
    gone.push({
      collection: COLLECTIONS.repertoire,
      id,
      data: null,
      updatedAt: nextTimestamp(old.updatedAt),
      deviceId: getDeviceId(),
      deleted: true,
    });
  }
  if (gone.length) await putMany(gone, "local");
  await putRecords(COLLECTIONS.repertoire, change.put);
  return inverse;
};

export const REPERTOIRE_ACTIVITY_KIND = "repertoire";

/** Marks today as a training day. Writes at most once a day. */
export const recordRepertoireActivity = async (now: Date): Promise<void> => {
  const day = localDateKey(now);
  const existing = await getRecord<unknown>(COLLECTIONS.activity, day);
  if (activityHasKind(existing?.data, REPERTOIRE_ACTIVITY_KIND)) return;
  await putRecord(
    COLLECTIONS.activity,
    day,
    mergeActivityDay(existing?.data, day, REPERTOIRE_ACTIVITY_KIND)
  );
};

/** Stores one graded answer and the training day. Returns the card as stored. */
export const recordAnswer = async (
  move: GraphMove & { data: { side: Side } },
  passed: boolean,
  now: Date
): Promise<RepertoireCard> => {
  const id = cardId(move);
  const record = await getRecord<unknown>(COLLECTIONS.srsCards, id);
  const existing = isRepertoireCard(record?.data) ? record.data : undefined;
  const card = gradeCard(
    { key: move.key, uci: move.uci, side: move.data.side },
    existing,
    passed,
    now
  );
  if (card !== existing) await putRecord(COLLECTIONS.srsCards, id, card);
  await recordRepertoireActivity(now);
  return card;
};

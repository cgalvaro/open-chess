import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  COLLECTIONS,
  listRecords,
  mergeRecordSets,
  type StoredRecord,
} from "@/lib/storage";
import {
  createMemoryStorage,
  resetStorageForTests,
} from "@/lib/storage/testing";
import { planLine, planRemoval } from "./edit";
import { buildGraph } from "./graph";
import { cardsOf } from "./srs";
import { applyChange, recordAnswer } from "./store";
import { keyAfter, NOW, uciLine } from "./testing";
import { START_KEY, repertoireMoves } from "./types";

beforeEach(async () => {
  vi.stubGlobal("localStorage", createMemoryStorage());
  await resetStorageForTests();
});

const graph = async () =>
  buildGraph(
    (await repertoireMoves.list()).map((r) => r.data),
    "w"
  );

const add = async (line: string, now = NOW) =>
  applyChange(planLine(await graph(), uciLine(line), now).change);

describe("repertoire store", () => {
  it("adds a line and undoes it", async () => {
    const undo = await add("e4 e5 Nf3");
    expect((await graph()).moves.size).toBe(3);
    await applyChange(undo);
    expect((await graph()).moves.size).toBe(0);
  });

  it("removes a branch and brings it back", async () => {
    await add("e4 e5 Nf3 Nc6 Bc4");
    await add("e4 c5 Nf3");
    const before = await graph();
    const e5 = before.positions
      .get(keyAfter("e4"))
      ?.moves.find((m) => m.san === "e5");
    const undo = await applyChange(
      planRemoval(before, e5?.id as string).change
    );
    expect((await graph()).moves.size).toBe(3);
    await applyChange(undo);
    expect([...(await graph()).moves.keys()].sort()).toEqual(
      [...before.moves.keys()].sort()
    );
  });

  it("writes the card and the training day, once", async () => {
    await add("e4");
    const [move] = (await graph()).ownMoves;
    await recordAnswer(move, true, NOW);
    await recordAnswer(move, true, NOW);
    const cards = cardsOf(
      (await listRecords(COLLECTIONS.srsCards)).map((r) => r.data)
    );
    expect([...cards.values()][0]).toMatchObject({ box: 1, reviews: 1 });
    const days = await listRecords<{ kinds: string[] }>(COLLECTIONS.activity);
    expect(days.map((d) => d.data.kinds)).toEqual([["repertoire"]]);
  });
});

describe("two devices", () => {
  const record = (
    line: string,
    device: string,
    at: Date
  ): StoredRecord<unknown>[] =>
    planLine(buildGraph([], "w"), uciLine(line), at).change.put.map((p) => ({
      collection: COLLECTIONS.repertoire,
      id: p.id,
      data: p.data,
      updatedAt: at.toISOString(),
      deviceId: device,
    }));

  it("keeps both branches and one main move, in any order of syncs", () => {
    const tomorrow = new Date(NOW.getTime() + 864e5);
    const a = record("e4 e5 Nf3", "a", NOW);
    const b = record("e4 c5 Nc3", "b", tomorrow);
    const c = record("d4", "c", new Date(NOW.getTime() - 864e5));
    const merged = (sets: StoredRecord<unknown>[][]) =>
      buildGraph(
        sets.reduce((x, y) => [...mergeRecordSets(x, y)]).map((r) => r.data),
        "w"
      );
    for (const sets of [
      [a, b, c],
      [c, b, a],
      [b, a, c],
    ]) {
      const g = merged(sets);
      expect(g.positions.get(START_KEY)?.main?.san).toBe("e4");
      expect(g.ownMoves.map((m) => m.san).sort()).toEqual(["Nc3", "Nf3", "e4"]);
    }
  });
});

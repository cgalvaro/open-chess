// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createStore, Provider } from "jotai";
import { Chess } from "chess.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardsOf, planSession, summarise } from "@/lib/repertoire";
import { graphOf, NOW, sharesOf } from "@/lib/repertoire/testing";
import { COLLECTIONS, listRecords } from "@/lib/storage";
import { resetStorageForTests } from "@/lib/storage/testing";
import { trainerGameAtom } from "./states";
import { useTrainer, type Trainer } from "./useTrainer";

vi.mock("@/lib/sounds", () => ({ playSoundFromMove: vi.fn() }));

const graph = graphOf("w", ["e4 e5 Nf3"]);
const shares = sharesOf({ e4: { e5: 100 } });

let root: Root;
let trainer: Trainer;
const store = createStore();

beforeEach(async () => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  await resetStorageForTests();
  const targets = planSession(graph, new Map(), new Map(), NOW, { maxNew: 10 });
  const Probe = () => {
    trainer = useTrainer(graph, shares, targets);
    return null;
  };
  root = createRoot(document.createElement("div"));
  await act(async () =>
    root.render(
      <Provider store={store}>
        <Probe />
      </Provider>
    )
  );
});
afterEach(() => act(async () => root.unmount()));

/** What the board does: offers the move, and plays it unless it is refused. */
const play = async (san: string) => {
  const move = new Chess(store.get(trainerGameAtom).fen()).move(san);
  await act(async () => {
    if (trainer.onMoveAttempt(move)) trainer.onMove(move);
  });
};

const until = (phase: string) =>
  vi.waitFor(
    async () => {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 20));
      });
      expect(trainer.phase).toBe(phase);
    },
    { timeout: 8000, interval: 20 }
  );

describe("useTrainer", () => {
  it("teaches, asks from memory, shows a missed move and ends with real counts", async () => {
    expect(trainer.phase).toBe("teach");
    await play("e4");
    expect(trainer.phase).toBe("playing");
    await until("teach");
    expect(trainer.step?.move.san).toBe("Nf3");
    await play("Nf3");
    expect(trainer.phase).toBe("lineEnd");

    await until("ask");
    await play("d4");
    expect(trainer.phase).toBe("shown");
    expect(trainer.wrong).toBe("d4");
    expect(store.get(trainerGameAtom).history()).toEqual([]);
    await play("e4");
    await until("ask");
    await play("Nf3");
    await until("ask");
    await play("e4");
    await until("done");

    expect(summarise(trainer.queue)).toMatchObject({
      reviews: 0,
      learned: 2,
      answered: 2,
    });
    expect(summarise(trainer.queue).missed.map((m) => m.san)).toEqual(["e4"]);
    await vi.waitFor(async () =>
      expect(
        cardsOf(
          (await listRecords<unknown>(COLLECTIONS.srsCards)).map((r) => r.data)
        ).size
      ).toBe(2)
    );
    expect(await listRecords(COLLECTIONS.activity)).toHaveLength(1);
  });

  it("can be ended early, and an unanswered session counts nothing", async () => {
    await act(async () => trainer.finish());
    expect(trainer.phase).toBe("done");
    expect(summarise(trainer.queue).answered).toBe(0);
    expect(await listRecords(COLLECTIONS.srsCards)).toHaveLength(0);
  });
});

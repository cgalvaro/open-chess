// @vitest-environment jsdom
import { Chess } from "chess.js";
import { Provider, atom, createStore, type PrimitiveAtom } from "jotai";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sounds = vi.hoisted(() => ({ played: [] as string[] }));
vi.mock("@/lib/sounds", () => ({
  playSoundFromMove: (move: { captured?: string } | null) => {
    sounds.played.push(!move ? "illegal" : move.captured ? "capture" : "move");
    return Promise.resolve();
  },
  playMoveSound: () => {
    sounds.played.push("move");
    return Promise.resolve();
  },
  playIllegalMoveSound: () => {
    sounds.played.push("illegal");
    return Promise.resolve();
  },
}));

import { useChessActions } from "./useChessActions";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const setup = (initial: Chess = new Chess()) => {
  const chessAtom: PrimitiveAtom<Chess> = atom(initial);
  const store = createStore();
  const handle = {} as { current: ReturnType<typeof useChessActions> };
  const Probe = () => {
    handle.current = useChessActions(chessAtom);
    return null;
  };
  const root = createRoot(document.createElement("div"));
  act(() => {
    root.render(
      <Provider store={store}>
        <Probe />
      </Provider>
    );
  });
  return {
    actions: () => handle.current,
    game: () => store.get(chessAtom),
    unmount: () => act(() => root.unmount()),
  };
};

const played = (...sans: string[]) => {
  const game = new Chess();
  for (const san of sans) game.move(san);
  return game;
};

beforeEach(() => {
  sounds.played = [];
});

describe("useChessActions", () => {
  it("plays a legal move on a new object with the move sound", () => {
    const t = setup();
    const before = t.game();
    const move = t.actions().playMove({ from: "e2", to: "e4" });
    expect(move?.san).toBe("e4");
    expect(t.game()).not.toBe(before);
    expect(before.history()).toEqual([]);
    expect(t.game().history()).toEqual(["e4"]);
    expect(sounds.played).toEqual(["move"]);
    t.unmount();
  });

  it("refuses an illegal move: null, illegal sound, no write", () => {
    const t = setup(played("e4"));
    const before = t.game();
    expect(t.actions().playMove({ from: "e2", to: "e5" })).toBeNull();
    expect(t.game()).toBe(before);
    expect(sounds.played).toEqual(["illegal"]);
    t.unmount();
  });

  it("plays the capture sound and sets a non-empty comment", () => {
    const t = setup(played("e4", "d5"));
    t.actions().playMove({ from: "e4", to: "d5", comment: "takes" });
    expect(sounds.played).toEqual(["capture"]);
    expect(t.game().getComment()).toBe("takes");
    t.actions().playMove({ from: "d8", to: "d5", comment: "" });
    expect(t.game().getComment()).toBeUndefined();
    t.unmount();
  });

  it("keeps headers and promotes on request", () => {
    const game = new Chess("8/P7/8/8/8/8/k6K/8 w - - 0 1");
    game.setHeader("White", "Ann");
    const t = setup(game);
    const move = t.actions().playMove({ from: "a7", to: "a8", promotion: "q" });
    expect(move?.san).toBe("a8=Q+");
    expect(t.game().getHeaders().White).toBe("Ann");
    expect(t.game().getHeaders().FEN).toBe("8/P7/8/8/8/8/k6K/8 w - - 0 1");
    t.unmount();
  });

  it("copies a game without moves from its headers (result token quirk)", () => {
    const game = new Chess();
    game.setHeader("White", "Ann");
    game.setHeader("Result", "1-0");
    const t = setup(game);
    t.actions().playMove({ from: "e2", to: "e4" });
    expect(t.game().history()).toEqual(["e4"]);
    expect(t.game().getHeaders().White).toBe("Ann");
    expect(t.game().getHeaders().Result).toBe("1-0");
    t.unmount();
  });

  it("undoes with the sound of the move taken back", () => {
    const t = setup(played("e4", "d5", "exd5"));
    t.actions().undoMove();
    expect(t.game().history()).toEqual(["e4", "d5"]);
    expect(sounds.played).toEqual(["capture"]);
    t.actions().undoMove();
    expect(sounds.played).toEqual(["capture", "move"]);
    t.unmount();
  });

  it("undo at the start writes an unchanged copy and plays nothing", () => {
    const t = setup();
    const before = t.game();
    t.actions().undoMove();
    expect(t.game()).not.toBe(before);
    expect(t.game().fen()).toBe(before.fen());
    expect(sounds.played).toEqual([]);
    t.unmount();
  });

  it("goes to a move with the sound of the next move", () => {
    const full = played("e4", "d5", "exd5", "Qxd5");
    const t = setup(full);
    t.actions().goToMove(2, full);
    expect(t.game().history()).toEqual(["e4", "d5"]);
    expect(sounds.played).toEqual(["capture"]);
    t.actions().goToMove(1, full);
    expect(sounds.played).toEqual(["capture", "move"]);
    t.actions().goToMove(4, full);
    expect(t.game().history()).toHaveLength(4);
    expect(sounds.played).toEqual(["capture", "move", "move"]);
    t.unmount();
  });

  it("ignores goToMove out of range: no write, no sound", () => {
    const full = played("e4", "e5");
    const t = setup(full);
    t.actions().goToMove(3, full);
    t.actions().goToMove(-1, full);
    expect(t.game()).toBe(full);
    expect(sounds.played).toEqual([]);
    t.unmount();
  });

  it("resets with and without headers", () => {
    const t = setup(played("e4"));
    t.actions().reset({ white: { name: "Casey", rating: 1500 } });
    expect(t.game().history()).toEqual([]);
    expect(t.game().getHeaders().Event).toBe("Open Chess game");
    expect(t.game().getHeaders().WhiteElo).toBe("1500");
    t.actions().reset({
      fen: "8/8/4k3/8/8/4K3/8/7R w - - 0 1",
      noHeaders: true,
    });
    expect(t.game().fen()).toBe("8/8/4k3/8/8/4K3/8/7R w - - 0 1");
    expect(t.game().getHeaders().Event).toBe("?");
    expect(sounds.played).toEqual([]);
    t.unmount();
  });

  it("loads a PGN and lets an invalid one throw", () => {
    const t = setup();
    t.actions().setPgn('[White "Ann"]\n\n1. e4 e5 (1... c5) 2. Nf3 *');
    expect(t.game().history()).toEqual(["e4", "e5", "Nf3"]);
    const before = t.game();
    expect(() => t.actions().setPgn("1. e4 e4 *")).toThrow();
    expect(t.game()).toBe(before);
    expect(sounds.played).toEqual([]);
    t.unmount();
  });

  it("resets to the starting position, keeping headers and the FEN start", () => {
    const pgn =
      '[SetUp "1"]\n[FEN "8/8/4k3/8/8/4K3/8/7R w - - 0 1"]\n\n1. Rh6+ Kd5 *';
    const t = setup();
    t.actions().resetToStartingPosition(pgn);
    expect(t.game().history()).toEqual([]);
    expect(t.game().fen()).toBe("8/8/4k3/8/8/4K3/8/7R w - - 0 1");
    t.actions().setPgn('[White "Ann"]\n\n1. e4 e5 *');
    t.actions().resetToStartingPosition();
    expect(t.game().history()).toEqual([]);
    expect(t.game().getHeaders().White).toBe("Ann");
    expect(sounds.played).toEqual([]);
    t.unmount();
  });

  it("adds moves with the last move's sound and throws on an illegal one", () => {
    const t = setup(played("e4", "d5"));
    t.actions().addMoves(["exd5", "Nf6"]);
    expect(t.game().history()).toEqual(["e4", "d5", "exd5", "Nf6"]);
    expect(sounds.played).toEqual(["move"]);
    const before = t.game();
    expect(() => t.actions().addMoves(["c4", "Ke7"])).toThrow();
    expect(t.game()).toBe(before);
    t.actions().addMoves([]);
    expect(sounds.played).toEqual(["move"]);
    t.unmount();
  });
});

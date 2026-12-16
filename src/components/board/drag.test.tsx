// @vitest-environment jsdom
// Drag rules, with the library stubbed so its handlers can be called directly.
import { Chess } from "chess.js";
import { Provider, atom, createStore } from "jotai";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { Color } from "@/types/enums";

const lib = vi.hoisted(() => ({ props: {} as Record<string, never> }));
vi.mock("react-chessboard", () => ({
  Chessboard: (props: Record<string, never>) => {
    lib.props = props;
    return null;
  },
}));
const sounds = vi.hoisted(() => ({ played: [] as string[] }));
vi.mock("@/lib/sounds", () => ({
  playSoundFromMove: (m: unknown) => {
    sounds.played.push(m ? "move" : "illegal");
    return Promise.resolve();
  },
  playMoveSound: () => Promise.resolve(),
  playIllegalMoveSound: () => {
    sounds.played.push("illegal");
    return Promise.resolve();
  },
}));

import Board, { type Props } from "./index";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 800,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 800,
  });
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as never;
});

let root: Root | undefined;
beforeEach(() => {
  sounds.played = [];
});
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
});

const setup = (fen?: string, extra: Partial<Props> = {}) => {
  const gameAtom = atom(new Chess(fen));
  const store = createStore();
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root!.render(
      <Provider store={store}>
        <Board id="d" canPlay gameAtom={gameAtom} fit="width" {...extra} />
      </Provider>
    )
  );
  const call = <T,>(name: string, ...args: unknown[]) =>
    act(() =>
      (lib.props[name] as (...a: unknown[]) => T)(...args)
    ) as unknown as T;
  const drop = (from: string, to: string, piece: string) => {
    let result = false;
    act(() => {
      result = (lib.props.onPieceDrop as (...a: string[]) => boolean)(
        from,
        to,
        piece
      );
    });
    return result;
  };
  return { store, gameAtom, call, drop, game: () => store.get(gameAtom) };
};

describe("drag", () => {
  it("plays a legal drop and keeps the piece", () => {
    const t = setup();
    expect(t.drop("d2", "d4", "wP")).toBe(true);
    expect(t.game().history()).toEqual(["d4"]);
    expect(sounds.played).toEqual(["move"]);
  });

  it("plays the illegal sound and sends the piece back on a bad drop", () => {
    const t = setup();
    expect(t.drop("e2", "e5", "wP")).toBe(false);
    expect(t.game().history()).toEqual([]);
    expect(sounds.played).toEqual(["illegal"]);
  });

  it("refuses an unplayable piece", () => {
    const t = setup(undefined, { canPlay: Color.White });
    expect(t.drop("e7", "e5", "bP")).toBe(false);
    expect(sounds.played).toEqual([]);
    expect(
      (lib.props.isDraggablePiece as (a: { piece: string }) => boolean)({
        piece: "bP",
      })
    ).toBe(false);
    expect(
      (lib.props.isDraggablePiece as (a: { piece: string }) => boolean)({
        piece: "wP",
      })
    ).toBe(true);
  });

  it("never asks the library for its promotion dialog", () => {
    setup();
    expect((lib.props.onPromotionCheck as () => boolean)()).toBe(false);
  });

  it("opens the picker for a promotion drop and plays the choice", () => {
    const t = setup("8/P6k/8/8/8/8/8/K7 w - - 0 1");
    expect(t.drop("a7", "a8", "wP")).toBe(false);
    expect(t.game().history()).toEqual([]);
    const buttons = [
      ...Array.from(document.querySelectorAll("button[data-piece]")),
    ] as HTMLButtonElement[];
    expect(buttons.map((b) => b.dataset.piece)).toEqual([
      "wQ",
      "wN",
      "wR",
      "wB",
    ]);
    act(() => buttons[3].click());
    expect(t.game().history()).toEqual(["a8=B"]);
  });

  it("selects the source square while dragging", () => {
    const t = setup();
    t.call("onPieceDragBegin", "wP", "e2");
    expect(lib.props.id).toBe("d-true");
    t.call("onPieceDragEnd", "wP", "e2");
    expect(t.game().history()).toEqual([]);
  });

  it("freezes everything when not interactive", () => {
    const t = setup(undefined, { interactive: false });
    expect(t.drop("e2", "e4", "wP")).toBe(false);
    expect(t.game().history()).toEqual([]);
  });
});

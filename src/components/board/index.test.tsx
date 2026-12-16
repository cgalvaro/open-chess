// @vitest-environment jsdom
import { Chess, type Move } from "chess.js";
import { Provider, atom, createStore, type PrimitiveAtom } from "jotai";
import { act, createRef } from "react";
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
import type { CurrentPosition } from "@/types/eval";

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

import Board, {
  PIECE_CODES,
  PIECE_SCALE,
  type BoardHandle,
  type Props,
} from "./index";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  // The board draws once its container is measured.
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 800,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 700,
  });
  if (!window.matchMedia) {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  }
});

let root: Root | undefined;
let host: HTMLElement | undefined;
beforeEach(() => {
  sounds.played = [];
});
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = undefined;
});

const setup = (
  fen: string | undefined,
  props: Partial<Props> = {},
  position?: CurrentPosition
) => {
  const gameAtom: PrimitiveAtom<Chess> = atom(new Chess(fen));
  const currentPositionAtom = atom<CurrentPosition>(position ?? {});
  const store = createStore();
  const ref = createRef<BoardHandle>();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root!.render(
      <Provider store={store}>
        <Board
          id="t"
          canPlay
          gameAtom={gameAtom}
          currentPositionAtom={currentPositionAtom}
          fit="width"
          ref={ref}
          {...props}
        />
      </Provider>
    )
  );
  const square = (name: string) =>
    host!.querySelector(
      `[data-square-color][data-square="${name}"]`
    ) as HTMLElement;
  const click = (name: string) =>
    act(() => {
      square(name).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
  return {
    host: host!,
    store,
    gameAtom,
    ref,
    square,
    click,
    game: () => store.get(gameAtom),
    pieces: () => host!.querySelectorAll("[data-square] [data-piece]").length,
  };
};

describe("exports", () => {
  it("lists the twelve piece codes and the scale", () => {
    expect(PIECE_CODES).toEqual([
      "wP",
      "wB",
      "wN",
      "wR",
      "wQ",
      "wK",
      "bP",
      "bB",
      "bN",
      "bR",
      "bQ",
      "bK",
    ]);
    expect(PIECE_SCALE).toBe(0.9);
  });
});

describe("layout", () => {
  it("draws 32 pieces and a labelled group", () => {
    const t = setup(undefined, { ariaLabel: "Test board" });
    expect(t.pieces()).toBe(32);
    expect(
      t.host.querySelector('[role="group"]')?.getAttribute("aria-label")
    ).toBe("Test board");
    expect(t.host.textContent).toContain("White to move.");
  });

  it("draws strips and no strips when hidden", () => {
    expect(setup(undefined).host.textContent).toContain("Black");
    act(() => root?.unmount());
    const hidden = setup(undefined, { hidePlayers: true });
    expect(
      hidden.host.querySelector('[role="group"] > div')?.getAttribute("role")
    ).not.toBe("timer");
    expect(hidden.host.textContent).not.toContain(", Black");
  });

  it("sizes the board in multiples of 8 inside the width", () => {
    const t = setup(undefined, { showEvaluationBar: true });
    // 800 wide: 22 bar + 10 gap leaves 768.
    const frame = t.ref.current!.getElement()!;
    expect(frame.style.width || getComputedStyle(frame).width).toBe("768px");
  });

  it("renders the evaluation bar on request", () => {
    expect(
      setup(undefined, { showEvaluationBar: true }).host.querySelector(
        '[role="img"]'
      )
    ).not.toBeNull();
  });

  it("draws nothing until measured", () => {
    const get = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "clientWidth"
    )!;
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 0,
    });
    const t = setup(undefined);
    expect(t.host.querySelector('[role="group"]')).toBeNull();
    Object.defineProperty(HTMLElement.prototype, "clientWidth", get);
  });
});

describe("click moves", () => {
  it("selects a piece, shows destinations and plays on a click", () => {
    const t = setup(undefined);
    t.click("e2");
    // e3 and e4 each carry a dot layer (28 % wide).
    const dots = (name: string) =>
      Array.from(t.host.querySelectorAll(`[data-square="${name}"] div`)).filter(
        (d) => (d as HTMLElement).style.width === "28%"
      );
    expect(dots("e4").length).toBe(1);
    expect(dots("e5").length).toBe(0);
    t.click("e4");
    expect(t.game().history()).toEqual(["e4"]);
    expect(sounds.played).toEqual(["move"]);
    expect(dots("e4").length).toBe(0);
  });

  it("never plays the illegal sound on a click", () => {
    const t = setup(undefined);
    t.click("e2");
    t.click("e5");
    expect(t.game().history()).toEqual([]);
    expect(sounds.played).toEqual([]);
    // the selection is gone: clicking e4 now does nothing
    t.click("e4");
    expect(t.game().history()).toEqual([]);
  });

  it("moves the selection to another playable piece and clears on the same piece", () => {
    const t = setup(undefined);
    t.click("e2");
    t.click("d2");
    t.click("d4");
    expect(t.game().history()).toEqual(["d4"]);
    t.click("d7");
    t.click("d7");
    t.click("d5");
    expect(t.game().history()).toEqual(["d4"]);
  });

  it("plays castling and en passant by click", () => {
    const castle = setup("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    castle.click("e1");
    castle.click("g1");
    expect(castle.game().history()).toEqual(["O-O"]);
    sounds.played = [];
    act(() => root?.unmount());
    const ep = setup("4k3/8/8/4Pp2/8/8/8/4K3 w - f6 0 1");
    ep.click("e5");
    ep.click("f6");
    expect(ep.game().history()).toEqual(["exf6"]);
    expect(sounds.played).toEqual(["capture"]);
  });

  it("respects canPlay and interactive", () => {
    const black = setup(undefined, { canPlay: Color.Black });
    black.click("e2");
    black.click("e4");
    expect(black.game().history()).toEqual([]);
    act(() => root?.unmount());
    const frozen = setup(undefined, { interactive: false });
    frozen.click("e2");
    frozen.click("e4");
    expect(frozen.game().history()).toEqual([]);
    act(() => root?.unmount());
    const nobody = setup(undefined, { canPlay: undefined });
    nobody.click("e2");
    nobody.click("e4");
    expect(nobody.game().history()).toEqual([]);
  });

  it("calls onMoveAttempt then onMove, and a false rejects silently", () => {
    const attempts: string[] = [];
    const played: string[] = [];
    const t = setup(undefined, {
      onMoveAttempt: (m: Move) => {
        attempts.push(m.san);
        return m.san !== "d4";
      },
      onMove: (m: Move) => played.push(m.san),
    });
    t.click("e2");
    t.click("e4");
    expect(attempts).toEqual(["e4"]);
    expect(played).toEqual(["e4"]);
    t.click("d7");
    t.click("d5");
    t.click("d2");
    t.click("d4");
    expect(attempts).toEqual(["e4", "d5", "d4"]);
    expect(played).toEqual(["e4", "d5"]);
    expect(sounds.played).toEqual(["move", "move"]);
  });

  it("clears the selection when the position changes", () => {
    const t = setup(undefined);
    t.click("e2");
    act(() => {
      const g = new Chess();
      g.move("a3");
      t.store.set(t.gameAtom, g);
    });
    const dots = Array.from(
      t.host.querySelectorAll("[data-square] div")
    ).filter((d) => (d as HTMLElement).style.width === "28%");
    expect(dots.length).toBe(0);
  });
});

describe("marks", () => {
  const rightClick = (t: ReturnType<typeof setup>, name: string) => {
    for (const type of ["mousedown", "mouseup"]) {
      act(() => {
        t.square(name).dispatchEvent(
          new MouseEvent(type, { bubbles: true, button: 2 })
        );
      });
    }
  };

  const marked = (t: ReturnType<typeof setup>, name: string) => {
    const first = t.square(name).querySelector("[data-square]")
      ?.firstElementChild as HTMLElement | null;
    return !!first && first.style.background.includes("--arrow-bad");
  };

  it("toggles a mark with a right click and clears on a left click", () => {
    const t = setup(undefined);
    rightClick(t, "d4");
    expect(marked(t, "d4")).toBe(true);
    rightClick(t, "d4");
    expect(marked(t, "d4")).toBe(false);
    rightClick(t, "d4");
    t.click("a5");
    expect(marked(t, "d4")).toBe(false);
  });
});

describe("promotion", () => {
  const FEN = "8/P6k/8/8/8/8/8/K7 w - - 0 1";
  const options = (t: ReturnType<typeof setup>) =>
    Array.from(
      t.host.querySelectorAll("button[data-piece]")
    ) as HTMLButtonElement[];

  it("offers the four pieces and plays the chosen one", () => {
    const t = setup(FEN);
    t.click("a7");
    t.click("a8");
    expect(t.game().history()).toEqual([]);
    expect(options(t).map((b) => b.dataset.piece)).toEqual([
      "wQ",
      "wN",
      "wR",
      "wB",
    ]);
    expect(options(t).map((b) => b.getAttribute("aria-label"))).toEqual([
      "Promote to queen",
      "Promote to knight",
      "Promote to rook",
      "Promote to bishop",
    ]);
    act(() => options(t)[2].click());
    expect(t.game().history()).toEqual(["a8=R"]);
    expect(options(t)).toEqual([]);
  });

  it("cancels with Escape or the scrim without a move", () => {
    const t = setup(FEN);
    t.click("a7");
    t.click("a8");
    act(() => {
      options(t)[0].dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
      );
    });
    expect(options(t)).toEqual([]);
    expect(t.game().history()).toEqual([]);
    t.click("a7");
    t.click("a8");
    expect(options(t).length).toBe(4);
    act(() => {
      (
        t.host.querySelector("[aria-hidden]+[role='dialog']")
          ?.previousElementSibling as HTMLElement
      ).click();
    });
    expect(options(t)).toEqual([]);
  });

  it("applies onMoveAttempt to the chosen piece", () => {
    const attempts: string[] = [];
    const t = setup(FEN, {
      onMoveAttempt: (m: Move) => (attempts.push(m.san), false),
    });
    t.click("a7");
    t.click("a8");
    act(() => options(t)[1].click());
    expect(attempts).toEqual(["a8=N"]);
    expect(t.game().history()).toEqual([]);
  });
});

describe("handle", () => {
  it("plays SAN, UCI and from/to, and returns null silently when illegal", () => {
    const t = setup(undefined);
    act(() => {
      expect(t.ref.current!.animateMove("e4")?.san).toBe("e4");
      expect(t.ref.current!.animateMove("e7e5")?.san).toBe("e5");
      expect(t.ref.current!.animateMove({ from: "g1", to: "f3" })?.san).toBe(
        "Nf3"
      );
      expect(t.ref.current!.animateMove("Ke5")).toBeNull();
      expect(t.ref.current!.animateMove("a1a5")).toBeNull();
    });
    expect(t.game().history()).toEqual(["e4", "e5", "Nf3"]);
    expect(sounds.played).toEqual(["move", "move", "move"]);
  });

  it("bypasses interactive, canPlay and callbacks", () => {
    const seen: string[] = [];
    const t = setup(undefined, {
      interactive: false,
      canPlay: false,
      onMove: (m) => seen.push(m.san),
      onMoveAttempt: () => false,
    });
    act(() => {
      t.ref.current!.animateMove("e4");
    });
    expect(t.game().history()).toEqual(["e4"]);
    expect(seen).toEqual([]);
  });

  it("clears the selection and gives the frame element", () => {
    const t = setup(undefined);
    t.click("e2");
    act(() => t.ref.current!.clearSelection());
    const dots = Array.from(
      t.host.querySelectorAll("[data-square] div")
    ).filter((d) => (d as HTMLElement).style.width === "28%");
    expect(dots.length).toBe(0);
    expect(t.ref.current!.getElement()).toBeInstanceOf(HTMLDivElement);
  });
});

describe("decorations", () => {
  it("draws the best-move arrow unless the move was already best", () => {
    const base: CurrentPosition = {
      lastEval: { bestMove: "e2e4", lines: [] },
      eval: { lines: [], moveClassification: undefined },
    };
    const arrow = (t: ReturnType<typeof setup>) =>
      t.host.querySelectorAll("svg line").length;
    expect(arrow(setup(undefined, { showBestMoveArrow: true }, base))).toBe(1);
    act(() => root?.unmount());
    expect(arrow(setup(undefined, { showBestMoveArrow: false }, base))).toBe(0);
    for (const c of ["best", "opening", "forced", "perfect"] as const) {
      act(() => root?.unmount());
      const pos = {
        ...base,
        eval: { lines: [], moveClassification: c },
      } as CurrentPosition;
      expect(arrow(setup(undefined, { showBestMoveArrow: true }, pos))).toBe(0);
    }
  });

  it("puts the caller's arrows after the best one", () => {
    const t = setup(undefined, {
      arrows: [{ from: "g1", to: "f3", kind: "idea" }],
    });
    expect(t.host.querySelectorAll("svg line").length).toBe(1);
  });

  it("tints the last move and the checked king", () => {
    const t = setup("4k3/8/8/8/8/8/4R3/4K3 b - - 0 1");
    expect(
      t
        .square("e8")
        .querySelector("[data-square]")
        ?.firstElementChild?.getAttribute("style")
    ).toContain("--sq-check");
    expect(t.host.textContent).toContain("Black to move, in check.");
  });
});

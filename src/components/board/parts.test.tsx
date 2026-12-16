// @vitest-environment jsdom
import { Chess } from "chess.js";
import { Provider, atom, createStore, type PrimitiveAtom } from "jotai";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Color } from "@/types/enums";
import type { CurrentPosition, PositionEval } from "@/types/eval";
import CapturedPieces from "./capturedPieces";
import EvaluationBar from "./evaluationBar";
import PlayerHeader, { STRIP_HEIGHT } from "./playerHeader";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
let host: HTMLElement | undefined;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = undefined;
});

const mount = (ui: React.ReactNode, store = createStore()) => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(<Provider store={store}>{ui}</Provider>));
  return { host, store };
};

const lineEval = (cp: number, depth = 14, mate?: number): PositionEval => ({
  lines: [{ pv: ["e2e4"], cp: mate ? undefined : cp, mate, depth, multiPv: 1 }],
});

describe("EvaluationBar", () => {
  const setup = (
    position: CurrentPosition,
    props: { width?: number; black?: boolean } = {}
  ) => {
    const posAtom: PrimitiveAtom<CurrentPosition> = atom(position);
    const view = mount(
      <EvaluationBar
        height={400}
        width={props.width}
        boardOrientation={props.black ? Color.Black : Color.White}
        currentPositionAtom={posAtom}
      />
    );
    const bar = () => view.host.querySelector('[role="img"]') as HTMLElement;
    return { ...view, posAtom, bar };
  };

  it("starts level with 0.0", () => {
    const { bar } = setup({});
    expect(bar().getAttribute("aria-label")).toBe("Evaluation 0.0, equal");
    expect(bar().textContent).toBe("0.0");
  });

  it("shows a deep evaluation with a sign in the name, none in the figure", () => {
    const { bar } = setup({ eval: lineEval(150) });
    expect(bar().textContent).toBe("1.5");
    expect(bar().getAttribute("aria-label")).toBe(
      "Evaluation +1.5, White is better"
    );
  });

  it("uses the minus sign for Black and no sign for mates", () => {
    expect(
      setup({ eval: lineEval(-230) })
        .bar()
        .getAttribute("aria-label")
    ).toBe("Evaluation −2.3, Black is better");
    act(() => root?.unmount());
    const mate = setup({ eval: lineEval(0, 14, 3) }).bar();
    expect(mate.textContent).toBe("M3");
    expect(mate.getAttribute("aria-label")).toBe(
      "Evaluation M3, White is better"
    );
  });

  it("ignores a shallow evaluation", () => {
    const { bar } = setup({ eval: lineEval(300, 5) });
    expect(bar().textContent).toBe("0.0");
  });

  it("resets at once for a position with no move behind it and no evaluation", () => {
    const { bar, store, posAtom } = setup({ eval: lineEval(150) });
    expect(bar().textContent).toBe("1.5");
    act(() => store.set(posAtom, {}));
    expect(bar().textContent).toBe("0.0");
  });

  it("holds the last value briefly after a move, then resets if no figure arrives", () => {
    vi.useFakeTimers();
    try {
      const game = new Chess();
      game.move("e4");
      const lastMove = game.history({ verbose: true }).at(-1);
      const { bar, store, posAtom } = setup({ eval: lineEval(150) });
      act(() => store.set(posAtom, { lastMove }));
      expect(bar().textContent).toBe("1.5");
      act(() => {
        vi.advanceTimersByTime(700);
      });
      expect(bar().textContent).toBe("0.0");
      act(() => store.set(posAtom, { lastMove, eval: lineEval(-80) }));
      expect(bar().textContent).toBe("0.8");
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows the result on a mate on the board", () => {
    const game = new Chess();
    for (const san of ["f3", "e5", "g4", "Qh4#"]) game.move(san);
    const lastMove = game.history({ verbose: true }).at(-1);
    const { bar } = setup({ lastMove, eval: lineEval(500) });
    expect(bar().textContent).toBe("0-1");
    expect(bar().getAttribute("aria-label")).toBe("Checkmate, Black wins");
  });

  it("draws the figure only from 20 px, at the side that is ahead", () => {
    expect(
      setup({ eval: lineEval(150) }, { width: 10 }).bar().textContent
    ).toBe("");
    act(() => root?.unmount());
    const fig = setup({ eval: lineEval(150) })
      .bar()
      .querySelector("span") as HTMLElement;
    expect(fig.getAttribute("aria-hidden")).toBe("true");
    expect(getComputedStyle(fig).bottom).toBe("6px");
    act(() => root?.unmount());
    const flipped = setup({ eval: lineEval(150) }, { black: true })
      .bar()
      .querySelector("span") as HTMLElement;
    expect(getComputedStyle(flipped).top).toBe("6px");
  });
});

describe("CapturedPieces", () => {
  const START = new Chess().fen();

  it("draws nothing without captures and lead", () => {
    const { host } = mount(
      <CapturedPieces fen={START} color={Color.White} captured={[]} />
    );
    expect(host.innerHTML).toBe("");
  });

  it("names what was taken in group order, with the lead", () => {
    // White is a queen up (black queen gone).
    const fen = "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const { host } = mount(
      <CapturedPieces
        fen={fen}
        color={Color.White}
        captured={["bN", "bP", "bP", "bQ"]}
      />
    );
    const root = host.firstElementChild as HTMLElement;
    expect(root.getAttribute("aria-label")).toBe(
      "Took 2 pawns, 1 knight, 1 queen, up 9"
    );
    expect(root.textContent).toBe("+9");
  });

  it("negates the lead for Black", () => {
    const fen = "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const { host } = mount(
      <CapturedPieces fen={fen} color={Color.Black} captured={[]} />
    );
    expect(host.innerHTML).toBe("");
  });

  it("reads only the lead when nothing was taken", () => {
    const fen = "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const { host } = mount(
      <CapturedPieces fen={fen} color={Color.White} captured={[]} />
    );
    expect(
      (host.firstElementChild as HTMLElement).getAttribute("aria-label")
    ).toBe("Up 9");
  });

  it("still draws taken pieces at an even trade", () => {
    const { host } = mount(
      <CapturedPieces fen={START} color={Color.White} captured={["bN"]} />
    );
    const el = host.firstElementChild as HTMLElement;
    expect(el.getAttribute("aria-label")).toBe("Took 1 knight");
    expect(el.textContent).toBe("");
  });
});

describe("PlayerHeader", () => {
  const clocked = () => {
    const game = new Chess();
    game.move("e4");
    game.setComment("[%clk 0:03:07]");
    game.move("e5");
    game.setComment("[%clk 0:00:09.5]");
    return game;
  };
  const header = (
    game: Chess,
    color: Color,
    extra: Partial<React.ComponentProps<typeof PlayerHeader>> = {}
  ) =>
    mount(
      <PlayerHeader
        player={{ name: "Ada", rating: 1500, title: "GM" }}
        color={color}
        gameAtom={atom(game)}
        {...extra}
      />
    );

  it("exposes the strip heights", () => {
    expect(STRIP_HEIGHT).toEqual({ regular: 44, compact: 34 });
  });

  it("shows name, title, rating and the side to move", () => {
    const { host } = header(new Chess(), Color.White);
    expect(host.textContent).toContain("GM");
    expect(host.textContent).toContain("Ada");
    expect(host.textContent).toContain("1500");
    expect(host.textContent).toContain(", White, to move");
  });

  it("leaves out a missing rating and has no clock without a comment", () => {
    const { host } = mount(
      <PlayerHeader
        player={{ name: "Bo", rating: 0 }}
        color={Color.Black}
        gameAtom={atom(new Chess())}
      />
    );
    expect(host.textContent).not.toContain("0");
    expect(host.querySelector('[role="timer"]')).toBeNull();
  });

  it("reads each side's clock from the PGN", () => {
    // White to move again: its own last move was e4, 3:07.
    const white = header(clocked(), Color.White);
    const w = white.host.querySelector('[role="timer"]') as HTMLElement;
    expect(w.textContent).toBe("03:07");
    expect(w.getAttribute("aria-label")).toBe("White clock 03:07, running");
    act(() => root?.unmount());
    const black = header(clocked(), Color.Black);
    const b = black.host.querySelector('[role="timer"]') as HTMLElement;
    expect(b.textContent).toBe("00:09.5");
    expect(b.getAttribute("aria-label")).toBe("Black clock 00:09.5");
  });

  it("formats hours and drops tenths above 20 seconds", () => {
    const game = new Chess();
    game.move("e4");
    game.setComment("[%clk 1:02:03]");
    expect(
      header(game, Color.White).host.querySelector('[role="timer"]')
        ?.textContent
    ).toBe("1:02:03");
    act(() => root?.unmount());
    const g2 = new Chess();
    g2.move("e4");
    g2.setComment("[%clk 0:00:25.5]");
    expect(
      header(g2, Color.White).host.querySelector('[role="timer"]')?.textContent
    ).toBe("00:25");
    act(() => root?.unmount());
    const g3 = new Chess();
    g3.move("e4");
    g3.setComment("[%clk 0:00:09.05]");
    expect(
      header(g3, Color.White).host.querySelector('[role="timer"]')?.textContent
    ).toBe("00:09.5");
    act(() => root?.unmount());
    const g4 = new Chess();
    g4.move("e4");
    g4.setComment("[%clk 0:00:09]");
    expect(
      header(g4, Color.White).host.querySelector('[role="timer"]')?.textContent
    ).toBe("00:09.0");
  });

  it("lets the caller's clock win and set running", () => {
    const { host } = header(clocked(), Color.White, {
      extras: { clock: 42, clockRunning: false },
    });
    const t = host.querySelector('[role="timer"]') as HTMLElement;
    expect(t.textContent).toBe("42");
    expect(t.getAttribute("aria-label")).toBe("White clock ");
  });

  it("marks a running caller clock", () => {
    const { host } = header(new Chess(), Color.Black, {
      extras: { clock: "01:00", clockRunning: true },
    });
    expect(
      host.querySelector('[role="timer"]')?.getAttribute("aria-label")
    ).toBe("Black clock 01:00, running");
  });

  it("shows the subtitle only when not compact", () => {
    expect(
      header(new Chess(), Color.White, { extras: { subtitle: "Thinking" } })
        .host.textContent
    ).toContain("Thinking");
    act(() => root?.unmount());
    expect(
      header(new Chess(), Color.White, {
        extras: { subtitle: "Thinking" },
        compact: true,
      }).host.textContent
    ).not.toContain("Thinking");
  });

  it("counts captures made by this side", () => {
    const game = new Chess();
    for (const san of ["e4", "d5", "exd5"]) game.move(san);
    const { host } = header(game, Color.White);
    expect(host.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe(
      "Took 1 pawn, up 1"
    );
  });

  it("does not mark the turn when showTurn is off", () => {
    const { host } = header(new Chess(), Color.White, { showTurn: false });
    expect(host.textContent).not.toContain("to move");
  });
});

import { describe, expect, it } from "vitest";
import { analyseCoverage, reachOf } from "./coverage";
import { planLine, planNote, planRemoval } from "./edit";
import { compareGames, gameLine, ownResults, type SavedGame } from "./games";
import { buildGraph, ownMovesAfter } from "./graph";
import { buildMap, findNode, layoutMap } from "./map";
import { exportRepertoirePgn, parseRepertoirePgn, planImport } from "./pgn";
import {
  answerItem,
  createQueue,
  openItems,
  pickLine,
  planPractice,
  planSession,
  summarise,
} from "./session";
import { cardId, cardsOf, gradeCard, stateOfMove } from "./srs";
import { graphOf, keyAfter, NOW, sharesOf, uciLine } from "./testing";
import { moveId, START_KEY, type RepertoireMove } from "./types";

const dataOf = (graph: ReturnType<typeof graphOf>) =>
  [...graph.moves.values()].map((m) => m.data);

const find = (graph: ReturnType<typeof graphOf>, line: string) => {
  const sans = line.split(" ");
  const before = sans.slice(0, -1).join(" ");
  const uci = uciLine(line).at(-1) as string;
  const move = graph.moves.get(moveId(graph.side, keyAfter(before), uci));
  if (!move) throw new Error(`${line} is not recorded`);
  return move;
};

const later = (days: number) =>
  new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + days, 12);

describe("graph", () => {
  it("merges transpositions into one position", () => {
    const graph = graphOf("w", ["d4 Nf6 c4 e6 Nc3", "c4 Nf6 d4 e6 Nc3"]);
    expect(find(graph, "d4 Nf6 c4").toKey).toBe(find(graph, "c4 Nf6 d4").toKey);
    // 1. c4 was added last and is the main move; 1. d4 is set aside.
    expect(graph.positions.get(START_KEY)?.main?.san).toBe("c4");
  });

  it("ignores the other side and records that are not legal", () => {
    const graph = graphOf("w", ["e4 e5"]);
    const broken: RepertoireMove = {
      v: 1,
      side: "w",
      key: START_KEY,
      uci: "e2e5",
      addedAt: "",
    };
    const black = { ...broken, side: "b" as const, uci: "e2e4" };
    expect(
      buildGraph([...dataOf(graph), broken, black, null], "w").moves.size
    ).toBe(2);
  });

  it("takes the latest choice as the main move when two devices disagree", () => {
    const a = graphOf("w", ["e4"], NOW);
    const b = graphOf("w", ["d4"], later(1));
    const one = buildGraph([...dataOf(a), ...dataOf(b)], "w");
    const two = buildGraph([...dataOf(b), ...dataOf(a)], "w");
    expect(one.positions.get(START_KEY)?.main?.san).toBe("d4");
    expect(two.positions.get(START_KEY)?.main?.san).toBe("d4");
  });
});

describe("editing", () => {
  it("sets the old main move aside with its line, and can take it back", () => {
    let graph = graphOf("w", ["e4 e5 Nf3 Nc6 Bc4", "e4 c5 Nf3"]);
    const plan = planLine(graph, uciLine("d4"), NOW);
    expect(plan.setAside.map((m) => m.san)).toEqual(["e4"]);
    graph = buildGraph(
      [...dataOf(graph), ...plan.change.put.map((p) => p.data)],
      "w"
    );
    expect(graph.ownMoves.map((m) => m.san)).toEqual(["d4"]);
    const back = planLine(graph, uciLine("e4"), NOW).change.put;
    const again = buildGraph(
      [
        ...dataOf(graph).filter((d) => d.uci !== "e2e4"),
        ...back.map((p) => p.data),
      ],
      "w"
    );
    expect(again.ownMoves).toHaveLength(4);
  });

  it("writes nothing for a line that is already there", () => {
    const graph = graphOf("w", ["e4 e5 Nf3"]);
    expect(planLine(graph, uciLine("e4 e5 Nf3"), NOW).change.put).toEqual([]);
  });

  it("removes what only the move leads to and keeps transpositions", () => {
    const graph = graphOf("b", ["d4 d5 c4 e6 Nf3 Nf6", "Nf3 d5 d4 Nf6 c4 e6"]);
    // After 1. d4 d5 2. c4 e6 3. Nf3 the position after 3... Nf6 is also
    // reached through 1. Nf3.
    const shared = find(graph, "Nf3 d5 d4 Nf6 c4 e6");
    const plan = planRemoval(graph, find(graph, "d4").id);
    expect(plan.change.remove).not.toContain(shared.id);
    expect(plan.change.remove).toContain(find(graph, "d4 d5 c4 e6 Nf3").id);
    expect(plan.ownAfter).toBe(3);
  });

  it("names the set aside move that takes over", () => {
    const graph = graphOf("w", ["d4"], NOW);
    const both = buildGraph(
      [...dataOf(graph), ...dataOf(graphOf("w", ["e4"], later(1)))],
      "w"
    );
    expect(planRemoval(both, find(both, "e4").id).successor?.san).toBe("d4");
  });

  it("stores, trims and clears a note", () => {
    const move = find(graphOf("w", ["e4"]), "e4");
    expect(planNote(move, "  space  ").put[0].data.note).toBe("space");
    expect(planNote(move, " ").put).toEqual([]);
    const noted = { ...move, note: "x", data: { ...move.data, note: "x" } };
    expect(planNote(noted, "").put[0].data).not.toHaveProperty("note");
  });
});

describe("coverage", () => {
  const shares = sharesOf({
    e4: { c5: 60, e5: 40 },
    "e4 c5 Nf3": { d6: 50, Nc6: 50 },
    "e4 e5 Nf3": { Nc6: 90, Nf6: 10 },
  });

  it("follows master frequencies move by move", () => {
    const graph = graphOf("w", ["e4 c5 Nf3 d6 d4", "e4 e5 Nf3 Nc6 Bc4"]);
    const { curve, gaps } = analyseCoverage(graph, shares, 3);
    expect(curve[0]).toBe(1);
    expect(curve[1]).toBe(1);
    // 0.6 * 0.5 + 0.4 * 0.9
    expect(curve[2]).toBeCloseTo(0.66);
    expect(gaps.map((g) => [g.reply?.san, g.move])).toEqual([
      ["Nc6", 3],
      ["Nf6", 3],
    ]);
    expect(gaps[0].probability).toBeCloseTo(0.3);
    expect(gaps[0].sans).toEqual(["e4", "c5", "Nf3"]);
    expect(gaps[1].probability).toBeCloseTo(0.04);
  });

  it("covered share and gaps add up to everything", () => {
    const graph = graphOf("w", ["e4 c5 Nf3 d6 d4"]);
    const { curve, gaps } = analyseCoverage(graph, shares, 3);
    const lost = gaps.reduce((sum, g) => sum + g.probability, 0);
    expect(curve[2] + lost).toBeCloseTo(1);
  });

  it("tells a missing answer from a missing reply, and an empty start", () => {
    const graph = graphOf("w", ["e4 c5"]);
    const { gaps, curve } = analyseCoverage(graph, shares, 2);
    expect(gaps.map((g) => g.kind)).toEqual(["answer", "reply"]);
    expect(curve[1]).toBe(0);
    const empty = analyseCoverage(graphOf("w", []), shares, 2);
    expect(empty.curve).toEqual([0, 0]);
    expect(empty.gaps[0].kind).toBe("first");
  });

  it("says how much of the figure lies past the end of the data", () => {
    const graph = graphOf("w", ["e4 c5 Nf3 d6 d4", "e4 e5 Nf3"]);
    const { curve, beyond } = analyseCoverage(graph, shares, 4);
    expect(beyond[2]).toBe(0);
    expect(beyond[3]).toBeCloseTo(0.3);
    expect(curve[3]).toBeCloseTo(0.3);
  });

  it("counts a transposition into a known position as covered", () => {
    const black = sharesOf({
      "": { d4: 50, Nf3: 50 },
      "d4 d5": { Nf3: 100 },
      "Nf3 d5": { d4: 100 },
    });
    const graph = graphOf("b", ["d4 d5 Nf3 Nf6", "Nf3 d5"]);
    expect(analyseCoverage(graph, black, 2).curve[1]).toBeCloseTo(1);
  });

  it("gives the chance of reaching each position", () => {
    const graph = graphOf("w", ["e4 c5 Nf3 d6 d4", "e4 e5 Nf3"]);
    const reach = reachOf(graph, shares);
    expect(reach.get(keyAfter("e4 c5"))).toBeCloseTo(0.6);
    expect(reach.get(keyAfter("e4 c5 Nf3 d6"))).toBeCloseTo(0.3);
  });
});

describe("map", () => {
  const shares = sharesOf({
    e4: { c5: 60, e5: 38, a6: 1, h6: 1 },
    "e4 c5 Nf3": { d6: 50, Nc6: 50 },
  });
  const graph = graphOf("w", ["e4 c5 Nf3 d6 d4", "e4 e5"]);
  const map = buildMap(graph, shares, new Map(), NOW, 4);

  it("pairs each reply with its answer and marks what is missing", () => {
    expect(map).toHaveLength(1);
    expect(map[0].children.map((n) => [n.reply?.san, n.state])).toEqual([
      ["c5", "new"],
      ["e5", "gap"],
      ["a6", "gap"],
      ["h6", "gap"],
    ]);
    expect(findNode(map, map[0].children[0].id)?.answer?.san).toBe("Nf3");
  });

  it("lays widths out by frequency and joins what is too narrow", () => {
    const cells = layoutMap(map, { width: 1000, minCell: 40 });
    const row1 = cells.filter((c) => c.row === 1);
    expect(row1.map((c) => Math.round(c.width))).toEqual([600, 380, 20]);
    expect(row1[2].nodes).toHaveLength(2);
    expect(row1[2].x).toBeCloseTo(980);
    for (const c of cells) expect(c.x + c.width).toBeLessThanOrEqual(1000.01);
  });

  it("is empty for an empty repertoire", () => {
    expect(buildMap(graphOf("b", []), shares, new Map(), NOW, 4)).toEqual([]);
  });

  it("counts moves past the end of the master games", () => {
    const deep = graphOf("w", ["e4 e5 Nf3 Nc6 Bc4"]);
    const node = buildMap(deep, shares, new Map(), NOW, 4)[0].children.find(
      (n) => n.reply?.san === "e5"
    );
    expect(node?.children[0]).toMatchObject({ state: "beyond", hidden: 1 });
  });
});

describe("spaced repetition", () => {
  const move = { ...find(graphOf("w", ["e4"]), "e4"), side: "w" as const };

  it("climbs 1, 3, 7, 16, 35 days and further", () => {
    let card = gradeCard(move, undefined, true, NOW);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const at = new Date(card.due);
      days.push(
        Math.ceil((at.getTime() - Date.parse(card.lastReviewedAt)) / 864e5)
      );
      card = gradeCard(move, card, true, new Date(at.getTime() + 12 * 36e5));
    }
    expect(days).toEqual([1, 3, 7, 16, 35, 75, 150]);
  });

  it("does not advance on early practice", () => {
    const card = gradeCard(move, undefined, true, NOW);
    expect(gradeCard(move, card, true, NOW)).toBe(card);
  });

  it("a miss comes back tomorrow and halves the interval reached", () => {
    const card = { ...gradeCard(move, undefined, true, NOW), box: 5 };
    const missed = gradeCard(move, card, false, NOW);
    expect(missed.box).toBe(2);
    expect(missed.lapses).toBe(1);
    expect(new Date(missed.due).getDate()).toBe(later(1).getDate());
  });

  it("tells new, due and learned apart and ignores other card kinds", () => {
    const card = gradeCard(move, undefined, true, NOW);
    const cards = cardsOf([card, { kind: "puzzle", box: 1, due: "" }, null]);
    expect(cards.size).toBe(1);
    expect(stateOfMove(move, new Map(), NOW)).toBe("new");
    expect(stateOfMove(move, cards, NOW)).toBe("learned");
    expect(stateOfMove(move, cards, later(1))).toBe("due");
  });
});

describe("training session", () => {
  const graph = graphOf("w", ["e4 c5 Nf3 d6 d4", "e4 e5 Nf3 Nc6 Bc4"]);
  const shares = sharesOf({
    e4: { c5: 30, e5: 70 },
    "e4 c5 Nf3": { d6: 100 },
    "e4 e5 Nf3": { Nc6: 100 },
  });
  const reach = reachOf(graph, shares);
  const weight = () => 1;

  it("asks due moves first, then new ones by how likely they are", () => {
    const e4 = find(graph, "e4 e5 Nf3 Nc6 Bc4");
    const card = gradeCard({ ...e4, side: "w" }, undefined, true, later(-3));
    const plan = planSession(graph, new Map([[cardId(e4), card]]), reach, NOW, {
      maxNew: 3,
    });
    expect(plan.map((t) => [t.kind, t.move.san])).toEqual([
      ["review", "Bc4"],
      ["new", "e4"],
      ["new", "Nf3"],
      ["new", "Nf3"],
    ]);
    expect(plan[2].move.key).toBe(keyAfter("e4 e5"));
  });

  it("can be limited to one branch", () => {
    const plan = planSession(graph, new Map(), reach, NOW, {
      maxNew: 20,
      under: keyAfter("e4 c5"),
    });
    expect(plan.map((t) => t.move.san)).toEqual(["Nf3", "d4"]);
  });

  it("teaches, asks, and closes everything whatever the dice say", () => {
    for (const roll of [0, 0.3, 0.6, 0.999]) {
      let queue = createQueue(
        planSession(graph, new Map(), reach, NOW, { maxNew: 20 })
      );
      const passed: string[] = [];
      let lines = 0;
      while (openItems(queue).length > 0) {
        expect(++lines).toBeLessThan(20);
        const line = pickLine(graph, queue, weight, () => roll);
        expect(line.at(-1)?.asked).toBe(true);
        for (const step of line.filter((s) => s.asked)) {
          const answer = answerItem(queue, step.move.id, true);
          queue = answer.queue;
          if (answer.grade === "pass") passed.push(step.move.id);
        }
      }
      expect(new Set(passed).size).toBe(5);
      expect(summarise(queue)).toMatchObject({ learned: 5, reviews: 0 });
    }
  });

  it("grades a review once and asks a missed move again", () => {
    const e4 = find(graph, "e4");
    let queue = createQueue([{ move: e4, kind: "review" }]);
    const miss = answerItem(queue, e4.id, false);
    expect(miss.grade).toBe("miss");
    queue = miss.queue;
    expect(answerItem(queue, e4.id, false).grade).toBeUndefined();
    expect(pickLine(graph, queue, weight, () => 0)).toHaveLength(1);
    const right = answerItem(queue, e4.id, true);
    expect(right.grade).toBeUndefined();
    expect(openItems(right.queue)).toEqual([]);
    expect(summarise(right.queue)).toMatchObject({ reviews: 1, firstTry: 0 });
  });

  it("only plays replies that lead to an open move", () => {
    const target = find(graph, "e4 c5 Nf3 d6 d4");
    const queue = createQueue([{ move: target, kind: "review" }]);
    const line = pickLine(graph, queue, weight, () => 0.99);
    expect(line.map((s) => s.move.san)).toEqual([
      "e4",
      "c5",
      "Nf3",
      "d6",
      "d4",
    ]);
    expect(line.filter((s) => s.asked)).toHaveLength(1);
  });

  it("chooses replies as often as masters do", () => {
    const queue = createQueue(
      planSession(graph, new Map(), reach, NOW, { maxNew: 20 })
    );
    const share = (m: { san: string }) => (m.san === "e5" ? 0.7 : 0.3);
    const second = (roll: number) =>
      pickLine(graph, queue, share, () => roll)[1].move.san;
    const rolls = Array.from({ length: 100 }, (_, i) => second(i / 100));
    expect(rolls.filter((s) => s === "e5").length).toBeGreaterThanOrEqual(69);
    expect(rolls.filter((s) => s === "e5").length).toBeLessThanOrEqual(71);
  });

  it("practises the weakest known moves when nothing is due", () => {
    const e4 = find(graph, "e4");
    const nf3 = find(graph, "e4 e5 Nf3");
    const cards = new Map([
      [
        cardId(e4),
        { ...gradeCard({ ...e4, side: "w" }, undefined, true, NOW), box: 4 },
      ],
      [cardId(nf3), gradeCard({ ...nf3, side: "w" }, undefined, true, NOW)],
    ]);
    expect(
      planPractice(graph, cards, { max: 5 }).map((t) => t.move.san)
    ).toEqual(["Nf3", "e4"]);
  });
});

describe("PGN", () => {
  const graph = graphOf("b", [
    "e4 c6 d4 d5 e5 Bf5",
    "e4 c6 d4 d5 exd5 cxd5",
    "d4 d5 Nf3 Nf6 c4 e6",
    "Nf3 d5 d4 Nf6",
  ]);

  it("exports one game with variations and reads it back the same", () => {
    const pgn = exportRepertoirePgn(graph);
    expect(pgn.match(/\[Event /g)).toHaveLength(1);
    const back = parseRepertoirePgn(pgn, "b");
    const plan = planImport(buildGraph([], "b"), back, "mine", NOW);
    const copy = buildGraph(
      plan.change.put.map((p) => p.data),
      "b"
    );
    expect([...copy.moves.keys()].sort()).toEqual(
      [...graph.moves.keys()].sort()
    );
    expect(copy.ownMoves.map((m) => m.id).sort()).toEqual(
      graph.ownMoves.map((m) => m.id).sort()
    );
    expect(copy.ownMoves.every((m) => !m.note)).toBe(true);
  });

  it("keeps the owner's choice on a conflict unless told otherwise", () => {
    const file = parseRepertoirePgn(
      "1. e4 e5 (1... c6 {solid [%clk 0:01]}) *",
      "b"
    );
    const mine = planImport(graph, file, "mine", NOW);
    expect(mine).toMatchObject({ conflicts: 1, added: 1 });
    const after = (plan: typeof mine) =>
      buildGraph(
        [
          ...dataOf(graph).filter(
            (d) =>
              !plan.change.put.some((p) => p.id === moveId("b", d.key, d.uci))
          ),
          ...plan.change.put.map((p) => p.data),
        ],
        "b"
      ).positions.get(keyAfter("e4"));
    expect(after(mine)?.main?.san).toBe("c6");
    expect(after(mine)?.main?.note).toBe("solid");
    const theirs = planImport(graph, file, "file", later(1));
    expect(after(theirs)?.main?.san).toBe("e5");
  });

  it("reports what it left out", () => {
    const parsed = parseRepertoirePgn(
      '[Event "a"]\n\n1. e4 e5 *\n\n[Event "b"]\n[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/8/4K2R w K - 0 1"]\n\n1. O-O *\n\n[Event "c"]\n\n1. e4 Kxe4 *\n',
      "w"
    );
    expect(parsed).toMatchObject({ games: 1, setUp: 1, unreadable: 1 });
  });
});

describe("in your games", () => {
  const graph = graphOf("w", ["e4 e5 Nf3 Nc6 Bc4", "e4 c5 Nf3"]);
  let next = 1;
  const game = (moves: string, result = "1-0"): SavedGame => {
    const id = next++;
    return {
      id,
      pgn: `[Result "${result}"]\n\n${moves} ${result}`,
      white: { name: "You" },
      black: { name: "Rival" },
      result,
    };
  };
  const lines = [
    game("1. e4 e5 2. Nf3 Nc6 3. Bb5 a6"),
    game("1. e4 e5 2. Nf3 d6 3. d4", "0-1"),
    game("1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5"),
    game("1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6"),
    game("1. Nf3 Nc6 2. e4 e5 3. Bc4"),
  ].map((g) => gameLine(g, []));

  it("finds who left first, what was played and what was prepared", () => {
    const report = compareGames(
      lines.filter((l) => l !== undefined),
      graph
    );
    expect(report.compared).toBe(5);
    expect(
      report.departures.map((d) => [d.who, d.ply, d.played.san, d.expected])
    ).toEqual([
      ["you", 4, "Bb5", ["Bc4"]],
      ["opponent", 3, "d6", ["Nc6"]],
      ["you", 4, "Bb5", ["Bc4"]],
    ]);
    expect(report.departures[0].times).toBe(2);
    // Past the end of a line, and another move order into the repertoire.
    expect(report.followed).toBe(2);
  });

  it("counts the owner's results by move", () => {
    const results = ownResults(
      lines.filter((l) => l !== undefined),
      "w"
    );
    expect(results.get(START_KEY)?.get("e2e4")).toEqual({
      games: 4,
      wins: 3,
      draws: 0,
      losses: 1,
    });
  });

  it("skips games whose side is unknown", () => {
    const other = { ...game("1. e4 e5"), white: { name: "A" } };
    expect(gameLine(other, [])).toBeUndefined();
  });
});

describe("own moves after a move", () => {
  it("counts the line behind it", () => {
    const graph = graphOf("w", ["e4 e5 Nf3 Nc6 Bc4", "e4 c5 Nf3"]);
    expect(ownMovesAfter(graph, find(graph, "e4"))).toBe(3);
    expect(ownMovesAfter(graph, find(graph, "e4 c5"))).toBe(1);
  });
});

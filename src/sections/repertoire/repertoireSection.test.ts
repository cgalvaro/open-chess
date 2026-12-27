import { describe, expect, it } from "vitest";
import { graphOf, keyAfter, sharesOf, uciLine } from "@/lib/repertoire/testing";
import type { ExplorerPosition } from "@/lib/explorer";
import type { GameLine } from "@/lib/repertoire";
import { ownResults } from "@/lib/repertoire";
import { candidatesAt, scoreOf, suggestReplies } from "./candidates";
import { placeHref, readLine, readPlace } from "./path";
import { chance, duration, numbered, plural } from "./words";

const at = (line: string, replies: Record<string, number>) =>
  sharesOf({ [line]: replies }).get(keyAfter(line)) as ExplorerPosition;

const game = (id: number, sans: string, outcome: GameLine["outcome"]) => {
  const list = sans.split(" ");
  return {
    id,
    side: "w",
    outcome,
    opponent: "Someone",
    date: undefined,
    ucis: uciLine(sans),
    sans: list,
    keys: list.map((_, i) => keyAfter(list.slice(0, i).join(" "))),
  } as GameLine;
};

describe("candidatesAt", () => {
  const graph = graphOf("w", ["e4 e5 Nc3", "e4 e5 Nf3", "e4 c5"]);

  it("merges the masters, the owner's games and the repertoire", () => {
    const own = ownResults(
      [game(1, "e4 e5 Nc3", "win"), game(2, "e4 e5 d3", "loss")],
      "w"
    );
    const list = candidatesAt(
      graph,
      keyAfter("e4 e5"),
      at("e4 e5", { Nf3: 90, Nc3: 5, Bc4: 5 }),
      own
    );
    const by = Object.fromEntries(list.map((c) => [c.san, c]));
    expect(list[0].san).toBe("Nf3");
    expect(by.Nf3.status).toBe("main");
    expect(by.Nc3.status).toBe("aside");
    expect(by.Bc4.status).toBe("none");
    expect(by.d3.masters).toBeUndefined();
    expect(scoreOf(by.Nc3.mine!)).toBe(100);
    expect(scoreOf(by.d3.mine!)).toBe(0);
  });

  it("suggests only common replies that are not in the repertoire", () => {
    const masters = at("e4", { e5: 50, c5: 30, e6: 17, a6: 3 });
    const list = candidatesAt(graph, keyAfter("e4"), masters, new Map());
    expect(list.map((c) => [c.san, c.status])).toEqual([
      ["e5", "covered"],
      ["c5", "open"],
      ["e6", "none"],
      ["a6", "none"],
    ]);
    expect(suggestReplies(list, masters).map((c) => c.san)).toEqual(["e6"]);
  });
});

describe("the address", () => {
  it("round-trips a place, promotions included", () => {
    const sans = "e4 d5 exd5 c6 dxc6 Qd7 cxb7 Qe6+ Be2 a6 bxa8=Q".split(" ");
    const href = placeHref({ side: "b", view: "build", sans });
    const query = Object.fromEntries(
      new URL(href, "http://x").searchParams.entries()
    );
    const place = readPlace(query);
    expect(place.side).toBe("b");
    expect(place.view).toBe("build");
    expect(place.line.sans).toEqual(sans);
    expect(place.line.ucis.at(-1)).toBe("b7a8q");
    expect(place.line.fens).toHaveLength(sans.length + 1);
  });

  it("falls back to the overview and cuts a line at an illegal move", () => {
    expect(readPlace({ view: "nonsense" }).view).toBe("overview");
    expect(readLine(["e4", "Ke4", "e5"]).sans).toEqual(["e4"]);
    expect(placeHref({ side: "w" })).toBe("/repertoire?side=white");
  });
});

describe("words", () => {
  it("never rounds a chance to a certainty or to nothing", () => {
    expect(chance(0.996)).toBe("99%");
    expect(chance(1)).toBe("100%");
    expect(chance(0.0004)).toBe("under 0.1%");
    expect(chance(0)).toBe("0%");
    expect(chance(0.0234)).toBe("2.3%");
  });
  it("counts, numbers and times", () => {
    expect(plural(1, "move")).toBe("1 move");
    expect(plural(2, "reply", "replies")).toBe("2 replies");
    expect(numbered("c5", 1)).toBe("1... c5");
    expect(duration(72_400)).toBe("1 min 12 s");
  });
});

import { describe, expect, it } from "vitest";
import type { PlanRow } from "./hooks";
import { withoutHeroDuplicate } from "./planDedupe";

const row = (kind: PlanRow["kind"], href: string): PlanRow => ({
  kind,
  icon: "learn",
  title: kind,
  meta: "",
  state: "todo",
  chip: "To do",
  href,
});

describe("withoutHeroDuplicate", () => {
  const rows = [
    row("puzzles", "/puzzles"),
    row("lesson", "/learn/lesson?id=1"),
  ];
  it("drops the row that shares the hero destination", () => {
    expect(
      withoutHeroDuplicate(rows, "/learn/lesson?id=1").map((r) => r.kind)
    ).toEqual(["puzzles"]);
  });
  it("keeps everything otherwise", () => {
    expect(withoutHeroDuplicate(rows, "/play")).toHaveLength(2);
    expect(withoutHeroDuplicate(rows, undefined)).toHaveLength(2);
  });
});

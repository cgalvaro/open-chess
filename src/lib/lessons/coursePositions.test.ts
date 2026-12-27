import { readFileSync } from "node:fs";
import { validateFen } from "chess.js";
import { describe, expect, it } from "vitest";
import { COURSE_POSITIONS } from "./coursePositions";

describe("the course positions", () => {
  it("has a legal position for every course of the catalogue", () => {
    const { courses } = JSON.parse(
      readFileSync("public/lessons/catalogue.json", "utf8")
    ) as { courses: { id: string }[] };
    for (const { id } of courses) {
      expect(COURSE_POSITIONS[id], id).toBeDefined();
      expect(validateFen(COURSE_POSITIONS[id].fen).ok, id).toBe(true);
    }
  });
});

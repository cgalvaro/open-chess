import { describe, expect, it } from "vitest";
import { lichessGameIdFromUrl } from "./gameId";

describe("lichessGameIdFromUrl", () => {
  it("reads the 8-character id from game URLs", () => {
    expect(lichessGameIdFromUrl("https://lichess.org/AbCd1234")).toBe(
      "AbCd1234"
    );
    expect(lichessGameIdFromUrl("https://lichess.org/AbCd1234wxyz")).toBe(
      "AbCd1234"
    );
    expect(lichessGameIdFromUrl("https://lichess.org/AbCd1234/black")).toBe(
      "AbCd1234"
    );
    expect(lichessGameIdFromUrl("https://lichess.org/AbCd1234#32")).toBe(
      "AbCd1234"
    );
    expect(lichessGameIdFromUrl(" lichess.org/AbCd1234 ")).toBe("AbCd1234");
  });

  it("ignores other pages and sites", () => {
    expect(lichessGameIdFromUrl(undefined)).toBeUndefined();
    expect(lichessGameIdFromUrl("Chess.com")).toBeUndefined();
    expect(
      lichessGameIdFromUrl("https://lichess.org/training/AbCd1")
    ).toBeUndefined();
    expect(
      lichessGameIdFromUrl("https://lichess.org/@/fixture_user")
    ).toBeUndefined();
    expect(
      lichessGameIdFromUrl("https://lichess.org/study/AbCd1234")
    ).toBeUndefined();
    expect(
      lichessGameIdFromUrl("https://example.org/AbCd1234")
    ).toBeUndefined();
  });
});

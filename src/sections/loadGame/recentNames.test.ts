import { describe, expect, it } from "vitest";
import { withoutRecentSearch, withRecentSearch } from "./recentNames";

describe("withRecentSearch", () => {
  it("keeps the owner first and puts the search right after", () => {
    expect(withRecentSearch(["me", "a", "b"], "b")).toEqual(["me", "b", "a"]);
    expect(withRecentSearch(["me"], " Hikaru ")).toEqual(["me", "Hikaru"]);
  });

  it("changes nothing for the owner's own name or with no owner linked", () => {
    expect(withRecentSearch(["Me", "a"], "me")).toEqual(["Me", "a"]);
    expect(withRecentSearch([], "someone")).toEqual([]);
  });

  it("keeps at most eight names", () => {
    const list = ["me", "1", "2", "3", "4", "5", "6", "7"];
    expect(withRecentSearch(list, "new")).toEqual([
      "me",
      "new",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
    ]);
  });
});

describe("withoutRecentSearch", () => {
  it("never forgets the owner", () => {
    expect(withoutRecentSearch(["me", "a"], "me")).toEqual(["me", "a"]);
    expect(withoutRecentSearch(["me", "a"], "a")).toEqual(["me"]);
  });
});

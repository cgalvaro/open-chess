import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryStorage } from "@/lib/storage/testing";
import {
  getAccountUsername,
  isMyName,
  parseUsernameList,
  setAccountUsername,
  withPrimaryUsername,
} from "./accountsStore";

beforeEach(() => vi.stubGlobal("localStorage", createMemoryStorage()));
afterEach(() => vi.unstubAllGlobals());

describe("account usernames", () => {
  it("reads the format the import dialogs write", () => {
    localStorage.setItem("chesscom-username", JSON.stringify("Daro, friend"));
    expect(getAccountUsername("chesscom")).toBe("Daro");
    expect(parseUsernameList("not json")).toEqual(["not json"]);
    expect(parseUsernameList(null)).toEqual([]);
  });

  it("puts the owner's name first without duplicates", () => {
    expect(withPrimaryUsername(["a", "Me", "b"], "me")).toBe("me,a,b");
    setAccountUsername("lichess", "daro");
    setAccountUsername("lichess", "other");
    setAccountUsername("lichess", "Daro");
    expect(JSON.parse(localStorage.getItem("lichess-username")!)).toBe(
      "Daro,other"
    );
  });

  it("recognises the owner in games", () => {
    setAccountUsername("chesscom", "DaroPlays");
    expect(isMyName("daroplays")).toBe(true);
    expect(isMyName("Magnus")).toBe(false);
    expect(isMyName(undefined)).toBe(false);
  });
});

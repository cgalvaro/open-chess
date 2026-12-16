import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addGame, deleteGame } from "@/lib/storage/games";
import { resetStorageForTests } from "@/lib/storage/testing";
import { loadTree, writePgn } from "@/lib/tree";
import { findStoredGame, findStoredMatch } from "./duplicates";

const UUID = "0f6c8c2e-1b2a-11ef-9a43-6cfe544c0428";
const pgnWithLink = (link: string) =>
  `[Event "Live Chess"]\n[Site "Chess.com"]\n[Link "${link}"]\n\n1. e4 e5 *`;

describe("findStoredMatch", () => {
  it("finds the auto-imported copy of a pasted chess.com PGN by its game link", () => {
    const pasted = pgnWithLink("https://www.chess.com/game/live/123456789");
    const known = [
      { id: 1, uid: "other", pgn: "1. d4 *" },
      {
        id: 7,
        uid: `chesscom-${UUID}`,
        url: "https://www.chess.com/game/live/123456789",
        chessComUuid: UUID,
        pgn: "1. e4 e5 *",
      },
    ];
    expect(findStoredMatch(pasted, known)).toEqual({
      kind: "live",
      id: 7,
      uid: `chesscom-${UUID}`,
    });
  });

  it("matches by the uuid in the Link header too", () => {
    const pasted = pgnWithLink(`https://www.chess.com/analysis/game/${UUID}`);
    const known = [{ id: 3, uid: "u3", chessComUuid: UUID.toUpperCase() }];
    expect(findStoredMatch(pasted, known)?.kind).toBe("live");
  });

  it("reports a deleted game when only a tombstone matches", () => {
    const pasted = pgnWithLink("https://www.chess.com/game/daily/42");
    const known = [
      {
        id: 4,
        uid: "u4",
        url: "https://www.chess.com/game/daily/42",
        deleted: true,
      },
    ];
    expect(findStoredMatch(pasted, known)).toEqual({ kind: "deleted" });
  });

  it("never matches a PGN without a site link", () => {
    const known = [{ id: 1, uid: "u1", pgn: "1. e4 e5 *" }];
    expect(findStoredMatch("1. e4 e5 *", known)).toBeUndefined();
  });
});

const lichessPgn = (site: string) =>
  `[Event "Rated blitz game"]\n[Site "${site}"]\n[White "Fixture_Rook"]\n[Black "Fixture_Pawn"]\n[Result "*"]\n\n1. e4 e5 *`;

describe("findStoredMatch with Lichess games", () => {
  it("matches a Lichess game by the id in its Site header", () => {
    const known = [
      { id: 2, uid: "u2", pgn: lichessPgn("https://lichess.org/AbCd1234") },
    ];
    expect(
      findStoredMatch(lichessPgn("https://lichess.org/AbCd1234"), known)
    ).toEqual({
      kind: "live",
      id: 2,
      uid: "u2",
    });
  });

  it("matches the stored site or url field and the player view URL", () => {
    expect(
      findStoredMatch(lichessPgn("https://lichess.org/AbCd1234"), [
        { id: 5, uid: "u5", site: "https://lichess.org/AbCd1234wxyz" },
      ])?.kind
    ).toBe("live");
    expect(
      findStoredMatch(lichessPgn("https://lichess.org/AbCd1234"), [
        {
          id: 6,
          uid: "u6",
          url: "https://lichess.org/AbCd1234/black",
          deleted: true,
        },
      ])
    ).toEqual({ kind: "deleted" });
  });

  it("keeps different and differently cased ids apart", () => {
    const known = [
      { id: 2, uid: "u2", pgn: lichessPgn("https://lichess.org/AbCd1234") },
    ];
    expect(
      findStoredMatch(lichessPgn("https://lichess.org/ZzZz9999"), known)
    ).toBeUndefined();
    expect(
      findStoredMatch(lichessPgn("https://lichess.org/abcd1234"), known)
    ).toBeUndefined();
  });

  it("does not take a chess.com game for a Lichess one", () => {
    const known = [
      { id: 2, uid: "u2", pgn: lichessPgn("https://lichess.org/AbCd1234") },
    ];
    expect(
      findStoredMatch(pgnWithLink("https://www.chess.com/game/live/123"), known)
    ).toBeUndefined();
  });
});

describe("findStoredGame with saved Lichess games", () => {
  beforeEach(resetStorageForTests);
  afterEach(resetStorageForTests);

  const save = (pgn: string) =>
    addGame({
      pgn: writePgn(loadTree(pgn)),
      site: "https://lichess.org/QwEr5678",
      white: { name: "Fixture_Rook" },
      black: { name: "Fixture_Pawn" },
    });

  it("finds the game saved from an earlier pick, then the tombstone", async () => {
    const pgn = lichessPgn("https://lichess.org/QwEr5678");
    expect(await findStoredGame(pgn)).toBeUndefined();
    const id = await save(pgn);
    expect(await findStoredGame(pgn)).toMatchObject({ kind: "live", id });
    await deleteGame(id);
    expect(await findStoredGame(pgn)).toEqual({ kind: "deleted" });
  });
});

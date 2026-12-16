import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { run } from "./fetch-chesscom.mjs";

const answer = (status, body = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => null },
  json: async () => body,
});

describe("fetch-chesscom", () => {
  it("treats an account with no archive yet as nothing to do", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "chesscom-"));
    try {
      const result = await run(
        { CHESSCOM_USERNAME: "someone", SYNC_ROOT: root },
        {
          fetchImpl: async (url) =>
            url.endsWith("/games/archives")
              ? answer(404)
              : answer(200, { username: "someone" }),
        }
      );
      expect(result).toEqual({
        created: 0,
        existing: 0,
        skipped: 0,
        months: 0,
      });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("still fails for a username that does not exist", async () => {
    await expect(
      run(
        { CHESSCOM_USERNAME: "someone", SYNC_ROOT: tmpdir() },
        { fetchImpl: async () => answer(404) }
      )
    ).rejects.toThrow("404");
  });
});

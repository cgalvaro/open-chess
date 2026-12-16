import { describe, expect, it } from "vitest";
import { ChessComError } from "@/lib/chesscom";
import {
  addedWords,
  backoffMs,
  describeChessComError,
  describeChessComStatus,
  FOCUS_INTERVAL_MS,
  START_INTERVAL_MS,
  shouldAutoSync,
} from "./chessComPolicy";

const base = {
  trigger: "start" as const,
  now: 10_000_000,
  enabled: true,
  online: true,
  failures: 0,
};

describe("backoffMs", () => {
  it("grows with failures and stops at an hour", () => {
    expect(backoffMs(0)).toBe(0);
    expect(backoffMs(1)).toBe(120_000);
    expect(backoffMs(2)).toBe(240_000);
    expect(backoffMs(20)).toBe(3_600_000);
  });
  it("waits longer for rate limits and for a wrong username", () => {
    expect(backoffMs(1, "rate-limited")).toBeGreaterThan(backoffMs(1));
    expect(backoffMs(1, "not-found")).toBe(6 * 3_600_000);
  });
});

describe("shouldAutoSync", () => {
  it("does nothing when off or offline", () => {
    expect(shouldAutoSync({ ...base, enabled: false })).toBe(false);
    expect(shouldAutoSync({ ...base, online: false })).toBe(false);
  });
  it("runs on start when it never ran", () => {
    expect(shouldAutoSync(base)).toBe(true);
  });
  it("waits for the focus interval after a good run", () => {
    const lastSyncAt = base.now - 5 * 60_000;
    expect(shouldAutoSync({ ...base, trigger: "focus", lastSyncAt })).toBe(
      false
    );
    expect(
      shouldAutoSync({
        ...base,
        trigger: "focus",
        lastSyncAt: base.now - FOCUS_INTERVAL_MS,
      })
    ).toBe(true);
  });
  it("does not repeat on start or reconnect within the start interval", () => {
    for (const trigger of ["start", "online"] as const) {
      const lastSyncAt = base.now - 60 * 60_000;
      expect(shouldAutoSync({ ...base, trigger, lastSyncAt })).toBe(false);
      expect(
        shouldAutoSync({
          ...base,
          trigger,
          lastSyncAt: base.now - START_INTERVAL_MS,
        })
      ).toBe(true);
    }
  });
  it("respects the backoff after errors", () => {
    const failing = {
      ...base,
      failures: 2,
      lastAttemptAt: base.now - 60_000,
    };
    expect(shouldAutoSync(failing)).toBe(false);
    expect(
      shouldAutoSync({ ...failing, lastAttemptAt: base.now - 300_000 })
    ).toBe(true);
  });
});

describe("messages", () => {
  it("turns library errors into plain sentences", () => {
    expect(
      describeChessComError(new ChessComError("not-found", "x", 404))
    ).toMatchObject({ code: "not-found" });
    expect(describeChessComError(new Error("boom")).code).toBe("unknown");
    expect(
      describeChessComError(new ChessComError("http", "x", 403)).code
    ).toBe("rate-limited");
    expect(describeChessComError(undefined).message).toMatch(/failed/);
  });
  it("says something true in the footer", () => {
    const now = Date.parse("2026-12-15T12:00:00Z");
    expect(describeChessComStatus({ phase: "off" })).toBeUndefined();
    expect(describeChessComStatus({ phase: "syncing" })).toBe(
      "Syncing chess.com"
    );
    expect(describeChessComStatus({ phase: "error" })).toBe(
      "chess.com sync failed"
    );
    expect(
      describeChessComStatus(
        { phase: "ok", lastSyncAt: "2026-12-15T11:55:00Z" },
        now
      )
    ).toBe("chess.com, 5 min ago");
    expect(describeChessComStatus({ phase: "idle" })).toBe("chess.com linked");
  });
  it("words the added count", () => {
    expect(addedWords(0)).toBe("No new games");
    expect(addedWords(1)).toBe("1 new game");
    expect(addedWords(12)).toBe("12 new games");
  });
});

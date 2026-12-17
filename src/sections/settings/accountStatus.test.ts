import { describe, expect, it } from "vitest";
import { accountStatus } from "./accountStatus";

const ago = (iso: string) => `ago(${iso})`;

describe("accountStatus", () => {
  it("never says Linked while the last sync failed", () => {
    const s = accountStatus(
      { phase: "error", errorCode: "network", lastSyncAt: "2026-01-01" },
      true,
      ago
    );
    expect(s.line).toBe("Couldn't reach chess.com, will retry");
    expect(s.chip).not.toBe("Linked");
  });
  it("maps a wrong name", () => {
    const s = accountStatus(
      { phase: "error", errorCode: "not-found" },
      true,
      ago
    );
    expect(s.alert).toBe(true);
    expect(s.line).toContain("check the spelling");
  });
  it("says saved, not synced yet before the first import", () => {
    expect(accountStatus({ phase: "idle" }, true, ago).line).toBe(
      "Saved, not synced yet"
    );
  });
  it("says linked with the last sync", () => {
    expect(
      accountStatus({ phase: "ok", lastSyncAt: "x" }, true, ago).line
    ).toBe("Linked, last synced ago(x)");
  });
});

// One status per account, in plain words. The chess.com import reports a
// phase and an error code; the settings page shows a single line for them so
// "Linked" and "could not reach" never appear side by side.
import type { ChessComSyncStatus } from "@/sections/appServices/chessComPolicy";

export type AccountTone = "ok" | "warn" | "danger" | "neutral" | "accent";

export interface AccountStatus {
  /** Short chip text. */
  chip: string;
  tone: AccountTone;
  /** The one sentence about the account. */
  line: string;
  /** Show the failure as an alert (a name that cannot work). */
  alert: boolean;
}

/** `ago` turns an ISO time into "5 min ago". */
export const accountStatus = (
  s: Pick<ChessComSyncStatus, "phase" | "errorCode" | "lastSyncAt">,
  auto: boolean,
  ago: (iso: string) => string
): AccountStatus => {
  if (!auto)
    return {
      chip: "Saved",
      tone: "neutral",
      line: "Saved, automatic import is off",
      alert: false,
    };
  switch (s.phase) {
    case "syncing":
      return {
        chip: "Importing",
        tone: "accent",
        line: "Importing your recent games",
        alert: false,
      };
    case "error": {
      const badName =
        s.errorCode === "not-found" || s.errorCode === "invalid-username";
      return badName
        ? {
            chip: "Check the name",
            tone: "danger",
            line: "chess.com has no player with that name, check the spelling",
            alert: true,
          }
        : {
            chip: "Will retry",
            tone: "warn",
            line: "Couldn't reach chess.com, will retry",
            alert: false,
          };
    }
    case "offline":
      return {
        chip: "Offline",
        tone: "warn",
        line: s.lastSyncAt
          ? `Linked, last synced ${ago(s.lastSyncAt)}. Offline now`
          : "Saved, will sync when you are back online",
        alert: false,
      };
    case "ok":
    case "idle":
    default:
      return s.lastSyncAt
        ? {
            chip: "Linked",
            tone: "ok",
            line: `Linked, last synced ${ago(s.lastSyncAt)}`,
            alert: false,
          }
        : {
            chip: "Saved",
            tone: "neutral",
            line: "Saved, not synced yet",
            alert: false,
          };
  }
};

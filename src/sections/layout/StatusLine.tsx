import { styled } from "@mui/material/styles";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { UiIcon } from "@/components/ui";
import { describeChessComStatus } from "@/sections/appServices/chessComPolicy";
import { appStatusAtom } from "@/sections/appServices/states";
import { RAIL } from "./navItem";
import { useShellStatus } from "./useShellStatus";

const Root = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: 2,
  marginTop: "var(--space-sm)",
  padding: "var(--space-sm) 12px 0",
  fontSize: "var(--text-xs)",
  lineHeight: 1.4,
  color: "var(--color-muted)",
  "& .state": { color: "var(--color-ink-2)" },
  "& [data-problem='true']": { color: "var(--color-error)" },
  "& .state[data-offline='true']": {
    color: "var(--color-warning)",
    fontWeight: 600,
  },
  ['[data-collapsed="true"] &']: {
    padding: "var(--space-sm) 0 0",
    alignItems: "center",
    width: 40,
  },
  [RAIL]: {
    "[data-shell-nav] &": {
      padding: "var(--space-sm) 0 0",
      alignItems: "center",
      width: 40,
    },
  },
});

const Text = styled("span")({
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  ['[data-collapsed="true"] &']: { display: "none" },
  [RAIL]: { "[data-shell-nav] &": { display: "none" } },
});

const RailIcon = styled("span")({
  display: "none",
  ['[data-collapsed="true"] &']: { display: "inline-flex" },
  [RAIL]: { "[data-shell-nav] &": { display: "inline-flex" } },
});

/** Connectivity, the local analysis engine and the chess.com import, in words. */
export function StatusLine() {
  const { online, engineLabel } = useShellStatus();
  const { chessCom } = useAtomValue(appStatusAtom);
  // The "synced 5 min ago" words age, so re-read them now and then.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const state = online ? "Online" : "Offline";
  const importLine = describeChessComStatus(chessCom, now);
  return (
    <Root
      role="status"
      aria-live="polite"
      title={[state, engineLabel, importLine].filter(Boolean).join(", ")}
    >
      <Text className="state" data-offline={online ? "false" : "true"}>
        {state}
      </Text>
      <Text>{engineLabel}</Text>
      {importLine && (
        <Text data-problem={chessCom.phase === "error" ? "true" : "false"}>
          {importLine}
        </Text>
      )}
      <RailIcon
        className="state"
        data-offline={online ? "false" : "true"}
        aria-label={state}
      >
        <UiIcon name={online ? "cpu" : "offline"} size={16} />
      </RailIcon>
    </Root>
  );
}

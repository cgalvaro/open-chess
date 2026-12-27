import { Button, FormControlLabel, Switch } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useAtom } from "jotai";
import { ProgressBar } from "@/components/ui";
import {
  autoReviewAtom,
  reviewer,
  startReviewing,
  useReviewer,
} from "./backgroundReview";
import { plural } from "./words";

const Desk = styled("div")({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--space-sm) var(--space-xl)",
  "& .said": {
    flex: "1 1 280px",
    minWidth: 0,
    margin: 0,
    fontSize: "var(--text-md)",
    lineHeight: 1.5,
    color: "var(--color-ink-2)",
    fontVariantNumeric: "tabular-nums",
  },
  "& .said b": { fontWeight: 600, color: "var(--color-ink)" },
  "& .bar": { display: "block", marginTop: "var(--space-xs)", maxWidth: 420 },
  "& .do": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "var(--space-xs) var(--space-lg)",
  },
});

/** What the background review is doing, how to start it and how to stop it. */
export function ReviewDesk({ waiting }: { waiting: number }) {
  const status = useReviewer();
  const [auto, setAuto] = useAtom(autoReviewAtom);
  const busy = status.state === "running" || status.state === "paused";
  if (!busy && !waiting && !status.error) {
    return (
      <Desk>
        <p className="said" role="status">
          Every game of yours is reviewed.
        </p>
        <AutoSwitch on={auto} set={setAuto} />
      </Desk>
    );
  }
  return (
    <Desk>
      <div className="said">
        {busy ? (
          <>
            <span role="status">
              <b>
                Reviewing game {Math.min(status.done + 1, status.total || 1)} of{" "}
                {status.total || waiting}
              </b>
              {status.current ? `, against ${status.current.label}` : ""}.
            </span>{" "}
            You can leave this page.
            <span className="bar">
              <ProgressBar
                value={
                  status.total
                    ? ((status.done + status.progress / 100) / status.total) *
                      100
                    : 0
                }
                label="Games reviewed"
              />
            </span>
          </>
        ) : status.error ? (
          <span role="alert">
            The review stopped: the engine could not run. {status.error}.
          </span>
        ) : status.state === "elsewhere" ? (
          <span role="status">Another tab is reviewing your games.</span>
        ) : (
          <>
            <b>{plural(waiting, "game")}</b> of yours{" "}
            {waiting === 1 ? "has" : "have"} no review yet. The engine reads
            them on this device while you do something else.
          </>
        )}
      </div>
      <div className="do">
        <AutoSwitch on={auto} set={setAuto} />
        {busy ? (
          <Button variant="outlined" onClick={reviewer.stop}>
            Stop
          </Button>
        ) : (
          <Button variant="contained" onClick={startReviewing}>
            Review {waiting === 1 ? "it" : "them"} now
          </Button>
        )}
      </div>
    </Desk>
  );
}

function AutoSwitch({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return (
    <FormControlLabel
      sx={{ minHeight: 44, mx: 0, gap: "var(--space-xs)" }}
      control={<Switch checked={on} onChange={(_, v) => set(v)} />}
      label="Review new games on their own"
    />
  );
}

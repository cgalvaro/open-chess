import { Box, Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import { PageTitle } from "@/components/pageTitle";
import {
  EmptyState,
  Scene,
  SceneContext,
  StickyActionBar,
} from "@/components/ui";
import { useLadderState } from "@/lib/bots";
import { shell } from "@/theme/tokens";
import { CustomGameDialog } from "./CustomGameDialog";
import { useGameInProgress } from "./hooks";
import { LadderList } from "./LadderList";
import {
  HowToBeat,
  NextOpponent,
  nextActionHref,
  nextActionLabel,
} from "./NextOpponent";
import { RatingSummary } from "./RatingSummary";

/* The page under the photograph: the climb, and beside a thin rule the
 * opponent's habit and your rating. */
const Columns = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 340px)",
  marginTop: "var(--space-2xl)",
  "& > .main": { minWidth: 0, paddingRight: "var(--space-2xl)" },
  "& > .aside": {
    minWidth: 0,
    paddingLeft: "var(--space-2xl)",
    borderLeft: "1px solid var(--color-rule-2)",
    display: "flex",
    flexDirection: "column",
    gap: "var(--space-2xl)",
  },
  "@media (max-width: 1099px)": {
    gridTemplateColumns: "minmax(0, 1fr)",
    rowGap: "var(--space-2xl)",
    "& > .main": { paddingRight: 0, order: 2 },
    "& > .aside": { paddingLeft: 0, borderLeft: 0, order: 1 },
  },
});

/**
 * /play: the bot ladder. The next opponent and the one action lead, the
 * climb follows, with the opponent's habit and your rating beside it. A custom game is the quiet
 * second way in. On phones the main action docks in the sticky bar.
 */
export default function LadderPage() {
  const router = useRouter();
  const { ladder, loading, error } = useLadderState();
  const { session: inProgress } = useGameInProgress();
  const [customOpen, setCustomOpen] = useState(false);
  const dialogOpen = customOpen || router.query.custom === "open";

  const closeDialog = () => {
    setCustomOpen(false);
    if (router.query.custom) {
      router.replace("/play", undefined, { shallow: true });
    }
  };

  const lead =
    ladder.bots.find((b) => b.bot.id === ladder.currentId) ??
    (ladder.complete ? ladder.bots[ladder.bots.length - 1] : undefined);
  const playableIds = ladder.bots
    .filter((b) => b.playable)
    .map((b) => b.bot.id);
  const ready = !loading && !error && !!lead;

  return (
    <>
      <PageTitle title="Play" />
      {error ? (
        <EmptyState
          icon="games"
          title="The ladder could not be read"
          description="Your games on this device could not be opened. Reload the page; if it keeps failing, check the storage section in Settings."
          size="card"
        />
      ) : (
        <>
          {ready ? (
            <NextOpponent
              state={lead}
              inProgress={inProgress}
              onCustom={() => setCustomOpen(true)}
            />
          ) : (
            <Scene name="start" aria-busy="true" aria-label="Next opponent">
              <SceneContext>Ten opponents from 600 to 2200</SceneContext>
              <h1>Setting up the board</h1>
            </Scene>
          )}
          <Columns>
            <div className="main">
              {!loading && <LadderList ladder={ladder} />}
            </div>
            <div className="aside">
              {ready && <HowToBeat state={lead} />}
              <RatingSummary ladder={ladder} ladderLoading={loading} />
            </div>
          </Columns>
        </>
      )}

      {ready && (
        <Box
          sx={{
            [`@media (min-width: ${shell.mobileMax + 1}px)`]: {
              display: "none",
            },
          }}
        >
          <StickyActionBar label="Play">
            <Button
              component={NextLink}
              href={nextActionHref(lead, inProgress)}
              variant="contained"
              size="hero"
            >
              {nextActionLabel(lead, inProgress)}
            </Button>
            <Button
              variant="outlined"
              size="hero"
              onClick={() => setCustomOpen(true)}
              sx={{ flex: "0 0 auto !important" }}
            >
              Custom game
            </Button>
          </StickyActionBar>
        </Box>
      )}

      <CustomGameDialog
        open={dialogOpen}
        onClose={closeDialog}
        playableIds={playableIds}
      />
    </>
  );
}

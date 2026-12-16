import { Box, Button } from "@mui/material";
import { useRouter } from "next/router";
import { useState } from "react";
import { PageTitle } from "@/components/pageTitle";
import { EmptyState, Meta, PageHeader, Panel, UiIcon } from "@/components/ui";
import { useLadderState } from "@/lib/bots";
import { CustomGameDialog } from "./CustomGameDialog";
import { useGameInProgress } from "./hooks";
import { LadderList } from "./LadderList";
import { NextOpponent } from "./NextOpponent";
import { RatingSummary } from "./RatingSummary";

/**
 * /play: the bot ladder. The next opponent and the one action lead, the
 * rating sits beside it, then the climb ahead and the beaten opponents.
 * A custom game is the quiet second way in.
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

  return (
    <>
      <PageTitle title="Play" />
      <PageHeader
        title="Play"
        description={
          loading
            ? "Ten opponents from 600 to 2200. Win a best of three to unlock the next."
            : ladder.complete
              ? "You beat all ten opponents. Friendly games keep your rating honest."
              : `Ten opponents from 600 to 2200. Win a best of three to unlock the next; ${ladder.beaten} beaten so far.`
        }
        actions={
          <Button
            variant="outlined"
            onClick={() => setCustomOpen(true)}
            startIcon={<UiIcon name="plus" size={16} />}
          >
            Custom game
          </Button>
        }
      />

      {error ? (
        <EmptyState
          icon="ladder"
          title="The ladder could not be read"
          description="Your games on this device could not be opened. Reload the page; if it keeps failing, check the storage section in Settings."
          size="card"
        />
      ) : (
        <Box sx={{ display: "grid", gap: "var(--region-gap)" }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                lg: "minmax(0, 1fr) 260px",
              },
              gap: { xs: "var(--space-xl)", lg: "var(--space-2xl)" },
              alignItems: "start",
            }}
          >
            {loading || !lead ? (
              <Panel aria-busy="true">
                <Box
                  sx={{
                    display: "flex",
                    gap: "var(--space-md)",
                    alignItems: "center",
                    minHeight: 220,
                  }}
                >
                  <Meta style={{ margin: 0 }}>Loading the ladder</Meta>
                </Box>
              </Panel>
            ) : (
              <NextOpponent state={lead} inProgress={inProgress} />
            )}
            <RatingSummary ladder={ladder} ladderLoading={loading} />
          </Box>

          {!loading && <LadderList ladder={ladder} />}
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

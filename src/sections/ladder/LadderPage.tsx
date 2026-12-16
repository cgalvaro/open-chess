import { Box, Button } from "@mui/material";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import { PageTitle } from "@/components/pageTitle";
import {
  Card,
  EmptyState,
  Meta,
  PageHeader,
  StickyActionBar,
} from "@/components/ui";
import { useLadderState } from "@/lib/bots";
import { shell } from "@/theme/tokens";
import { CustomGameDialog } from "./CustomGameDialog";
import { useGameInProgress } from "./hooks";
import { LadderList } from "./LadderList";
import { NextOpponent, nextActionHref, nextActionLabel } from "./NextOpponent";
import { RatingSummary } from "./RatingSummary";

/**
 * /play: the bot ladder. The next opponent and the one action lead, the
 * rating tiles sit beside it, then the climb. A custom game is the quiet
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
  const fresh = ready && ladder.beaten === 0 && lead.record.games === 0;

  return (
    <>
      <PageTitle title="Play" />
      <PageHeader
        title="Play"
        description={
          loading
            ? "Ten opponents from 600 to 2200. Win a game to unlock the next."
            : ladder.complete
              ? "You beat all ten opponents. Friendly games keep your rating honest."
              : fresh
                ? "Ten opponents from 600 to 2200, each with a habit you can learn to beat. Win a game to unlock the next."
                : `Ten opponents from 600 to 2200. Win a game to unlock the next; ${ladder.beaten} beaten so far.`
        }
      />

      {error ? (
        <EmptyState
          icon="games"
          title="The ladder could not be read"
          description="Your games on this device could not be opened. Reload the page; if it keeps failing, check the storage section in Settings."
          size="card"
        />
      ) : (
        <Box
          sx={{
            display: "grid",
            columnGap: "var(--space-xl)",
            rowGap: "var(--space-xl)",
            alignItems: "start",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              lg: "minmax(0, 1fr) 300px",
            },
            gridTemplateAreas: {
              xs: '"hero" "tiles" "list"',
              lg: '"hero tiles" "list tiles"',
            },
          }}
        >
          <Box sx={{ gridArea: "hero", minWidth: 0 }}>
            {!ready ? (
              <Card aria-busy="true">
                <Box
                  sx={{
                    minHeight: 220,
                    display: "grid",
                    alignContent: "center",
                  }}
                >
                  <Meta style={{ margin: 0 }}>Loading the ladder</Meta>
                </Box>
              </Card>
            ) : (
              <NextOpponent
                state={lead}
                inProgress={inProgress}
                onCustom={() => setCustomOpen(true)}
              />
            )}
          </Box>
          <Box
            sx={{
              gridArea: "tiles",
              minWidth: 0,
              "@media (min-width: 1200px)": {
                position: "sticky",
                top: "var(--space-lg)",
              },
            }}
          >
            <RatingSummary ladder={ladder} ladderLoading={loading} />
          </Box>
          <Box sx={{ gridArea: "list", minWidth: 0 }}>
            {!loading && <LadderList ladder={ladder} />}
          </Box>
        </Box>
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

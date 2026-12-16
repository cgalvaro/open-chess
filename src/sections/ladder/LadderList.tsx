import { Box } from "@mui/material";
import {
  Meta,
  ResultTile,
  RowItem,
  RowList,
  Section,
  StatusChip,
  UiIcon,
} from "@/components/ui";
import type { BotLadderState, LadderState } from "@/lib/bots";
import { BotMark } from "./BotMark";
import { ladderGameHref } from "./hooks";
import { recordWords, shortDate, unlockHint } from "./labels";

const Name = ({ state }: { state: BotLadderState }) => (
  <>
    {state.bot.name}{" "}
    <Box
      component="span"
      sx={{
        color: "var(--color-muted)",
        fontWeight: 400,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {state.bot.elo}
    </Box>
  </>
);

/** Small W, D and L counts; only the non-zero ones. */
function RecordMarks({ state }: { state: BotLadderState }) {
  const { wins, draws, losses, games } = state.record;
  if (!games) return null;
  return (
    <Box
      component="span"
      aria-label={recordWords(state.record)}
      sx={{
        display: "inline-flex",
        gap: "var(--space-sm)",
        fontVariantNumeric: "tabular-nums",
        color: "var(--color-ink-2)",
        fontWeight: 500,
      }}
    >
      {(
        [
          ["win", wins],
          ["draw", draws],
          ["loss", losses],
        ] as const
      )
        .filter(([, n]) => n > 0)
        .map(([outcome, n]) => (
          <Box
            key={outcome}
            component="span"
            aria-hidden
            sx={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
          >
            <ResultTile outcome={outcome} size={20} />
            {n}
          </Box>
        ))}
    </Box>
  );
}

const hideOnPhone = { "@media (max-width: 599px)": { display: "none" } };

/**
 * Every opponent: the current one and those above it first, so the list
 * reads as the climb ahead, then the beaten ones below with their dates.
 */
export function LadderList({ ladder }: { ladder: LadderState }) {
  const ahead = ladder.bots.filter((b) => b.status !== "beaten");
  const beaten = ladder.bots
    .filter((b) => b.status === "beaten")
    .sort((a, b) => b.bot.elo - a.bot.elo);
  const previousOf = (index: number) =>
    index > 0 ? ladder.bots[index - 1].bot : undefined;

  return (
    <>
      <Section
        id="ladder"
        style={{ scrollMarginTop: "var(--space-lg)" }}
        title={ladder.complete ? "The ladder" : "The climb ahead"}
        note={
          ladder.complete
            ? "Every opponent beaten"
            : `${ahead.length} to go, strongest last`
        }
      >
        {ahead.length === 0 ? (
          <Meta style={{ margin: 0 }}>
            Nobody left to unlock. Replay anyone below as a friendly game.
          </Meta>
        ) : (
          <RowList aria-label="Opponents ahead">
            {ahead.map((state) => {
              const index = ladder.bots.indexOf(state);
              const current = state.status === "current";
              return (
                <RowItem
                  key={state.bot.id}
                  current={current}
                  href={ladderGameHref(state.bot.id)}
                  leading={
                    <BotMark botId={state.bot.id} size={40} locked={!current} />
                  }
                  title={<Name state={state} />}
                  meta={
                    current ? (
                      state.bot.description
                    ) : (
                      <Box component="span" sx={hideOnPhone}>
                        {state.bot.description}
                      </Box>
                    )
                  }
                  trailing={
                    current ? (
                      <>
                        <Box component="span" sx={hideOnPhone}>
                          <RecordMarks state={state} />
                        </Box>
                        <StatusChip label="Up next" variant="accent" />
                      </>
                    ) : (
                      <Box
                        component="span"
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          color: "var(--color-muted)",
                        }}
                      >
                        <UiIcon name="lock" size={16} />
                        <Box component="span" sx={hideOnPhone}>
                          {unlockHint(previousOf(index))}
                        </Box>
                        <Box
                          component="span"
                          sx={{
                            display: "none",
                            "@media (max-width: 599px)": { display: "inline" },
                          }}
                        >
                          Locked
                        </Box>
                        <StatusChip label="Play friendly" variant="neutral" />
                      </Box>
                    )
                  }
                  aria-label={
                    current
                      ? `${state.bot.name}, ${state.bot.elo}, up next. Play`
                      : `${state.bot.name}, ${state.bot.elo}, not yet unlocked for the ladder. Play friendly`
                  }
                />
              );
            })}
          </RowList>
        )}
      </Section>

      <Section
        title="Beaten"
        note={
          beaten.length
            ? "Replay any of them; friendly games count for your rating"
            : undefined
        }
      >
        {beaten.length === 0 ? (
          <Meta style={{ margin: 0 }}>
            Nobody yet. Win a best of three against{" "}
            {ladder.bots.find((b) => b.status === "current")?.bot.name ??
              "the first opponent"}{" "}
            and they move down here.
          </Meta>
        ) : (
          <RowList aria-label="Beaten opponents">
            {beaten.map((state) => (
              <RowItem
                key={state.bot.id}
                href={ladderGameHref(state.bot.id)}
                leading={<BotMark botId={state.bot.id} size={40} />}
                title={<Name state={state} />}
                meta={`Beaten ${shortDate(state.beatenAt)}`}
                trailing={
                  <>
                    <Box component="span" sx={hideOnPhone}>
                      <RecordMarks state={state} />
                    </Box>
                    <Box
                      component="span"
                      sx={{ color: "var(--color-accent)", fontWeight: 600 }}
                    >
                      Play again
                    </Box>
                  </>
                }
                aria-label={`${state.bot.name}, beaten. Play a friendly game`}
              />
            ))}
          </RowList>
        )}
      </Section>
    </>
  );
}

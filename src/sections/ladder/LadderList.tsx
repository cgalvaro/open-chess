import { Box, Button } from "@mui/material";
import { useState } from "react";
import { Meta, RowItem, RowList, Section } from "@/components/ui";
import type { BotLadderState, LadderState } from "@/lib/bots";
import { BotMark } from "./BotMark";
import { ladderGameHref } from "./hooks";
import { recordWords, shortDate, unlockHint } from "./labels";
import { RecordMarks } from "./RecordMarks";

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

const hideOnPhone = { "@media (max-width: 599px)": { display: "none" } };

/**
 * The whole ladder as one list, weakest at the top, so the list reads as the path you take: each
 * rung says where it stands in words and with a glyph (beaten, up next,
 * locked), and every locked rung still offers a friendly game.
 */
export function LadderList({ ladder }: { ladder: LadderState }) {
  const [expanded, setExpanded] = useState(false);
  // A new player sees the opponent up next and the two after it; the other
  // locked rungs stay behind "Show all" so the list is not a wall of locks.
  const LOCKED_SHOWN = 2;
  const lockedTotal = ladder.bots.filter((b) => b.status === "locked").length;
  const collapsible = lockedTotal > LOCKED_SHOWN + 1;
  let lockedSeen = 0;
  const rungs = ladder.bots.filter((b) => {
    if (b.status !== "locked" || !collapsible || expanded) return true;
    lockedSeen += 1;
    return lockedSeen <= LOCKED_SHOWN;
  });
  const previousOf = (state: BotLadderState) => {
    const index = ladder.bots.indexOf(state);
    return index > 0 ? ladder.bots[index - 1].bot : undefined;
  };
  const toGo = ladder.bots.length - ladder.beaten;

  return (
    <Section
      id="ladder"
      style={{ scrollMarginTop: "var(--space-lg)" }}
      title="The ladder"
      note={
        ladder.complete
          ? "Every opponent beaten"
          : `${toGo} to go, win to climb`
      }
    >
      <>
        <RowList aria-label="Opponents, weakest first">
          {rungs.map((state) => {
            const current = state.status === "current";
            const beaten = state.status === "beaten";
            return (
              <RowItem
                key={state.bot.id}
                current={current}
                href={ladderGameHref(state.bot.id)}
                leading={
                  <BotMark
                    botId={state.bot.id}
                    size={48}
                    locked={state.status === "locked"}
                  />
                }
                title={<Name state={state} />}
                meta={
                  current ? (
                    state.record.games > 0 ? (
                      (recordWords(state.record) ?? "Your next opponent")
                    ) : (
                      "Your next opponent"
                    )
                  ) : beaten ? (
                    `Beaten ${shortDate(state.beatenAt)}`.trim()
                  ) : (
                    <>
                      <Box component="span" sx={hideOnPhone}>
                        Locked.{" "}
                      </Box>
                      {unlockHint(previousOf(state))}
                      <Box component="span" sx={hideOnPhone}>
                        {`. ${state.bot.description}`}
                      </Box>
                    </>
                  )
                }
                trailing={
                  current ? (
                    <>
                      <Box component="span" sx={hideOnPhone}>
                        <RecordMarks record={state.record} />
                      </Box>
                      <Box
                        component="span"
                        sx={{
                          color: "var(--color-accent)",
                          fontSize: "var(--text-sm)",
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                        }}
                      >
                        Up next
                      </Box>
                    </>
                  ) : beaten ? (
                    <>
                      <Box component="span" sx={hideOnPhone}>
                        <RecordMarks record={state.record} />
                      </Box>
                      <Box
                        component="span"
                        sx={{ color: "var(--color-accent)", fontWeight: 600 }}
                      >
                        Play again
                      </Box>
                    </>
                  ) : (
                    <Box
                      component="span"
                      sx={{
                        display: "inline-flex",
                        alignItems: "center",
                        minHeight: 44,
                        padding: "0 var(--space-xs)",
                        color: "var(--color-ink-2)",
                        fontWeight: 500,
                        fontSize: "var(--text-sm)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Play friendly
                    </Box>
                  )
                }
                aria-label={
                  current
                    ? `${state.bot.name}, ${state.bot.elo}, up next. Play`
                    : beaten
                      ? `${state.bot.name}, ${state.bot.elo}, beaten. Play a friendly game`
                      : `${state.bot.name}, ${state.bot.elo}, locked until ${previousOf(state)?.name ?? "the ladder"} is beaten. Play friendly`
                }
              />
            );
          })}
        </RowList>
        {collapsible && (
          <Button
            variant="text"
            aria-expanded={expanded}
            onClick={() => setExpanded((e) => !e)}
            sx={{
              minHeight: 48,
              marginTop: "var(--space-sm)",
              marginLeft: "-12px",
              alignSelf: "flex-start",
            }}
          >
            {expanded
              ? "Show fewer opponents"
              : `Show all ${ladder.bots.length} opponents`}
          </Button>
        )}
      </>
      {locked0(ladder) && (
        <Meta style={{ margin: "var(--space-sm) 0 0" }}>
          A friendly game against a locked opponent counts for your rating, not
          for the ladder.
        </Meta>
      )}
    </Section>
  );
}

const locked0 = (ladder: LadderState) =>
  ladder.bots.some((b) => b.status === "locked");

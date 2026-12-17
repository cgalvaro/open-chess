import { Box, Button } from "@mui/material";
import { useState } from "react";
import { Card, Meta, RowItem, RowList, Section, UiIcon } from "@/components/ui";
import type { UiIconName } from "@/components/ui";
import type { BotLadderState, BotStatus, LadderState } from "@/lib/bots";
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

const STATE_ICON: Record<BotStatus, UiIconName> = {
  beaten: "star",
  current: "target",
  locked: "lock",
};

/** The bot's mark with a small corner badge that says where it stands. */
function Rung({ state }: { state: BotLadderState }) {
  const { status } = state;
  return (
    <Box
      component="span"
      sx={{ position: "relative", display: "inline-flex", flex: "none" }}
    >
      <BotMark botId={state.bot.id} size={44} locked={status === "locked"} />
      <Box
        component="span"
        sx={{
          position: "absolute",
          right: -5,
          bottom: -5,
          display: "grid",
          placeItems: "center",
          width: 20,
          height: 20,
          borderRadius: "var(--radius-sm)",
          background:
            status === "locked"
              ? "var(--color-paper-3)"
              : "var(--color-accent)",
          color:
            status === "locked"
              ? "var(--color-ink-2)"
              : "var(--color-on-solid)",
          boxShadow: "0 0 0 2px var(--color-surface)",
        }}
      >
        <UiIcon name={STATE_ICON[status]} size={12} strokeWidth={2.4} />
      </Box>
    </Box>
  );
}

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
      <Card padding="sm" as="div">
        <RowList aria-label="Opponents, weakest first">
          {rungs.map((state) => {
            const current = state.status === "current";
            const beaten = state.status === "beaten";
            return (
              <RowItem
                key={state.bot.id}
                current={current}
                href={ladderGameHref(state.bot.id)}
                leading={<Rung state={state} />}
                title={<Name state={state} />}
                meta={
                  current ? (
                    state.record.games > 0 ? (
                      (recordWords(state.record) ?? state.bot.description)
                    ) : (
                      state.bot.description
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
                          padding: "4px 10px",
                          borderRadius: "var(--radius-sm)",
                          background: "var(--color-accent)",
                          color: "var(--color-on-solid)",
                          fontSize: "var(--text-sm)",
                          fontWeight: 700,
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
                        sx={{ color: "var(--color-accent)", fontWeight: 700 }}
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
            fullWidth
            aria-expanded={expanded}
            onClick={() => setExpanded((e) => !e)}
            sx={{ minHeight: 48, marginTop: "var(--space-2xs)" }}
          >
            {expanded
              ? "Show fewer opponents"
              : `Show all ${ladder.bots.length} opponents`}
          </Button>
        )}
      </Card>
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

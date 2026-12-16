import { Box, Button } from "@mui/material";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  KeyHint,
  Meta,
  MiniBoard,
  MoveSequence,
  Panel,
  TextLink,
  UiIcon,
  useKeyboardShortcut,
} from "@/components/ui";
import type { BotLadderState } from "@/lib/bots";
import type { PlaySession } from "@/sections/play/session";
import { BotMark, SideTile } from "./BotMark";
import { ladderGameHref, RESUME_HREF } from "./hooks";
import { colorWord, favouriteLine, matchLine, nextGameNumber } from "./labels";
import { MatchStrip } from "./MatchStrip";

const Fact = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <Box sx={{ display: "grid", gap: "var(--space-xs)", minWidth: 0 }}>
    <Box sx={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
      {label}
    </Box>
    {children}
  </Box>
);

interface Props {
  state: BotLadderState;
  /** An unfinished game: the action becomes Resume. */
  inProgress?: PlaySession;
}

/**
 * The lead of the Play page: who is next, what they like to do, how the
 * match stands, the colour of the next game and the one action.
 */
export function NextOpponent({ state, inProgress }: Props) {
  const router = useRouter();
  const { bot, match, nextColor } = state;
  const gameNumber = nextGameNumber(match);
  const botColor = nextColor === "white" ? "black" : "white";
  const line = favouriteLine(bot, botColor);
  const href = inProgress ? RESUME_HREF : ladderGameHref(bot.id);
  const action = inProgress
    ? `Resume against ${inProgress.opponentName}`
    : `Play game ${gameNumber}`;
  useKeyboardShortcut("p", () => router.push(href));

  const matchLabel = `Match ${match.number}${
    match.phase === "decider" ? ", decider" : ""
  }`;
  const summary = matchLine(match, bot.name);

  return (
    <Panel as="section" tone="tint" aria-labelledby="next-opponent-title">
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "minmax(0, 1fr) auto" },
          gap: { xs: "var(--space-lg)", md: "var(--space-xl)" },
          alignItems: "start",
        }}
      >
        <Box sx={{ display: "grid", gap: "var(--space-lg)", minWidth: 0 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-md)",
            }}
          >
            <BotMark botId={bot.id} size={56} />
            <Box sx={{ minWidth: 0 }}>
              <Box
                component="h2"
                id="next-opponent-title"
                sx={{
                  margin: 0,
                  fontFamily: "var(--font-display)",
                  fontWeight: "var(--display-weight)",
                  fontSize: "var(--text-xl)",
                  lineHeight: 1.2,
                  letterSpacing: "var(--tracking-display)",
                  color: "var(--color-ink)",
                }}
              >
                {bot.name}
              </Box>
              {/* The context goes under the heading, muted (the same recipe
                  as the next step on Home and Learn). */}
              <Meta
                style={{
                  margin: "2px 0 0",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {inProgress
                  ? `Rated ${bot.elo}. ${inProgress.moves.length} moves played, waiting for you.`
                  : state.status === "current"
                    ? `Rated ${bot.elo}, your next opponent`
                    : `Rated ${bot.elo}. Every opponent is beaten; a friendly game still counts for your rating.`}
              </Meta>
            </Box>
          </Box>

          <Box sx={{ display: "grid", gap: "var(--space-sm)" }}>
            <Box
              component="p"
              sx={{
                margin: 0,
                fontSize: "var(--text-md)",
                lineHeight: 1.5,
                color: "var(--color-ink-2)",
                maxWidth: "52ch",
              }}
            >
              {bot.description}
            </Box>
            <Box
              sx={{
                display: "flex",
                gap: "var(--space-xs)",
                alignItems: "flex-start",
                maxWidth: "56ch",
                color: "var(--color-ink-2)",
                fontSize: "var(--text-sm)",
                lineHeight: 1.5,
              }}
            >
              <Box
                component="span"
                sx={{ color: "var(--color-accent)", paddingTop: "1px" }}
              >
                <UiIcon name="bulb" size={18} />
              </Box>
              <span>
                <Box
                  component="span"
                  sx={{ fontWeight: 600, color: "var(--color-ink)" }}
                >
                  How to beat {bot.name}:
                </Box>{" "}
                {bot.habit}
              </span>
            </Box>
          </Box>

          {state.status === "current" && (
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                gap: "var(--space-lg) var(--space-2xl)",
              }}
            >
              <Fact label={matchLabel}>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: "var(--space-sm)",
                    flexWrap: "wrap",
                  }}
                >
                  <MatchStrip
                    results={match.results}
                    label={`${matchLabel}: ${summary}`}
                  />
                  <Box
                    component="span"
                    sx={{
                      fontSize: "var(--text-sm)",
                      color: "var(--color-ink-2)",
                      fontWeight: 500,
                    }}
                  >
                    {summary}
                  </Box>
                </Box>
              </Fact>
              <Fact label={`Game ${gameNumber}`}>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: "var(--space-xs)",
                    minHeight: 30,
                    fontSize: "var(--text-sm)",
                    fontWeight: 500,
                    color: "var(--color-ink-2)",
                  }}
                >
                  <SideTile side={nextColor} size={28} />
                  You play {colorWord(nextColor)}
                </Box>
              </Fact>
            </Box>
          )}

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-md)",
              flexWrap: "wrap",
            }}
          >
            <Button
              component={NextLink}
              href={href}
              variant="contained"
              size="large"
            >
              {state.status === "current" || inProgress
                ? action
                : `Friendly game against ${bot.name}`}
              <KeyHint keys={["P"]} tone="onAccent" />
            </Button>
            <TextLink href="#ladder">See the whole ladder</TextLink>
          </Box>
        </Box>

        {line && (
          <Box
            component="figure"
            sx={{
              margin: 0,
              display: "grid",
              gap: "var(--space-sm)",
              width: { xs: "100%", sm: 196, md: 216 },
              maxWidth: 260,
              justifySelf: { xs: "start", sm: "end" },
            }}
          >
            <MiniBoard
              fen={line.fen}
              size="100%"
              orientation={nextColor}
              lastMove={line.lastMove}
              label={`${line.name}, the position after ${line.san.join(" ")}`}
            />
            <Box component="figcaption" sx={{ display: "grid", gap: "4px" }}>
              <Box
                sx={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}
              >
                Favourite opening as {colorWord(botColor)}
              </Box>
              <Box
                sx={{
                  fontSize: "var(--text-sm)",
                  fontWeight: 500,
                  color: "var(--color-ink)",
                }}
              >
                {line.name}
              </Box>
              <Box
                sx={{ fontSize: "var(--text-sm)", color: "var(--color-ink-2)" }}
              >
                <MoveSequence
                  moves={line.san}
                  startPly={0}
                  wrap
                  emphasizeFirst={false}
                />
              </Box>
            </Box>
          </Box>
        )}
      </Box>
    </Panel>
  );
}

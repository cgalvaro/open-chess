import { Box, Button, useMediaQuery } from "@mui/material";
import { useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Card,
  Illustration,
  KeyHint,
  Meta,
  MoveSequence,
  UiIcon,
  useKeyboardShortcut,
} from "@/components/ui";
import type { BotLadderState } from "@/lib/bots";
import type { PlaySession } from "@/sections/play/session";
import { shell } from "@/theme/tokens";
import { BotMark, SideTile } from "./BotMark";
import { ladderGameHref, RESUME_HREF } from "./hooks";
import { colorWord, favouriteLine, recordLine } from "./labels";
import { RecordMarks } from "./RecordMarks";

const PHONE = `@media (max-width: ${shell.mobileMax}px)`;

/** What the hero's main button says. */
export const nextActionLabel = (
  state: BotLadderState,
  inProgress?: PlaySession
) =>
  inProgress
    ? `Resume against ${inProgress.opponentName}`
    : state.status === "current"
      ? `Play ${state.bot.name}`
      : `Friendly game against ${state.bot.name}`;

/** Where it goes. */
export const nextActionHref = (
  state: BotLadderState,
  inProgress?: PlaySession
) => (inProgress ? RESUME_HREF : ladderGameHref(state.bot.id));

interface Props {
  state: BotLadderState;
  /** An unfinished game: the action becomes Resume. */
  inProgress?: PlaySession;
  /** Opens the custom game dialog. */
  onCustom: () => void;
}

/**
 * The lead of the Play page: who is next, what they like to do, your
 * record against them, the colour of the next game and the one action.
 * On phones the action lives in the sticky bar instead of the card.
 */
export function NextOpponent({ state, inProgress, onCustom }: Props) {
  const router = useRouter();
  const { bot, record, nextColor, gameNumber } = state;
  const botColor = nextColor === "white" ? "black" : "white";
  const line = favouriteLine(bot, botColor);
  const href = nextActionHref(state, inProgress);
  const wide = useMediaQuery(`(min-width: ${shell.mobileMax + 1}px)`, {
    noSsr: true,
  });
  const [tipToggled, setTipToggled] = useState<boolean | undefined>();
  const tipOpen = tipToggled ?? wide;
  const setTipOpen = (v: boolean) => setTipToggled(v);
  const first = state.status === "current" && record.games === 0;
  useKeyboardShortcut("p", () => router.push(href));

  return (
    <Card as="section" tone="tint" aria-labelledby="next-opponent-title">
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            md: "minmax(0, 1fr) auto",
          },
          columnGap: "var(--space-xl)",
          alignItems: "center",
        }}
      >
        <Box sx={{ display: "grid", gap: "var(--space-md)" }}>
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
                  fontWeight: "var(--title-weight)",
                  fontSize: "var(--text-xl)",
                  lineHeight: 1.15,
                  letterSpacing: "var(--tracking-display)",
                  color: "var(--color-ink)",
                }}
              >
                {bot.name}
              </Box>
              <Meta
                style={{
                  margin: "2px 0 0",
                  color: "var(--color-accent-soft-ink)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {inProgress
                  ? `Rated ${bot.elo}. ${inProgress.moves.length} moves played, waiting for you.`
                  : state.status === "current"
                    ? first
                      ? `Rated ${bot.elo}, your first opponent`
                      : `Rated ${bot.elo}, your next opponent`
                    : `Rated ${bot.elo}, every opponent beaten`}
              </Meta>
            </Box>
            <Box
              aria-hidden
              sx={{
                marginLeft: "auto",
                flex: "none",
                display: { xs: "block", md: "none" },
              }}
            >
              <Illustration name="play" size={76} />
            </Box>
          </Box>

          <Box
            component="p"
            sx={{
              margin: 0,
              fontSize: "var(--text-md)",
              lineHeight: 1.5,
              color: "var(--color-ink)",
              maxWidth: "52ch",
            }}
          >
            {bot.description}
          </Box>

          <Box component="details" open={tipOpen} sx={{ maxWidth: "56ch" }}>
            <Box
              component="summary"
              onClick={(e: React.MouseEvent) => {
                e.preventDefault();
                setTipOpen(!tipOpen);
              }}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: "var(--space-xs)",
                minHeight: 44,
                marginY: "-8px",
                cursor: "pointer",
                listStyle: "none",
                "&::-webkit-details-marker": { display: "none" },
                fontSize: "var(--text-sm)",
                fontWeight: 700,
                color: "var(--color-ink)",
                borderRadius: "var(--radius-control)",
                "&:focus-visible": {
                  outline: "2px solid var(--color-focus)",
                  outlineOffset: 2,
                },
              }}
            >
              <UiIcon name="bulb" size={18} />
              How to beat {bot.name}
              <Box
                component="span"
                aria-hidden
                sx={{
                  marginLeft: "auto",
                  display: "inline-flex",
                  fontWeight: 600,
                  color: "var(--color-accent-soft-ink)",
                  [`@media (min-width: ${shell.mobileMax + 1}px)`]: {
                    display: "none",
                  },
                }}
              >
                {tipOpen ? "Hide" : "Show"}
              </Box>
            </Box>
            <Box
              component="p"
              sx={{
                margin: "var(--space-sm) 0 0",
                fontSize: "var(--text-sm)",
                lineHeight: 1.5,
                color: "var(--color-ink-2)",
              }}
            >
              {bot.habit}
            </Box>
          </Box>

          {state.status === "current" && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "var(--space-xs) var(--space-lg)",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: "var(--space-sm)",
                  minHeight: 28,
                }}
              >
                <RecordMarks record={record} size={26} />
                <Box
                  component="span"
                  sx={{
                    fontSize: "var(--text-sm)",
                    color: "var(--color-ink-2)",
                    ...(record.games > 0 && {
                      [PHONE]: {
                        position: "absolute",
                        width: 1,
                        height: 1,
                        overflow: "hidden",
                        clipPath: "inset(50%)",
                      },
                    }),
                  }}
                >
                  {recordLine(record)}
                </Box>
              </Box>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: "var(--space-xs)",
                  minHeight: 28,
                  fontSize: "var(--text-sm)",
                  fontWeight: 600,
                  color: "var(--color-ink)",
                  whiteSpace: "nowrap",
                }}
              >
                <SideTile side={nextColor} size={26} />
                Game {gameNumber}, you play {colorWord(nextColor)}
              </Box>
            </Box>
          )}

          {line && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: "var(--space-sm)",
                minWidth: 0,
                fontSize: "var(--text-sm)",
                color: "var(--color-ink-2)",
              }}
            >
              <Box
                component="span"
                sx={{ fontWeight: 600, flex: "none", whiteSpace: "nowrap" }}
              >
                {line.name}:
              </Box>
              {/* A cream chip, so black figurines read in both modes. */}
              <Box
                sx={{
                  minWidth: 0,
                  padding: "1px 8px",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--color-illo-cream)",
                  color: "var(--color-illo-ink)",
                  "& .num": { color: "var(--color-illo-ink)", opacity: 0.7 },
                  "& .first, & .step": { color: "var(--color-illo-ink)" },
                }}
              >
                <MoveSequence
                  moves={line.san.slice(0, 6)}
                  startPly={0}
                  emphasizeFirst={false}
                />
              </Box>
            </Box>
          )}

          {/* On phones the same two actions sit in the sticky bar. */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-sm)",
              flexWrap: "wrap",
              paddingTop: "var(--space-xs)",
              [PHONE]: { display: "none" },
            }}
          >
            <Button
              component={NextLink}
              href={href}
              variant="contained"
              size="hero"
              aria-keyshortcuts="P"
            >
              {nextActionLabel(state, inProgress)}
              <KeyHint keys={["P"]} tone="onAccent" />
            </Button>
            <Button variant="outlined" size="large" onClick={onCustom}>
              Custom game
            </Button>
          </Box>
        </Box>
        <Box
          aria-hidden
          sx={{ display: { xs: "none", md: "block" }, alignSelf: "center" }}
        >
          <Illustration name="play" size={160} />
        </Box>
      </Box>
    </Card>
  );
}

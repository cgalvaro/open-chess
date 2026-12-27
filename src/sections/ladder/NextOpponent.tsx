import { Box, Button } from "@mui/material";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  KeyHint,
  MoveSequence,
  Scene,
  SceneActions,
  SceneContext,
  SceneFacts,
  SceneText,
  Section,
  useKeyboardShortcut,
} from "@/components/ui";
import type { BotLadderState } from "@/lib/bots";
import type { PlaySession } from "@/sections/play/session";
import { shell } from "@/theme/tokens";
import { SideTile } from "./BotMark";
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
 * The lead of the Play page, over the board set for a new game: who is next,
 * what they like to do, your record against them, the colour of the next game
 * and the one action. On phones the action lives in the sticky bar.
 */
export function NextOpponent({ state, inProgress, onCustom }: Props) {
  const router = useRouter();
  const { bot, record, nextColor, gameNumber } = state;
  const href = nextActionHref(state, inProgress);
  const first = state.status === "current" && record.games === 0;
  useKeyboardShortcut("p", () => router.push(href));

  return (
    <Scene name="start" aria-label="Next opponent">
      <SceneContext>
        {inProgress
          ? `Rated ${bot.elo}. ${inProgress.moves.length} moves played, waiting for you.`
          : state.status === "current"
            ? first
              ? `Rated ${bot.elo}, your first opponent`
              : `Rated ${bot.elo}, your next opponent`
            : `Rated ${bot.elo}, every opponent beaten`}
      </SceneContext>
      <h1>{bot.name}</h1>
      <SceneText>{bot.description}</SceneText>
      {state.status === "current" && (
        <SceneFacts>
          <span>
            <SideTile side={nextColor} size={26} />
            Game {gameNumber}, you play {colorWord(nextColor)}
          </span>
          <span>
            <RecordMarks record={record} size={26} />
            {recordLine(record)}
          </span>
        </SceneFacts>
      )}
      <Box sx={{ [PHONE]: { display: "none" } }}>
        <SceneActions>
          <Button
            component={NextLink}
            href={href}
            variant="contained"
            color="wood"
            size="hero"
            aria-keyshortcuts="P"
          >
            {nextActionLabel(state, inProgress)}
            <KeyHint keys={["P"]} tone="onAccent" />
          </Button>
          <Button variant="outlined" size="hero" onClick={onCustom}>
            Custom game
          </Button>
        </SceneActions>
      </Box>
    </Scene>
  );
}

/** What the opponent does wrong every time, and the opening they reach for. */
export function HowToBeat({ state }: { state: BotLadderState }) {
  const { bot, nextColor } = state;
  const line = favouriteLine(bot, nextColor === "white" ? "black" : "white");
  return (
    <Section title={`How to beat ${bot.name}`}>
      <Box
        component="p"
        sx={{ margin: 0, fontSize: "var(--text-md)", lineHeight: 1.55 }}
      >
        {bot.habit}
      </Box>
      {line && (
        <Box sx={{ marginTop: "var(--space-md)" }}>
          <Box sx={{ fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
            Expect the {line.name}
          </Box>
          <Box sx={{ marginTop: "var(--space-2xs)" }}>
            <MoveSequence
              moves={line.san.slice(0, 6)}
              startPly={0}
              emphasizeFirst={false}
            />
          </Box>
        </Box>
      )}
    </Section>
  );
}

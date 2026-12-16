import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import { useAtomValue } from "jotai";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { ReactNode, useState } from "react";
import {
  KeyHint,
  Meta,
  Panel,
  ProgressBar,
  ResultTile,
  StatusChip,
  TextLink,
  UiIcon,
  useKeyboardShortcut,
} from "@/components/ui";
import {
  getLadderBot,
  LADDER,
  ladderIndex,
  MAIA_DOWNLOAD_MB,
  useLadderState,
} from "@/lib/bots";
import { BotMark } from "@/sections/ladder/BotMark";
import { ladderGameHref } from "@/sections/ladder/hooks";
import { colorWord, matchLine, signed } from "@/sections/ladder/labels";
import { MatchStrip } from "@/sections/ladder/MatchStrip";
import PlayMoves from "./moves";
import { ENGINE_NAMES, substituteEngines } from "./newSession";
import { endSentence, PlaySession, turnColor } from "./session";
import { gameAtom } from "./states";
import type { PlayController } from "./usePlayController";

/** Decimal megabytes, as the download size is quoted. */
const MB = 1_000_000;

/** Who the opponent is and what kind of game this is. */
function GameHeader({ session }: { session: PlaySession }) {
  const context =
    session.mode === "ladder"
      ? `Ladder match ${session.matchNumber ?? 1}, game ${session.gameNumber ?? 1}`
      : session.mode === "friendly"
        ? "Friendly game, rated"
        : "Custom game, not rated";
  return (
    <Box
      component="header"
      sx={{ display: "flex", alignItems: "center", gap: "var(--space-md)" }}
    >
      {session.botId ? (
        <BotMark botId={session.botId} size={52} />
      ) : (
        <Box
          aria-hidden
          sx={{
            width: 52,
            height: 52,
            flex: "none",
            display: "grid",
            placeItems: "center",
            borderRadius: "var(--radius-card)",
            background: "var(--color-paper-2)",
            color: "var(--color-ink-2)",
          }}
        >
          <UiIcon name="cpu" size={24} />
        </Box>
      )}
      <Box sx={{ minWidth: 0 }}>
        <Box
          component="h1"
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
          {session.botId ? session.opponentName : "Stockfish"}{" "}
          <Box
            component="span"
            sx={{ color: "var(--color-muted)", fontWeight: 500 }}
          >
            {session.opponentElo}
          </Box>
        </Box>
        <Meta style={{ margin: "2px 0 0" }}>
          {context}. You play {colorWord(session.playerColor)}.
        </Meta>
      </Box>
    </Box>
  );
}

/** Loading, downloading, cancelled or failed engine, with the way out. */
function EngineBlock({
  session,
  controller,
}: {
  session: PlaySession;
  controller: PlayController;
}) {
  const { engine } = controller;
  const others = substituteEngines(session.opponentElo).filter(
    (e) => e !== session.engine
  );
  const substitutes = (
    <Box sx={{ display: "flex", gap: "var(--space-xs)", flexWrap: "wrap" }}>
      {others.map((e) => (
        <Button
          key={e}
          variant="outlined"
          size="small"
          onClick={() => controller.switchEngine(e)}
        >
          Play {ENGINE_NAMES[e]} at {session.opponentElo} instead
        </Button>
      ))}
    </Box>
  );

  if (engine.kind === "loading" && engine.download) {
    const p = engine.progress;
    // The runtime's size arrives after the model's: never let the total shrink.
    const total = Math.max(p?.total ?? 0, MAIA_DOWNLOAD_MB * MB);
    const loaded = p?.loaded ?? 0;
    const pct = Math.min(100, Math.round((loaded / total) * 100));
    const done = p?.phase === "ready" || p?.phase === "init";
    return (
      <Panel padding="md" aria-live="polite">
        <Box sx={{ display: "grid", gap: "var(--space-sm)" }}>
          <Box sx={{ fontWeight: 600, color: "var(--color-ink)" }}>
            Downloading Maia for {session.opponentName}
          </Box>
          <Meta style={{ margin: 0 }}>
            Maia plays the moves real people of this rating play. It downloads
            once ({MAIA_DOWNLOAD_MB} MB), then works offline.
          </Meta>
          <ProgressBar value={pct} label={`Maia download, ${pct}%`} />
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              gap: "var(--space-sm)",
              fontSize: "var(--text-sm)",
              color: "var(--color-ink-2)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <span>
              {done
                ? "Starting the model"
                : `${(loaded / MB).toFixed(0)} of ${(total / MB).toFixed(0)} MB`}
            </span>
            <span>{pct}%</span>
          </Box>
          <Box>
            <Button
              variant="text"
              size="small"
              onClick={controller.cancelDownload}
            >
              Cancel download
            </Button>
          </Box>
        </Box>
      </Panel>
    );
  }
  if (engine.kind === "loading") {
    return (
      <Meta role="status" style={{ margin: 0 }}>
        Starting {ENGINE_NAMES[session.engine]} for {session.opponentName}
      </Meta>
    );
  }
  if (engine.kind === "cancelled" || engine.kind === "error") {
    return (
      <Panel padding="md" role="alert">
        <Box sx={{ display: "grid", gap: "var(--space-sm)" }}>
          <Box sx={{ fontWeight: 600, color: "var(--color-ink)" }}>
            {engine.kind === "cancelled"
              ? "Download cancelled"
              : "The opponent could not move"}
          </Box>
          <Meta style={{ margin: 0 }}>
            {engine.kind === "cancelled"
              ? `${session.opponentName} needs Maia (${MAIA_DOWNLOAD_MB} MB, once). You can also play this game against another engine at the same rating.`
              : engine.message}
          </Meta>
          <Box
            sx={{ display: "flex", gap: "var(--space-xs)", flexWrap: "wrap" }}
          >
            <Button
              variant="outlined"
              size="small"
              onClick={controller.retryEngine}
            >
              {engine.kind === "cancelled" ? "Download Maia" : "Try again"}
            </Button>
          </Box>
          {others.length > 0 && substitutes}
        </Box>
      </Panel>
    );
  }
  return null;
}

/** Whose move, check, the match so far, the habit to beat, take back and resign. */
function InGame({
  session,
  controller,
}: {
  session: PlaySession;
  controller: PlayController;
}) {
  const game = useAtomValue(gameAtom);
  const { ladder } = useLadderState();
  const [confirm, setConfirm] = useState(false);
  const myTurn = turnColor(game) === session.playerColor;
  const ready = controller.engine.kind === "ready";
  const bot = session.botId ? getLadderBot(session.botId) : undefined;
  const botState = ladder.bots.find((b) => b.bot.id === session.botId);

  let status: ReactNode;
  if (!ready && !myTurn) status = null;
  else if (myTurn) {
    status = <StatusChip label="Your move" variant="accent" size="md" />;
  } else {
    status = (
      <Box
        component="span"
        sx={{
          "@keyframes thinkingPulse": {
            "0%, 100%": { opacity: 1 },
            "50%": { opacity: 0.55 },
          },
          animation: "thinkingPulse 1.6s ease-in-out infinite",
          "@media (prefers-reduced-motion: reduce)": { animation: "none" },
        }}
      >
        <StatusChip
          label={`${session.opponentName} is thinking`}
          variant="neutral"
          size="md"
        />
      </Box>
    );
  }

  return (
    <Box sx={{ display: "grid", gap: "var(--space-lg)" }}>
      <EngineBlock session={session} controller={controller} />

      {status && (
        <Box
          role="status"
          aria-live="polite"
          sx={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-xs)",
            flexWrap: "wrap",
            minHeight: 28,
          }}
        >
          {status}
          {game.inCheck() && myTurn && (
            <StatusChip label="Check" variant="danger" size="md" />
          )}
        </Box>
      )}

      {session.mode === "ladder" && botState && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-sm)",
            flexWrap: "wrap",
          }}
        >
          <MatchStrip
            results={botState.match.results}
            size={26}
            label={`Match ${botState.match.number}: ${matchLine(botState.match, session.opponentName)}`}
          />
          <Box
            component="span"
            sx={{
              fontSize: "var(--text-sm)",
              color: "var(--color-ink-2)",
              fontWeight: 500,
            }}
          >
            {matchLine(botState.match, session.opponentName)}
          </Box>
        </Box>
      )}

      {bot && (
        <Box
          sx={{
            display: "flex",
            gap: "var(--space-xs)",
            alignItems: "flex-start",
            fontSize: "var(--text-sm)",
            lineHeight: 1.5,
            color: "var(--color-ink-2)",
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
      )}

      <Box sx={{ display: "flex", gap: "var(--space-xs)", flexWrap: "wrap" }}>
        {session.mode === "custom" && (
          <Button
            variant="outlined"
            size="small"
            onClick={controller.takeBack}
            disabled={!controller.canTakeBack}
            startIcon={<UiIcon name="undo" size={16} />}
          >
            Take back
          </Button>
        )}
        <Button variant="text" size="small" onClick={() => setConfirm(true)}>
          Resign
        </Button>
      </Box>

      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        aria-labelledby="resign-title"
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id="resign-title">Resign this game?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {session.mode === "ladder"
              ? `It counts as a loss in your match against ${session.opponentName} and for your rating.`
              : session.mode === "friendly"
                ? "It counts as a loss for your rating. The ladder does not change."
                : "The game is saved as a loss. Custom games are not rated."}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          {/* Resigning loses the game: it never takes the green fill. */}
          <Button
            variant="outlined"
            color="error"
            onClick={() => {
              setConfirm(false);
              controller.resign();
            }}
          >
            Resign
          </Button>
          <Button
            variant="contained"
            onClick={() => setConfirm(false)}
            autoFocus
          >
            Keep playing
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

/** The end: result, rating change, match state and what to do next. */
function Recap({
  session,
  controller,
}: {
  session: PlaySession;
  controller: PlayController;
}) {
  const router = useRouter();
  const end = session.end!;
  const outcome = session.outcome;
  const reviewHref = outcome?.savedGameId
    ? `/analysis?gameId=${outcome.savedGameId}`
    : undefined;
  useKeyboardShortcut(
    "r",
    () => reviewHref && router.push(reviewHref),
    !!reviewHref
  );

  const index = session.botId ? ladderIndex(session.botId) : -1;
  const nextBot = index >= 0 ? LADDER[index + 1] : undefined;

  let matchText: string | undefined;
  let next: { label: string; href: string } | undefined;
  if (session.mode === "ladder" && session.botId) {
    if (outcome?.matchOutcome === "won") {
      matchText = nextBot
        ? `Match won: ${nextBot.name} is unlocked`
        : "Match won: you beat the whole ladder";
      next = nextBot
        ? { label: `Play ${nextBot.name}`, href: ladderGameHref(nextBot.id) }
        : undefined;
    } else if (outcome?.matchOutcome === "lost") {
      matchText = `Match lost. A new match against ${session.opponentName} starts`;
      next = {
        label: "Start a new match",
        href: ladderGameHref(session.botId),
      };
    } else if (outcome?.matchResults) {
      matchText = matchLine(
        {
          results: outcome.matchResults,
          playerScore: outcome.playerScore ?? 0,
          botScore: outcome.botScore ?? 0,
          phase: outcome.matchResults.length >= 3 ? "decider" : "regular",
        },
        session.opponentName
      );
      next = { label: "Next game", href: ladderGameHref(session.botId) };
    } else {
      next = { label: "Next game", href: ladderGameHref(session.botId) };
    }
  } else if (session.mode === "friendly" && session.botId) {
    next = { label: "Play again", href: ladderGameHref(session.botId) };
  } else {
    next = { label: "New custom game", href: "/play?custom=open" };
  }

  const ratingDelta =
    outcome?.ratingAfter !== undefined && outcome.ratingBefore !== undefined
      ? outcome.ratingAfter - outcome.ratingBefore
      : undefined;

  return (
    <Panel padding="lg" as="section" aria-label="Result">
      <Box sx={{ display: "grid", gap: "var(--space-lg)" }}>
        <Box
          sx={{ display: "flex", alignItems: "center", gap: "var(--space-sm)" }}
        >
          <ResultTile outcome={end.result} size={40} />
          <Box
            component="p"
            role="status"
            sx={{
              margin: 0,
              fontFamily: "var(--font-display)",
              fontSize: "var(--text-lg)",
              lineHeight: 1.25,
              fontWeight: "var(--display-weight)",
              letterSpacing: "var(--tracking-head)",
              color: "var(--color-ink)",
            }}
          >
            {endSentence(end, session.opponentName)}.
          </Box>
        </Box>

        {(session.mode !== "custom" || matchText) && (
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: "var(--space-md) var(--space-2xl)",
            }}
          >
            {session.mode !== "custom" && (
              <Box sx={{ display: "grid", gap: "4px" }}>
                <Box
                  sx={{
                    fontSize: "var(--text-xs)",
                    color: "var(--color-muted)",
                  }}
                >
                  Play rating
                </Box>
                {outcome?.ratingAfter !== undefined ? (
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "baseline",
                      gap: "var(--space-xs)",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    <Box
                      component="span"
                      sx={{
                        fontFamily: "var(--font-display)",
                        fontSize: "var(--text-xl)",
                        fontWeight: 600,
                        color: "var(--color-ink)",
                      }}
                    >
                      {Math.round(outcome.ratingAfter)}
                    </Box>
                    {ratingDelta !== undefined && (
                      <Box
                        component="span"
                        sx={{ fontWeight: 600, color: "var(--color-ink-2)" }}
                      >
                        {signed(ratingDelta)}
                      </Box>
                    )}
                  </Box>
                ) : (
                  <Meta style={{ margin: 0 }}>
                    {controller.finalizing ? "Saving" : "Not recorded"}
                  </Meta>
                )}
              </Box>
            )}
            {matchText && (
              <Box sx={{ display: "grid", gap: "4px", minWidth: 0 }}>
                <Box
                  sx={{
                    fontSize: "var(--text-xs)",
                    color: "var(--color-muted)",
                  }}
                >
                  Match {session.matchNumber ?? 1}
                </Box>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: "var(--space-xs)",
                    minHeight: 34,
                    fontWeight: 600,
                    color: "var(--color-ink)",
                  }}
                >
                  {outcome?.matchOutcome === "won" && nextBot && (
                    <BotMark botId={nextBot.id} size={28} />
                  )}
                  {matchText}
                </Box>
              </Box>
            )}
          </Box>
        )}

        {controller.finalizeError && (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-sm)",
              flexWrap: "wrap",
            }}
          >
            <Meta
              role="alert"
              style={{ margin: 0, color: "var(--color-error)" }}
            >
              {controller.finalizeError}
            </Meta>
            <Button
              variant="outlined"
              size="small"
              onClick={controller.retryFinalize}
            >
              Try again
            </Button>
          </Box>
        )}

        <Box sx={{ display: "flex", flexWrap: "wrap", gap: "var(--space-xs)" }}>
          <Button
            variant="contained"
            component={NextLink}
            href={reviewHref ?? "#"}
            disabled={!reviewHref}
          >
            Review this game
            <KeyHint keys={["R"]} tone="onAccent" />
          </Button>
          {next && (
            <Button variant="outlined" component={NextLink} href={next.href}>
              {next.label}
            </Button>
          )}
        </Box>
        <Box>
          <TextLink href="/play">Back to ladder</TextLink>
        </Box>
      </Box>
    </Panel>
  );
}

/**
 * Side panel of the game: who the opponent is, then either the game
 * controls or the result with its next steps, then the moves.
 */
export default function PlayPanel({
  session,
  controller,
}: {
  session: PlaySession;
  controller: PlayController;
}) {
  return (
    <Box
      sx={{ display: "grid", gap: "var(--space-xl)", alignContent: "start" }}
    >
      <GameHeader session={session} />
      {session.end ? (
        <Recap session={session} controller={controller} />
      ) : (
        <InGame session={session} controller={controller} />
      )}
      <PlayMoves />
    </Box>
  );
}

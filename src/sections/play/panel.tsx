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
import { useRouter } from "next/router";
import { ReactNode, useState } from "react";
import {
  Meta,
  Panel,
  ProgressBar,
  ResultBadge,
  Card,
  StatusChip,
  TextLink,
  UiIcon,
  useKeyboardShortcut,
  VisuallyHidden,
} from "@/components/ui";
import {
  getLadderBot,
  MAIA_DOWNLOAD_MB,
  useLadderState,
  usePlayRating,
} from "@/lib/bots";
import { BotMark } from "@/sections/ladder/BotMark";
import { colorWord, recordLine, signed } from "@/sections/ladder/labels";
import { RecordMarks } from "@/sections/ladder/RecordMarks";
import { recapActions } from "./endActions";
import { EndButtons } from "./endButtons";
import PlayMoves, { PlayMovesStrip } from "./moves";
import { ENGINE_NAMES, substituteEngines } from "./newSession";
import { resignRatingChange, resignRatingLine } from "./resignPreview";
import { endSentence, PlaySession, turnColor } from "./session";
import { endCardDismissedAtom, gameAtom } from "./states";
import type { PlayController } from "./usePlayController";

/** Decimal megabytes, as the download size is quoted. */
const MB = 1_000_000;

/** What kind of game this is, and what it counts for. The name and rating sit above the board. */
function GameHeader({ session }: { session: PlaySession }) {
  const context =
    session.mode === "ladder"
      ? `Ladder game ${session.gameNumber ?? 1}. Counts for the ladder and your rating.`
      : session.mode === "friendly"
        ? "Friendly game. Counts for your rating, not for the ladder."
        : "Custom game. Not rated and not on the ladder.";
  return (
    <header>
      <VisuallyHidden as="h1">
        Game against {session.botId ? session.opponentName : "Stockfish"},{" "}
        {session.opponentElo}
      </VisuallyHidden>
      <Meta style={{ margin: 0 }}>
        {context} You play {colorWord(session.playerColor)}.
      </Meta>
    </header>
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

/** Whose move, check, your record against the bot, the habit to beat, take back and resign. */
function InGame({
  session,
  controller,
  compact = false,
}: {
  session: PlaySession;
  controller: PlayController;
  compact?: boolean;
}) {
  const game = useAtomValue(gameAtom);
  const { ladder } = useLadderState();
  const { rating } = usePlayRating();
  const [confirm, setConfirm] = useState(false);
  const [habitOpen, setHabitOpen] = useState(!compact);
  const resignLine = resignRatingLine(
    resignRatingChange(session.mode, rating, session.opponentElo),
    session.mode
  );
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
    <Box
      sx={{
        display: "grid",
        gap: compact ? "var(--space-xs)" : "var(--space-lg)",
      }}
    >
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

      {compact && <PlayMovesStrip />}

      {!compact && (bot || (session.mode !== "custom" && botState)) && (
        <Box component="section" aria-label="About this opponent">
          {compact && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "var(--space-sm)",
              }}
            >
              <Box
                component="span"
                sx={{
                  fontSize: "var(--text-sm)",
                  fontWeight: 600,
                  color: "var(--color-ink)",
                }}
              >
                How to beat {session.opponentName}
              </Box>
              <Button
                variant="text"
                size="small"
                aria-expanded={habitOpen}
                aria-controls="habit-card"
                onClick={() => setHabitOpen((o) => !o)}
              >
                {habitOpen ? "Hide" : "Show"}
              </Button>
            </Box>
          )}
          {habitOpen && (
            <Box
              id="habit-card"
              sx={{ marginTop: compact ? "var(--space-2xs)" : 0 }}
            >
              <Card padding="md">
                <Box sx={{ display: "grid", gap: "var(--space-md)" }}>
                  {session.mode !== "custom" && botState && (
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: "var(--space-sm)",
                        flexWrap: "wrap",
                      }}
                    >
                      <RecordMarks record={botState.record} size={26} />
                      <Box
                        component="span"
                        sx={{
                          fontSize: "var(--text-sm)",
                          color: "var(--color-ink-2)",
                          fontWeight: 500,
                        }}
                      >
                        {recordLine(botState.record)}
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
                </Box>
              </Card>
            </Box>
          )}
        </Box>
      )}

      <Box sx={{ display: "flex", gap: "var(--space-sm)", flexWrap: "wrap" }}>
        {session.mode === "custom" && (
          <Button
            variant="outlined"
            onClick={controller.takeBack}
            disabled={!controller.canTakeBack}
            startIcon={<UiIcon name="undo" size={16} />}
          >
            Take back
          </Button>
        )}
        <Button
          variant="outlined"
          color="error"
          onClick={() => setConfirm(true)}
          startIcon={<UiIcon name="flag" size={16} />}
        >
          Resign
        </Button>
      </Box>

      {compact && (bot || (session.mode !== "custom" && botState)) && (
        <Box component="section" aria-label="About this opponent">
          {compact && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "var(--space-sm)",
              }}
            >
              <Box
                component="span"
                sx={{
                  fontSize: "var(--text-sm)",
                  fontWeight: 600,
                  color: "var(--color-ink)",
                }}
              >
                How to beat {session.opponentName}
              </Box>
              <Button
                variant="text"
                size="small"
                aria-expanded={habitOpen}
                aria-controls="habit-card"
                onClick={() => setHabitOpen((o) => !o)}
              >
                {habitOpen ? "Hide" : "Show"}
              </Button>
            </Box>
          )}
          {habitOpen && (
            <Box
              id="habit-card"
              sx={{ marginTop: compact ? "var(--space-2xs)" : 0 }}
            >
              <Card padding="md">
                <Box sx={{ display: "grid", gap: "var(--space-md)" }}>
                  {session.mode !== "custom" && botState && (
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: "var(--space-sm)",
                        flexWrap: "wrap",
                      }}
                    >
                      <RecordMarks record={botState.record} size={26} />
                      <Box
                        component="span"
                        sx={{
                          fontSize: "var(--text-sm)",
                          color: "var(--color-ink-2)",
                          fontWeight: 500,
                        }}
                      >
                        {recordLine(botState.record)}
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
                </Box>
              </Card>
            </Box>
          )}
        </Box>
      )}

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
            <Box component="strong" sx={{ color: "var(--color-ink)" }}>
              {resignLine}
            </Box>{" "}
            {session.mode === "ladder"
              ? `It counts as a loss against ${session.opponentName} in your record and for your rating.`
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

/** The end: result, rating change, record and what to do next. */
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

  const { statusText, record, nextBot } = recapActions(session);

  const ratingDelta =
    outcome?.ratingAfter !== undefined && outcome.ratingBefore !== undefined
      ? outcome.ratingAfter - outcome.ratingBefore
      : undefined;

  return (
    <Card
      padding="lg"
      as="section"
      aria-label="Result"
      tone={end.result === "win" ? "tint" : "raised"}
    >
      <Box sx={{ display: "grid", gap: "var(--space-lg)" }}>
        <Box
          sx={{ display: "flex", alignItems: "center", gap: "var(--space-sm)" }}
        >
          <ResultBadge outcome={end.result} size={48} />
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

        {session.mode !== "custom" && (
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: "var(--space-md) var(--space-2xl)",
            }}
          >
            <Box sx={{ display: "grid", gap: "4px" }}>
              <Box
                sx={{
                  fontSize: "var(--text-xs)",
                  color: "var(--color-muted)",
                }}
              >
                Game rating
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
            {(statusText || record) && (
              <Box sx={{ display: "grid", gap: "4px", minWidth: 0 }}>
                <Box
                  sx={{
                    fontSize: "var(--text-xs)",
                    color: "var(--color-muted)",
                  }}
                >
                  {session.mode === "ladder" ? "Ladder" : "Record"}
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
                  {session.end?.result === "win" &&
                    session.mode === "ladder" &&
                    nextBot && <BotMark botId={nextBot.id} size={28} />}
                  {statusText ?? (record ? recordLine(record) : null)}
                </Box>
                {statusText && record && (
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: "var(--space-sm)",
                      flexWrap: "wrap",
                      fontSize: "var(--text-sm)",
                      color: "var(--color-ink-2)",
                    }}
                  >
                    {recordLine(record)}
                    <RecordMarks record={record} />
                  </Box>
                )}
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

        <Box
          sx={{
            display: "grid",
            gap: "var(--space-sm)",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(auto-fit, minmax(190px, max-content))",
            },
          }}
        >
          <EndButtons session={session} size="hero" hint />
        </Box>
        <Box>
          <TextLink href="/play">Back to ladder</TextLink>
        </Box>
      </Box>
    </Card>
  );
}

/**
 * Side panel of the game: who the opponent is, then either the game
 * controls or the result with its next steps, then the moves.
 */
export default function PlayPanel({
  session,
  controller,
  compact = false,
}: {
  session: PlaySession;
  controller: PlayController;
  compact?: boolean;
}) {
  const dismissed = useAtomValue(endCardDismissedAtom);
  return (
    <Box
      sx={{
        display: "grid",
        gap: compact ? "var(--space-sm)" : "var(--space-lg)",
        alignContent: "start",
      }}
    >
      <GameHeader session={session} />
      {session.end ? (
        dismissed === session.uid || controller.finalizeError ? (
          <Recap session={session} controller={controller} />
        ) : null
      ) : (
        <InGame session={session} controller={controller} compact={compact} />
      )}
      {compact ? session.end ? <PlayMovesStrip /> : null : <PlayMoves />}
    </Box>
  );
}

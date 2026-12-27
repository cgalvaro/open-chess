import { Box, Button, useMediaQuery } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useMemo, useState } from "react";
import Board from "@/components/board";
import type { Square } from "@/components/board/types";
import {
  EmptyState,
  MiniBoard,
  KeyHint,
  MoveSequence,
  MoveText,
  ProgressBar,
  RowItem,
  RowList,
  Section,
  sideOfPly,
  StickyActionBar,
  UiIcon,
  useKeyboardShortcut,
} from "@/components/ui";
import { calendarDaysUntil, dueLabel } from "@/lib/puzzles/srs";
import {
  cardId,
  openItems,
  planPractice,
  planSession,
  reachOf,
  sideWord,
  summarise,
  type Cards,
  type RepertoireGraph,
  type Shares,
  type Target,
} from "@/lib/repertoire";
import { WIDE_QUERY } from "@/sections/analysis/workspace";
import { Color } from "@/types/enums";
import { readLine } from "./path";
import { trainerGameAtom } from "./states";
import { boardStage, ErrorNote, ViewHead } from "./ui";
import { useTrainer, type Trainer as Player } from "./useTrainer";
import { duration, plural } from "./words";

const PRACTICE_MOVES = 20;

const Aside = styled("aside")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  alignContent: "start",
  gap: "var(--space-md)",
  minWidth: 0,
});

const Prompt = styled("div")({
  minHeight: 96,
  "& h2": {
    display: "flex",
    alignItems: "center",
    gap: "var(--space-xs)",
    margin: 0,
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-2xl)",
    fontWeight: "var(--title-weight)",
    lineHeight: 1.25,
    letterSpacing: "var(--tracking-head)",
    color: "var(--color-ink)",
  },
  "& p": {
    margin: "var(--space-2xs) 0 0",
    fontSize: "var(--text-md)",
    lineHeight: 1.45,
    color: "var(--color-ink-2)",
  },
});

const Meter = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "center",
  gap: "var(--space-sm)",
  fontSize: "var(--text-sm)",
  fontWeight: 600,
  fontVariantNumeric: "tabular-nums",
  color: "var(--color-ink-2)",
});

/** Three figures over their words, side by side on every screen. */
const Figures = styled("dl")({
  display: "grid",
  gridAutoFlow: "column",
  gridAutoColumns: "minmax(0, 1fr)",
  gap: "var(--space-md)",
  margin: 0,
  "& > div": { display: "flex", flexDirection: "column-reverse", gap: 4 },
  "& dd": {
    margin: 0,
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-3xl)",
    fontWeight: "var(--figure-weight)",
    lineHeight: 1.1,
    color: "var(--color-ink)",
    fontVariantNumeric: "lining-nums",
  },
  "& dt": {
    minHeight: "2.8em",
    fontSize: "var(--text-sm)",
    lineHeight: 1.4,
    color: "var(--color-ink-2)",
  },
});

const PromptText = ({ p }: { p: Player }) => {
  const move = p.step?.move;
  const san = move && <MoveText san={move.san} side={sideOfPly(p.index)} />;
  switch (p.phase) {
    case "teach":
      return (
        <>
          <h2>New move: {san}</h2>
          <p>
            {move?.note ??
              "Play it on the board. You will be asked for it later."}
          </p>
        </>
      );
    case "ask":
      return (
        <>
          <h2>Your move</h2>
          <p>
            {p.queue.get(move?.id ?? "")?.stage === "again"
              ? "You missed this one before. Once more, from memory."
              : "What do you play here?"}
          </p>
        </>
      );
    case "shown":
      return (
        <>
          <h2>You play {san}</h2>
          <p>
            {p.wrong ? (
              <>
                Not <MoveText san={p.wrong} side={sideOfPly(p.index)} />. Play
                your move to go on; it comes back later in this session.
              </>
            ) : (
              "Play it to go on. It comes back later in this session."
            )}
            {move?.note && ` ${move.note}`}
          </p>
        </>
      );
    case "lineEnd":
      return (
        <>
          <h2>
            <UiIcon name="check" size={24} strokeWidth={2.4} /> Line done
          </h2>
          <p>
            {openItems(p.queue).length > 0
              ? "The next one starts in a moment."
              : "That was the last one."}
          </p>
        </>
      );
    default:
      return (
        <>
          <h2>Watch the line</h2>
          <p>The moves up to your next question.</p>
        </>
      );
  }
};

function Summary({
  p,
  graph,
  cards,
  now,
  practice,
  onBack,
  onAgain,
  onOpen,
  more,
}: {
  p: Player;
  graph: RepertoireGraph;
  cards: Cards;
  now: Date;
  practice: boolean;
  onBack: () => void;
  onAgain: () => void;
  onOpen: (sans: string[]) => void;
  /** Moves still due or new after this session. */
  more: number;
}) {
  const result = summarise(p.queue);
  const missed = result.missed.map((move) => ({
    move,
    sans: p.history.find((h) => h.move.id === move.id)?.sans ?? [move.san],
  }));
  const tomorrow = graph.ownMoves.filter((move) => {
    const card = cards.get(cardId(move));
    return card && calendarDaysUntil(new Date(card.due), now) === 1;
  }).length;
  if (result.answered === 0)
    return (
      <EmptyState
        size="page"
        title="No move answered"
        description="Your schedule is as it was."
        actions={
          <Button variant="contained" onClick={onBack}>
            Back to the overview
          </Button>
        }
      />
    );
  return (
    <Box sx={{ display: "grid", gap: "var(--space-lg)", maxWidth: 720 }}>
      <Box component="p" sx={{ margin: 0 }}>
        {plural(p.lines, "line")} in {duration(p.elapsed)}.{" "}
        {tomorrow > 0
          ? `${plural(tomorrow, "move")} to review tomorrow.`
          : "Nothing to review tomorrow."}
      </Box>
      <Figures>
        {result.reviews > 0 && (
          <div>
            <dt>Right at the first try</dt>
            <dd>
              {result.firstTry} of {result.reviews}
            </dd>
          </div>
        )}
        {!practice && (
          <div>
            <dt>New moves learned</dt>
            <dd>{result.learned}</dd>
          </div>
        )}
        <div>
          <dt>Moves missed</dt>
          <dd>{result.missed.length}</dd>
        </div>
      </Figures>
      {missed.length > 0 && (
        <Section title="Moves to look at again">
          <RowList>
            {missed.map(({ move, sans }) => {
              const card = cards.get(cardId(move));
              return (
                <RowItem
                  key={move.id}
                  leading={
                    <MiniBoard
                      fen={readLine(sans.slice(0, -1)).fens[sans.length - 1]}
                      size={72}
                      orientation={graph.side === "w" ? "white" : "black"}
                    />
                  }
                  title={<MoveSequence moves={sans} startPly={0} wrap />}
                  meta={
                    card
                      ? `Next review ${dueLabel(new Date(card.due), now)}`
                      : "Still new"
                  }
                  onClick={() => onOpen(sans.slice(0, -1))}
                  trailing={<UiIcon name="chevronRight" size={18} />}
                />
              );
            })}
          </RowList>
        </Section>
      )}
      <StickyActionBar label="What next">
        {more > 0 && !practice && (
          <Button variant="contained" size="hero" onClick={onAgain}>
            Train {plural(more, "more move", "more moves")}
          </Button>
        )}
        <Button
          variant={more > 0 && !practice ? "outlined" : "contained"}
          size="hero"
          onClick={onBack}
        >
          Overview
        </Button>
      </StickyActionBar>
    </Box>
  );
}

function Session({
  graph,
  shares,
  targets,
  cards,
  now,
  practice,
  more,
  onBack,
  onAgain,
  onOpen,
}: {
  graph: RepertoireGraph;
  shares: Shares;
  targets: Target[];
  cards: Cards;
  now: Date;
  practice: boolean;
  more: number;
  onBack: () => void;
  onAgain: () => void;
  onOpen: (sans: string[]) => void;
}) {
  const wide = useMediaQuery(WIDE_QUERY, { noSsr: true });
  const p = useTrainer(graph, shares, targets);
  const waiting =
    p.phase === "ask" || p.phase === "teach" || p.phase === "shown";
  useKeyboardShortcut("h", p.showAnswer, p.phase === "ask");
  useKeyboardShortcut("Escape", p.finish, p.phase !== "done");

  if (p.phase === "done")
    return (
      <>
        <ViewHead
          title={practice ? "Practice done" : "Session done"}
          onBack={onBack}
        />
        {p.saveError && (
          <ErrorNote>Some answers could not be saved on this device.</ErrorNote>
        )}
        <Summary
          p={p}
          graph={graph}
          cards={cards}
          now={now}
          practice={practice}
          more={more}
          onBack={onBack}
          onAgain={onAgain}
          onOpen={onOpen}
        />
      </>
    );

  const colour = graph.side === "w" ? Color.White : Color.Black;
  const uci = p.step?.move.uci;
  const shown = (p.phase === "teach" || p.phase === "shown") && uci;
  const done = targets.length - openItems(p.queue).length;

  const board = (
    <Board
      id="repertoire-trainer"
      gameAtom={trainerGameAtom}
      canPlay={colour}
      boardOrientation={colour}
      interactive={waiting}
      onMoveAttempt={p.onMoveAttempt}
      onMove={p.onMove}
      arrows={
        shown
          ? [
              {
                from: uci.slice(0, 2) as Square,
                to: uci.slice(2, 4) as Square,
                kind: "best",
              },
            ]
          : []
      }
      hidePlayers
      compact
      fit={wide ? "contain" : "width"}
      ariaLabel={`Training board, you play ${sideWord(graph.side)}`}
    />
  );

  const meter = (
    <Meter>
      <ProgressBar
        value={(done / targets.length) * 100}
        height={8}
        label="Moves done in this session"
      />
      <span>
        {done} of {targets.length}
      </span>
    </Meter>
  );

  const prompt = (
    <div aria-live="polite">
      <Prompt>
        <PromptText p={p} />
      </Prompt>
    </div>
  );

  const line = p.sans.length > 0 && (
    <MoveSequence moves={p.sans} startPly={0} emphasizeFirst={false} wrap />
  );

  const actions = (
    <>
      <Button
        variant="outlined"
        size={wide ? "medium" : "large"}
        disabled={p.phase !== "ask"}
        onClick={p.showAnswer}
      >
        Show me <KeyHint keys={["H"]} />
      </Button>
      <Button
        variant={wide ? "text" : "outlined"}
        size={wide ? "medium" : "large"}
        onClick={p.finish}
      >
        End session
      </Button>
    </>
  );

  const log = p.history.length > 0 && (
    <Section title="Answered">
      <RowList>
        {p.history.slice(0, 6).map((h, i) => (
          <RowItem
            key={p.history.length - i}
            leading={<UiIcon name={h.correct ? "check" : "close"} size={20} />}
            title={
              <MoveSequence
                moves={h.sans.slice(-3)}
                startPly={Math.max(0, h.sans.length - 3)}
                emphasizeFirst={false}
              />
            }
            meta={
              h.correct
                ? h.card
                  ? `Right. Next review ${dueLabel(new Date(h.card.due), now)}`
                  : "Right this time"
                : "Missed. It comes back in this session"
            }
          />
        ))}
      </RowList>
    </Section>
  );

  if (!wide)
    return (
      <Box sx={{ display: "grid", gap: "var(--space-xs)" }}>
        <ViewHead title={`Train as ${sideWord(graph.side)}`} onBack={onBack} />
        {meter}
        <Box sx={{ width: "min(100%, 56dvh)", marginX: "auto" }}>{board}</Box>
        {prompt}
        {line}
        {log}
        <StickyActionBar label="Session">{actions}</StickyActionBar>
      </Box>
    );
  return (
    <Box sx={boardStage}>
      <Box sx={{ minWidth: 0, minHeight: 0 }}>{board}</Box>
      <Box
        sx={{
          minWidth: 0,
          minHeight: 0,
          overflowY: "auto",
          scrollbarWidth: "thin",
          padding: "2px var(--row-pad-x) var(--space-md)",
        }}
      >
        <Aside aria-label="Training">
          <ViewHead
            title={`Train as ${sideWord(graph.side)}`}
            onBack={onBack}
          />
          {meter}
          {prompt}
          {line}
          <Box sx={{ display: "flex", gap: "var(--space-sm)" }}>{actions}</Box>
          {p.saveError && (
            <ErrorNote>
              Some answers could not be saved on this device.
            </ErrorNote>
          )}
          {log}
        </Aside>
      </Box>
    </Box>
  );
}

export interface TrainerProps {
  graph: RepertoireGraph;
  /** Empty when the master games could not be loaded: every reply is then as likely. */
  shares: Shares;
  cards: Cards;
  now: Date;
  newLimit: number;
  practice: boolean;
  /** Train only what comes after this position. */
  under?: string;
  onBack: () => void;
  onOpen: (sans: string[]) => void;
}

/** One training session after another; each is planned when it starts. */
export function Trainer(props: TrainerProps) {
  const { graph, shares, cards, now, newLimit, practice, under } = props;
  const [round, setRound] = useState(0);
  const plan = () =>
    practice
      ? planPractice(graph, cards, { max: PRACTICE_MOVES, under })
      : planSession(graph, cards, reachOf(graph, shares), new Date(), {
          maxNew: newLimit,
          under,
        });
  const [session, setSession] = useState(() => ({
    graph,
    shares,
    targets: plan(),
  }));
  // What another round would hold.
  const more = useMemo(
    () =>
      planSession(graph, cards, new Map(), now, { maxNew: newLimit, under })
        .length,
    [graph, cards, now, newLimit, under]
  );

  if (session.targets.length === 0)
    return (
      <>
        <ViewHead
          title={`Train as ${sideWord(graph.side)}`}
          onBack={props.onBack}
        />
        <EmptyState
          size="page"
          title={under ? "Nothing to train from here" : "Nothing to train now"}
          description={
            under
              ? "Every move after this position is learned and not due yet, or the line ends here."
              : "Every move is learned and not due yet. New moves you add are asked in the next session."
          }
          actions={
            <Button variant="contained" onClick={props.onBack}>
              Back to the overview
            </Button>
          }
        />
      </>
    );
  return (
    <Session
      key={round}
      graph={session.graph}
      shares={session.shares}
      targets={session.targets}
      cards={cards}
      now={now}
      practice={practice}
      more={more}
      onBack={props.onBack}
      onOpen={props.onOpen}
      onAgain={() => {
        setSession({ graph, shares, targets: plan() });
        setRound((r) => r + 1);
      }}
    />
  );
}

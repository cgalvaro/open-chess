import {
  Box,
  Button,
  FormControlLabel,
  Switch,
  TextField,
  useMediaQuery,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { useSetAtom } from "jotai";
import { useEffect, useMemo, useState } from "react";
import Board from "@/components/board";
import type { Square } from "@/components/board/types";
import {
  EmptyState,
  MoveText,
  sideOfPly,
  UiIcon,
  useKeyboardShortcut,
} from "@/components/ui";
import { gameFromPath, positionKey } from "@/lib/explorer";
import { findLastOpening } from "@/lib/openings";
import {
  moveId,
  NOTE_MAX,
  ownResults,
  reachOf,
  sideWord,
  type GraphMove,
} from "@/lib/repertoire";
import { WIDE_QUERY } from "@/sections/analysis/workspace";
import { useMasterPosition } from "@/sections/explorer";
import { Trail } from "@/sections/explorer/Trail";
import { Color } from "@/types/enums";
import { CandidateList } from "./CandidateList";
import { candidatesAt, suggestReplies, type Candidate } from "./candidates";
import type { MasterData, OwnerGames, Repertoire } from "./hooks";
import type { Line } from "./path";
import { builderGameAtom } from "./states";
import { boardStage, Dock, ErrorNote, Loading, Text, ViewHead } from "./ui";
import { chance } from "./words";

const Aside = styled("aside")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  alignContent: "start",
  gap: "var(--space-sm)",
  minWidth: 0,
  "& h2": {
    margin: 0,
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-lg)",
    fontWeight: "var(--title-weight)",
    lineHeight: 1.3,
    color: "var(--color-ink)",
  },
});

const Row = styled("div")({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "var(--space-xs)",
});

const SuggestText = styled("p")({
  margin: "0 0 var(--space-sm)",
  fontSize: "var(--text-md)",
  lineHeight: 1.45,
  color: "var(--color-ink-2)",
  "& b": { color: "var(--color-ink)" },
});

/** The owner's words on the last move. Saved when the field is left. */
function NoteField({
  move,
  onSave,
}: {
  move: GraphMove;
  onSave: (note: string) => void;
}) {
  const [open, setOpen] = useState(Boolean(move.note));
  const [text, setText] = useState(move.note ?? "");
  if (!open)
    return (
      <Row>
        <Button
          size="small"
          variant="text"
          onClick={() => setOpen(true)}
          startIcon={<UiIcon name="plus" size={16} />}
        >
          Add a note on {move.san}
        </Button>
      </Row>
    );
  return (
    <TextField
      label={`Your note on ${move.san}`}
      value={text}
      onChange={(e) => setText(e.target.value.slice(0, NOTE_MAX))}
      onBlur={() => onSave(text)}
      multiline
      maxRows={4}
      fullWidth
      size="small"
      helperText="Shown when you train this move"
    />
  );
}

const names = (moves: Candidate[], ply: number) =>
  moves.map((c, i) => (
    <span key={c.uci}>
      {i > 0 && (i === moves.length - 1 ? " and " : ", ")}
      <b>
        <MoveText san={c.san} side={sideOfPly(ply)} />
      </b>{" "}
      {c.masters?.sharePct}%
    </span>
  ));

export interface BuilderProps {
  repertoire: Repertoire;
  master: MasterData;
  games: OwnerGames;
  /** The line on the board. */
  line: Line;
  onPath: (sans: string[]) => void;
  onBack: () => void;
  /** Adds the line to the repertoire. */
  onAddLines: (lines: string[][]) => void;
  onRemove: (id: string) => void;
  onNote: (move: GraphMove, note: string) => void;
  onTrainHere: () => void;
}

export function Builder({
  repertoire,
  master,
  games,
  line,
  onPath,
  onBack,
  onAddLines,
  onRemove,
  onNote,
  onTrainHere,
}: BuilderProps) {
  const { graph } = repertoire;
  const { sans, ucis, fens } = line;
  const wide = useMediaQuery(WIDE_QUERY, { noSsr: true });
  const [adding, setAdding] = useState(true);
  const [flipped, setFlipped] = useState(false);
  const [hover, setHover] = useState<{ fen: string; uci: string }>();
  const [retry, setRetry] = useState(0);
  const setGame = useSetAtom(builderGameAtom);

  const ply = sans.length;
  const fen = fens[ply];
  const key = positionKey(fen);
  const ownTurn = sideOfPly(ply) === graph.side;
  const position = graph.positions.get(key);

  useEffect(() => {
    setGame(gameFromPath(line.sans));
  }, [line, setGame]);

  const masters = useMasterPosition(fen, retry);
  const stats = masters.status === "ready" ? masters.data : undefined;
  const own = useMemo(
    () => ownResults(games.lines, graph.side),
    [games.lines, graph.side]
  );
  const candidates = useMemo(
    () => candidatesAt(graph, key, stats, own),
    [graph, key, stats, own]
  );
  const suggested = ownTurn ? [] : suggestReplies(candidates, stats);
  const topMaster = candidates.find((c) => c.uci === stats?.moves[0]?.uci);
  const opening = useMemo(
    () => findLastOpening(fens.slice(1))?.opening,
    [fens]
  );
  const reach = useMemo(
    () =>
      master.settled && reachOf(master.settled.graph, master.settled.shares),
    [master.settled]
  );
  const inside = graph.reachable.has(key) && graph.moves.size > 0;
  const often = inside ? reach?.get(key) : undefined;

  const lastMove = ply
    ? graph.moves.get(
        moveId(graph.side, positionKey(fens[ply - 1]), ucis[ply - 1])
      )
    : undefined;

  const play = (uci: string) => {
    const candidate = candidates.find((c) => c.uci === uci);
    const san = candidate?.san;
    if (!san) return;
    if (adding && candidate.status !== "main" && candidate.status !== "covered")
      onAddLines([[...ucis, uci]]);
    onPath([...sans, san]);
  };
  const next = position?.main ?? position?.moves[0];
  const forward = () => next && onPath([...sans, next.san]);
  const back = () => onPath(sans.slice(0, -1));
  useKeyboardShortcut("ArrowLeft", back, ply > 0);
  useKeyboardShortcut("ArrowRight", forward, Boolean(next));

  const arrow = hover && hover.fen === fen ? hover.uci : undefined;
  const main = position?.main;
  const arrows = arrow
    ? [{ uci: arrow, kind: "idea" as const }]
    : main
      ? [{ uci: main.uci, kind: "best" as const }]
      : [];

  const board = (
    <Board
      id="repertoire-builder"
      canPlay
      gameAtom={builderGameAtom}
      boardOrientation={
        (graph.side === "w") !== flipped ? Color.White : Color.Black
      }
      hidePlayers
      compact
      fit={wide ? "contain" : "width"}
      arrows={arrows.map((a) => ({
        from: a.uci.slice(0, 2) as Square,
        to: a.uci.slice(2, 4) as Square,
        kind: a.kind,
      }))}
      onMove={(move) => {
        const uci = move.from + move.to + (move.promotion ?? "");
        const known = candidates.find((c) => c.uci === uci);
        if (adding && known?.status !== "main" && known?.status !== "covered")
          onAddLines([[...ucis, uci]]);
        onPath([...sans, move.san]);
      }}
      ariaLabel={`Repertoire board, ${sideWord(graph.side)} repertoire`}
    />
  );

  const suggestion =
    masters.status !== "ready" ? null : ownTurn ? (
      !main && topMaster?.masters ? (
        <div>
          <SuggestText>
            Choose your move here. Masters play{" "}
            <b>
              <MoveText san={topMaster.san} side={sideOfPly(ply)} />
            </b>{" "}
            most, in {topMaster.masters.sharePct}% of games.
          </SuggestText>
          <Button
            variant="contained"
            onClick={() => {
              onAddLines([[...ucis, topMaster.uci]]);
              onPath([...sans, topMaster.san]);
            }}
          >
            Play {topMaster.san}
          </Button>
        </div>
      ) : null
    ) : suggested.length > 0 ? (
      <div>
        <SuggestText>
          Common replies you have not covered: {names(suggested, ply)}.
        </SuggestText>
        <Button
          variant="outlined"
          onClick={() => onAddLines(suggested.map((c) => [...ucis, c.uci]))}
        >
          {suggested.length === 1
            ? `Add ${suggested[0].san}`
            : `Add all ${suggested.length}`}
        </Button>
      </div>
    ) : null;

  const list =
    masters.status === "loading" ? (
      <Loading label="Loading the moves" heights={[60, 60, 60, 60]} />
    ) : (
      <>
        {masters.status === "error" && (
          <ErrorNote onRetry={() => setRetry((n) => n + 1)}>
            The master games could not be loaded. Your own moves still show.
          </ErrorNote>
        )}
        {candidates.length > 0 ? (
          <CandidateList
            key={key}
            candidates={candidates}
            ply={ply}
            onPlay={play}
            onAdd={(uci) => onAddLines([[...ucis, uci]])}
            onRemove={onRemove}
            onHover={(uci) => setHover(uci ? { fen, uci } : undefined)}
          />
        ) : (
          masters.status === "ready" && (
            <EmptyState
              size="inline"
              title="Past the master games"
              description="Fewer than five master games got here and none of yours. Play a move on the board to go on."
            />
          )
        )}
      </>
    );

  const panel = (
    <Aside aria-label="Build your repertoire">
      {wide && (
        <ViewHead title={`Build as ${sideWord(graph.side)}`} onBack={onBack} />
      )}
      <div>
        <h2>{opening?.name ?? (ply ? "Unnamed line" : "Starting position")}</h2>
        <Text>
          {inside
            ? often !== undefined && often > 0
              ? `In your repertoire. You will meet it in ${chance(often)} of games.`
              : "In your repertoire."
            : ply === 0
              ? "Play your first move on the board, or pick one below."
              : "Not in your repertoire yet."}
        </Text>
      </div>
      {ply > 0 && (
        <Trail moves={sans} onGoTo={(count) => onPath(sans.slice(0, count))} />
      )}
      {wide && (
        <Row>
          <Button
            size="small"
            variant="outlined"
            disabled={ply === 0}
            onClick={() => onPath([])}
            startIcon={<UiIcon name="first" size={16} />}
          >
            Start
          </Button>
          <Button
            size="small"
            variant="outlined"
            disabled={ply === 0}
            onClick={back}
            startIcon={<UiIcon name="chevronLeft" size={16} />}
          >
            Back
          </Button>
          <Button
            size="small"
            variant="outlined"
            disabled={!next}
            onClick={forward}
            startIcon={<UiIcon name="chevronRight" size={16} />}
          >
            Next
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={() => setFlipped((f) => !f)}
            startIcon={<UiIcon name="flip" size={16} />}
          >
            Flip
          </Button>
        </Row>
      )}
      <Row sx={{ justifyContent: "space-between" }}>
        <FormControlLabel
          control={
            <Switch
              checked={adding}
              onChange={(e) => setAdding(e.target.checked)}
            />
          }
          label="Add moves as I play them"
        />
        {wide && inside && (
          <Button
            size="small"
            variant="outlined"
            onClick={onTrainHere}
            startIcon={<UiIcon name="learn" size={16} />}
          >
            Train from here
          </Button>
        )}
      </Row>
      {suggestion}
      {list}
      {lastMove && (
        <NoteField
          key={lastMove.id}
          move={lastMove}
          onSave={(note) => onNote(lastMove, note)}
        />
      )}
    </Aside>
  );

  if (!wide)
    return (
      <Box sx={{ display: "grid", gap: "var(--space-xs)" }}>
        <ViewHead title={`Build as ${sideWord(graph.side)}`} onBack={onBack} />
        <Box sx={{ width: "min(100%, 60dvh)", marginX: "auto" }}>{board}</Box>
        {panel}
        <Dock
          label="Line navigation"
          items={[
            {
              label: "Start",
              name: "Go to the start",
              icon: "first",
              onClick: () => onPath([]),
              disabled: ply === 0,
            },
            {
              label: "Back",
              name: "Back one move",
              icon: "chevronLeft",
              onClick: back,
              disabled: ply === 0,
            },
            {
              label: "Next",
              name: "Next move of your repertoire",
              icon: "chevronRight",
              onClick: forward,
              disabled: !next,
            },
            {
              label: "Flip",
              name: "Flip board",
              icon: "flip",
              onClick: () => setFlipped((f) => !f),
            },
            {
              label: "Train",
              name: "Train from here",
              icon: "learn",
              onClick: onTrainHere,
              disabled: !inside,
            },
          ]}
        />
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
        {panel}
      </Box>
    </Box>
  );
}

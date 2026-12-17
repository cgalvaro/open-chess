import { Box, Button, IconButton, Tooltip, useMediaQuery } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useSetAtom } from "jotai";
import { useRouter } from "next/router";
import { ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import Board from "@/components/board";
import type { Square } from "@/components/board/types";
import {
  EmptyState,
  Illustration,
  KeyHint,
  NO_KEYBOARD_MEDIA,
  PageHeader,
  Section,
  UiIcon,
  useKeyboardShortcut,
  VisuallyHidden,
} from "@/components/ui";
import {
  explorer,
  explorerHref,
  extendPath,
  movesBackToKnown,
  parseMovesParam,
  pgnFromPath,
  plyOfFen,
  replayPath,
} from "@/lib/explorer";
import { findLastOpening, type OpeningLine } from "@/lib/openings";
import { playSoundFromMove } from "@/lib/sounds";
import { stageHeight, WIDE_QUERY } from "@/sections/analysis/workspace";
import {
  boardAtom,
  gameAtom as analysisGameAtom,
  gameEvalAtom,
} from "@/sections/analysis/states";
import { NavButton } from "@/sections/analysis/ui";
import { shell } from "@/theme/tokens";
import { Color } from "@/types/enums";
import { Chess } from "chess.js";
import { OpeningSearch } from "./OpeningSearch";
import { PositionMoves, Source } from "./PositionMoves";
import { SourceToggle } from "./SourceToggle";
import { explorerGameAtom } from "./states";
import { Trail } from "./Trail";

const Aside = styled("aside")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-sm)",
  minWidth: 0,
  paddingBottom: "var(--space-lg)",
  "@media (min-width: 960px)": { gap: "var(--space-md)" },
});

/** The opening on phones: name and code on one row, no region heading size. */
const PhoneTitle = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-sm)",
  "& h2": {
    flex: 1,
    minWidth: 0,
    margin: 0,
    fontSize: "var(--text-md)",
    fontWeight: 600,
    lineHeight: 1.3,
    letterSpacing: "var(--tracking-head)",
    color: "var(--color-ink)",
    textWrap: "balance",
  },
});

const Toolbar = styled("div")({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "var(--space-2xs) var(--space-xs)",
  marginTop: "var(--space-sm)",
});

const Line = styled("div")({
  minHeight: 44,
  display: "flex",
  alignItems: "center",
  "& > span": { fontSize: "var(--text-md)" },
});

const Hint = styled("p")({
  margin: "var(--space-xs) 0 0",
  fontSize: "var(--text-sm)",
  lineHeight: 1.6,
  color: "var(--color-muted)",
});

/** Keyboard help: nothing to say on a touch screen. */
const KeysHint = styled(Hint)({
  [NO_KEYBOARD_MEDIA]: { display: "none" },
});

const Eco = styled("span")({
  fontFamily: "var(--font-outlier)",
  fontSize: "var(--text-sm)",
  fontWeight: 400,
  color: "var(--color-muted)",
});

const Notice = styled("p")({
  margin: 0,
  fontSize: "var(--text-sm)",
  color: "var(--color-ink-2)",
});

/** The path in the address bar, read once on load. */
const readInitialPath = () => {
  if (typeof window === "undefined") return { sans: [] as string[] };
  const raw = new URLSearchParams(window.location.search).get("moves");
  const replay = replayPath(parseMovesParam(raw ?? undefined));
  return { sans: replay.sans, rejectedAt: replay.rejectedAt };
};

/** Keeps the address in step with the path without adding history entries. */
const writeUrl = (sans: string[]) => {
  const href = explorerHref(sans);
  const current = window.location.pathname + window.location.search;
  // Keep the sub-path the app is served from: replace only the query.
  const next = sans.length
    ? `${window.location.pathname}?${href.split("?")[1]}`
    : window.location.pathname;
  if (next !== current)
    window.history.replaceState(window.history.state, "", next);
};

type LastKnown = { key: string; back: number | null } | undefined;

/** How many moves back the last position in the master database was. */
const useLastKnown = (fens: string[], enabled: boolean) => {
  const [value, setValue] = useState<LastKnown>();
  const key = fens.join("|");
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    movesBackToKnown(fens.length - 1, async (i) =>
      Boolean(await explorer.lookup(fens[i]).catch(() => undefined))
    ).then((back) => {
      if (active) setValue({ key, back: back ?? null });
    });
    return () => {
      active = false;
    };
    // `key` stands for `fens`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);
  return value?.key === key ? value.back : undefined;
};

export default function ExplorerPage() {
  const router = useRouter();
  const wide = useMediaQuery(WIDE_QUERY, { noSsr: true });
  const [initial] = useState(readInitialPath);
  const [path, setPath] = useState<string[]>(initial.sans);
  const [rejected, setRejected] = useState(initial.rejectedAt);
  const [source, setSource] = useState<Source>("masters");
  const [flipped, setFlipped] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [hover, setHover] = useState<{ fen: string; uci: string }>();
  const [topMove, setTopMove] = useState<string>();
  const setGame = useSetAtom(explorerGameAtom);
  const setAnalysisGame = useSetAtom(analysisGameAtom);
  const setAnalysisBoard = useSetAtom(boardAtom);
  const setAnalysisEval = useSetAtom(gameEvalAtom);

  const replay = useMemo(() => replayPath(path), [path]);
  const fen = replay.fens[replay.fens.length - 1];
  const ply = plyOfFen(fen);
  const atStart = path.length === 0;

  // The board follows the path; the path follows the address bar.
  useEffect(() => {
    const chess = new Chess();
    for (const san of path) chess.move(san);
    setGame(chess);
    writeUrl(path);
  }, [path, setGame]);

  const opening = useMemo(
    () => findLastOpening(replay.fens.slice(1))?.opening,
    [replay.fens]
  );

  const play = useCallback((san: string) => {
    setSearching(false);
    setPath((current) => {
      const next = extendPath(current, san);
      if (!next) return current;
      return next;
    });
    setRejected(undefined);
  }, []);

  const playFromRow = useCallback(
    (san: string) => {
      const chess = new Chess(fen);
      playSoundFromMove(chess.move(san));
      play(san);
    },
    [fen, play]
  );

  const back = useCallback(() => {
    setPath((current) => current.slice(0, -1));
  }, []);
  const reset = useCallback(() => {
    setPath([]);
    setRejected(undefined);
  }, []);
  const goTo = useCallback((count: number) => {
    setPath((current) => current.slice(0, count));
  }, []);

  const jumpToLine = useCallback((line: OpeningLine) => {
    const next = replayPath(line.san);
    setPath(next.sans);
    setRejected(undefined);
    setSearching(false);
  }, []);

  const playTop = useCallback(() => {
    if (topMove) playFromRow(topMove);
  }, [topMove, playFromRow]);

  useKeyboardShortcut("ArrowLeft", back, !atStart);
  useKeyboardShortcut("ArrowRight", playTop, Boolean(topMove));

  const openInAnalysis = useCallback(() => {
    const full = new Chess();
    full.loadPgn(pgnFromPath(path));
    setAnalysisEval(undefined);
    setAnalysisGame(full);
    setAnalysisBoard(full);
    void router.push("/analysis");
  }, [path, router, setAnalysisBoard, setAnalysisEval, setAnalysisGame]);

  const lastKnown = useLastKnown(replay.fens, source === "masters" && !atStart);

  const arrows = useMemo(
    () =>
      hover && hover.fen === fen
        ? [
            {
              from: hover.uci.slice(0, 2) as Square,
              to: hover.uci.slice(2, 4) as Square,
              kind: "idea" as const,
            },
          ]
        : undefined,
    [hover, fen]
  );

  const outOfBook = (
    <EmptyState
      size="inline"
      align={wide ? "center" : "start"}
      visualAbove={wide}
      illustration={<Illustration name="explorer" size={wide ? 56 : 48} />}
      title="Out of the book"
      description={
        lastKnown === undefined
          ? "Checking how far back the book goes."
          : lastKnown === null || lastKnown === 0
            ? "Fewer than five master games reached this position, so the database has nothing to show. You can still study it with the engine."
            : `Fewer than five master games reached this position. The last known position was ${lastKnown} ${lastKnown === 1 ? "move" : "moves"} back.`
      }
      actions={
        <>
          {typeof lastKnown === "number" && lastKnown > 0 && (
            <Button
              variant="contained"
              onClick={() => goTo(path.length - lastKnown)}
            >
              Go back {lastKnown} {lastKnown === 1 ? "move" : "moves"}
            </Button>
          )}
          <Button variant="outlined" onClick={openInAnalysis}>
            Open in analysis
          </Button>
        </>
      }
    />
  );

  const openingTitle = opening
    ? opening.name
    : atStart
      ? "Starting position"
      : "Unnamed line";

  const search = (
    <OpeningSearch
      onPick={(line) => {
        jumpToLine(line);
        setSearchOpen(false);
      }}
      onActiveChange={setSearching}
      showPicks={atStart}
      autoFocus={!wide}
    />
  );

  const wrapLine = (children: ReactNode) =>
    wide ? (
      <Section
        title={openingTitle}
        note={opening ? <Eco>{opening.eco}</Eco> : undefined}
        titleAs="h2"
      >
        {children}
      </Section>
    ) : (
      <section aria-label="Line">
        <PhoneTitle>
          <h2>{openingTitle}</h2>
          {opening && <Eco>{opening.eco}</Eco>}
          <IconButton
            aria-label="Find an opening"
            aria-pressed={searchOpen}
            onClick={() => {
              setSearchOpen((open) => !open);
              setSearching(false);
            }}
            sx={{
              flex: "none",
              width: 44,
              height: 44,
              marginRight: "-10px",
            }}
          >
            <UiIcon name="search" size={22} />
          </IconButton>
        </PhoneTitle>
        {children}
      </section>
    );

  const lineHeader = wrapLine(
    <>
      {atStart ? (
        <Line style={wide ? undefined : { display: "none" }}>
          <Hint style={{ margin: 0 }}>
            {wide
              ? "Play a move on the board, or pick one below."
              : "Tap a move, or play one on the board."}
          </Hint>
        </Line>
      ) : (
        <Trail moves={replay.sans} onGoTo={goTo} />
      )}
      {rejected !== undefined && (
        <Notice role="status">
          A move in the link was not legal, so the line stops before it.
        </Notice>
      )}
      {wide && (
        <Toolbar>
          <Button
            variant="outlined"
            disabled={atStart}
            onClick={back}
            startIcon={<UiIcon name="undo" size={18} />}
          >
            Back
          </Button>
          <Button
            variant="outlined"
            disabled={atStart}
            onClick={reset}
            startIcon={<UiIcon name="first" size={18} />}
          >
            Start over
          </Button>
          <Tooltip title="Flip board">
            <Button
              variant="outlined"
              aria-label="Flip board"
              onClick={() => setFlipped((f) => !f)}
              sx={{ minWidth: 44, paddingInline: 0 }}
            >
              <UiIcon name="flip" size={20} />
            </Button>
          </Tooltip>
          <Button
            variant="outlined"
            onClick={openInAnalysis}
            startIcon={<UiIcon name="analysis" size={18} />}
          >
            Open in analysis
          </Button>
        </Toolbar>
      )}
    </>
  );

  const aside = (
    <Aside aria-label="Explorer">
      {wide ? (
        <PageHeader compact title="Explorer" />
      ) : (
        <VisuallyHidden as="h1">Explorer</VisuallyHidden>
      )}

      {wide && search}

      {!wide && searchOpen && search}

      {!searching && (
        <>
          {lineHeader}

          <section aria-label="Moves from this position">
            <Box sx={{ marginBottom: "var(--space-sm)" }}>
              <SourceToggle value={source} onChange={setSource} />
            </Box>
            <PositionMoves
              source={source}
              fen={fen}
              ply={ply}
              variant="page"
              onPlay={(san) => playFromRow(san)}
              onHover={(uci) => setHover(uci ? { fen, uci } : undefined)}
              onTopMove={setTopMove}
              outOfBook={outOfBook}
            />
            {topMove && (
              <KeysHint>
                Press <KeyHint keys={["→"]} tone="subtle" standalone /> to play
                the most common move
                {!atStart && (
                  <>
                    , <KeyHint keys={["←"]} tone="subtle" standalone /> to go
                    back
                  </>
                )}
                .
              </KeysHint>
            )}
          </section>
        </>
      )}
    </Aside>
  );

  const board = (
    <Board
      id="explorer"
      canPlay
      gameAtom={explorerGameAtom}
      boardOrientation={flipped ? Color.Black : Color.White}
      hidePlayers
      compact
      fit={wide ? "contain" : "width"}
      arrows={arrows}
      onMove={(move) => play(move.san)}
      ariaLabel="Explorer board"
    />
  );

  if (!wide) {
    // The board stays in view while the list scrolls under it.
    return (
      <Box>
        <Box
          sx={{
            width: "100%",
            maxWidth: "max(240px, min(100%, 28dvh))",
            marginX: "auto",
            paddingBlock: "var(--space-xs)",
          }}
        >
          {board}
        </Box>
        <Box
          sx={{ paddingX: "var(--space-xs)", paddingTop: "var(--space-xs)" }}
        >
          {aside}
        </Box>
        {/* Keeps the last row clear of the docked bar. */}
        <Box aria-hidden sx={{ height: 64 }} />
        <Box
          role="toolbar"
          aria-label="Explorer navigation"
          sx={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: `calc(${shell.mobileBarHeight}px + env(safe-area-inset-bottom))`,
            zIndex: "var(--z-sticky)",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            padding:
              "4px max(var(--space-md), env(safe-area-inset-right)) 0 max(var(--space-md), env(safe-area-inset-left))",
            background: "var(--color-paper)",
            boxShadow: "0 -1px 0 0 var(--color-rule-2)",
          }}
        >
          <NavButton
            label="Start over"
            icon="first"
            onClick={reset}
            disabled={atStart}
            fill
          />
          <NavButton
            label="Back one move"
            icon="chevronLeft"
            onClick={back}
            disabled={atStart}
            shortcut="ArrowLeft"
            fill
          />
          <NavButton
            label="Play the most common move"
            icon="chevronRight"
            onClick={playTop}
            disabled={!topMove}
            shortcut="ArrowRight"
            fill
          />
          <NavButton
            label="Flip board"
            icon="flip"
            onClick={() => setFlipped((f) => !f)}
            fill
          />
          <NavButton
            label="Analyse"
            icon="analysis"
            onClick={openInAnalysis}
            disabled={atStart}
            fill
          />
        </Box>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) clamp(440px, 42%, 620px)",
        columnGap: { md: "var(--space-lg)", lg: "var(--space-xl)" },
        ...stageHeight,
        minHeight: 520,
      }}
    >
      <Box sx={{ minWidth: 0, minHeight: 0 }}>{board}</Box>
      <Box
        sx={{
          minWidth: 0,
          minHeight: 0,
          overflowY: "auto",
          scrollbarWidth: "thin",
          paddingRight: "var(--space-xs)",
        }}
      >
        {aside}
      </Box>
    </Box>
  );
}

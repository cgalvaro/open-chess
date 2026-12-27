import { Box, useMediaQuery } from "@mui/material";
import type { Chess, Move } from "chess.js";
import { atom, useAtomValue, useStore, type PrimitiveAtom } from "jotai";
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { Chessboard } from "react-chessboard";
import type { CustomPieces } from "react-chessboard/dist/chessboard/types";
import { VisuallyHidden, qualityFromClassification } from "@/components/ui";
import { useChessActions } from "@/hooks/useChessActions";
import { assetPath } from "@/lib/assetPath";
import { playIllegalMoveSound } from "@/lib/sounds";
import { MoveClassification, Color } from "@/types/enums";
import { motion, type MoveQuality } from "@/theme/tokens";
import type { CurrentPosition } from "@/types/eval";
import type { Player } from "@/types/game";
import EvaluationBar from "./evaluationBar";
import { fitBoardSize, parseUciMove, type Orientation } from "./geometry";
import BoardOverlay from "./overlay";
import PlayerHeader, {
  PLAYERS_ROW_HEIGHT,
  PlayerTag,
  STRIP_HEIGHT,
} from "./playerHeader";
import PromotionPicker, { type PromotionPiece } from "./promotionPicker";
import {
  isPlayablePiece,
  isPromotionMove,
  sanToParams,
  legalMovesFrom,
  liveStatus,
  checkedKingSquare,
  premoveGame,
  validateMove,
  type MoveParams,
} from "./rules";
import {
  BoardSquare,
  SquareContext,
  type SquareContextValue,
  type SquareVisual,
} from "./squareRenderer";
import { pieceSetAtom } from "./states";
import type {
  BoardArrow,
  BoardHandle,
  MoveInput,
  Piece,
  PlayerStripExtras,
  Square,
  SquareMark,
} from "./types";
import { useAvailableSize } from "./useAvailableSize";

export type {
  BoardArrow,
  BoardArrowKind,
  BoardHandle,
  MoveInput,
  PlayerStripExtras,
  SquareMark,
  SquareHighlightKind,
  SquareRingKind,
} from "./types";

export interface Props {
  /** Board identifier; two boards on a page need different ones. */
  id: string;
  /** `true`: both sides may move, a colour: that side only, absent: nobody. */
  canPlay?: Color | boolean;
  gameAtom: PrimitiveAtom<Chess>;
  /** Total width in px, evaluation bar included. Default: fit the container. */
  boardSize?: number;
  whitePlayer?: Player;
  blackPlayer?: Player;
  /** The side at the bottom. Default White. */
  boardOrientation?: Color;
  currentPositionAtom?: PrimitiveAtom<CurrentPosition>;
  showBestMoveArrow?: boolean;
  showPlayerMoveIconAtom?: PrimitiveAtom<boolean>;
  showEvaluationBar?: boolean;
  /** "contain" needs a container with a definite height. Default "width". */
  fit?: "width" | "contain";
  /** False freezes the board: no drag, selection or click moves. */
  interactive?: boolean;
  /** Called with a legal move before it is played; `false` rejects it. */
  onMoveAttempt?: (move: Move) => boolean | void;
  /** Called with the move after it was written to the game. */
  onMove?: (move: Move) => void;
  arrows?: BoardArrow[];
  squareMarks?: SquareMark[];
  hidePlayers?: boolean;
  /**
   * Phones: one slim row above the board instead of the two player strips,
   * the top side's name on the left, the bottom side's on the right and the
   * evaluation bar (when shown) laid horizontally between them, so the
   * board can take the full width.
   */
  playersRow?: boolean;
  compact?: boolean;
  /** Rank and file labels inside the squares. Default true. */
  coordinates?: boolean;
  playerExtras?: { white?: PlayerStripExtras; black?: PlayerStripExtras };
  ref?: Ref<BoardHandle>;
  ariaLabel?: string;
  /** Content under the board, as wide as the board. */
  below?: ReactNode;
  /** Height reserved for `below`, in px (auto when 0). */
  belowHeight?: number;
  justify?: "center" | "start" | "end";
  /**
   * Lets the `canPlay` side queue one premove while it is the opponent's
   * turn (`interactive` false). It runs as soon as it is legal and is
   * dropped silently if it is not.
   */
  premove?: boolean;
  /** Drawn over the board frame, e.g. the end-of-game card. */
  frameOverlay?: ReactNode;
}

/** Pieces are drawn at this share of the square, so the board has air. */
export const PIECE_SCALE = 0.9;

const tuple = <T extends Piece[]>(...items: T): T => items;
export const PIECE_CODES = tuple(
  "wP",
  "wB",
  "wN",
  "wR",
  "wQ",
  "wK",
  "bP",
  "bB",
  "bN",
  "bR",
  "bQ",
  "bK"
);

/**
 * Piece renderers per piece set. They must keep their identity between
 * renders: a new component type makes react-chessboard unmount and remount
 * every piece, which shows as a flash while dragging and after each move.
 */
const pieceRenderers = new Map<string, CustomPieces>();
const piecesOf = (pieceSet: string): CustomPieces => {
  const cached = pieceRenderers.get(pieceSet);
  if (cached) return cached;
  const made: CustomPieces = {};
  for (const code of PIECE_CODES) {
    made[code] = ({ squareWidth }) => (
      <div
        style={{
          width: squareWidth,
          height: squareWidth,
          backgroundImage: `url(${assetPath(`/piece/${pieceSet}/${code}.svg`)})`,
          backgroundSize: `${PIECE_SCALE * 100}%`,
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center",
        }}
      />
    );
  }
  pieceRenderers.set(pieceSet, made);
  return made;
};

const LIGHT_SQUARE = { backgroundColor: "var(--sq-light)" };
const DARK_SQUARE = { backgroundColor: "var(--sq-dark)" };
const DROP_SQUARE = { boxShadow: "var(--sq-key-ring)" };
const NO_STYLE = {};

const emptyPositionAtom = atom<CurrentPosition>({});
const neverAtom = atom(false);
const NO_ARROW: MoveClassification[] = [
  MoveClassification.Best,
  MoveClassification.Opening,
  MoveClassification.Forced,
  MoveClassification.Perfect,
];

/** What the user is doing on the board; it belongs to one position. */
interface Ui {
  fen: string;
  selected: Square | null;
  marks: Square[];
  promotion: { from: Square; to: Square } | null;
}

export default function Board({
  id: boardId,
  canPlay,
  gameAtom,
  boardSize,
  whitePlayer = { name: "White" },
  blackPlayer = { name: "Black" },
  boardOrientation = Color.White,
  currentPositionAtom = emptyPositionAtom,
  showBestMoveArrow = false,
  showPlayerMoveIconAtom = neverAtom,
  showEvaluationBar = false,
  fit = "width",
  interactive = true,
  onMoveAttempt,
  onMove,
  arrows = [],
  squareMarks = [],
  hidePlayers = false,
  playersRow = false,
  compact = false,
  coordinates = true,
  playerExtras,
  ref,
  ariaLabel,
  below,
  belowHeight = 0,
  justify = "center",
  premove: premoveAllowed = false,
  frameOverlay,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const game = useAtomValue(gameAtom);
  const { playMove } = useChessActions(gameAtom);
  const store = useStore();
  const position = useAtomValue(currentPositionAtom);
  const showPlayerMoveIcon = useAtomValue(showPlayerMoveIconAtom);
  const pieceSet = useAtomValue(pieceSetAtom);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const avail = useAvailableSize(rootRef);

  const fen = game.fen();
  const orientation: Orientation =
    boardOrientation === Color.White ? "white" : "black";

  // Selection, right-click marks and the promotion picker belong to one
  // position: a new position starts them empty.
  const [stored, setStored] = useState<Ui>({
    fen,
    selected: null,
    marks: [],
    promotion: null,
  });
  const ui: Ui =
    stored.fen === fen
      ? stored
      : { fen, selected: null, marks: [], promotion: null };
  const update = (patch: Partial<Omit<Ui, "fen">>) =>
    setStored((prev) => ({
      ...(prev.fen === fen
        ? prev
        : { fen, selected: null, marks: [], promotion: null }),
      ...patch,
    }));

  // Sizes.
  const narrow = compact || (avail.width > 0 && avail.width < 520);
  const gap = narrow ? 6 : 10;
  const sideBar = showEvaluationBar && !playersRow;
  const barWidth = sideBar ? (narrow ? 10 : 22) : 0;
  const barGap = sideBar ? gap : 0;
  const stripHeight =
    hidePlayers || playersRow
      ? 0
      : narrow
        ? STRIP_HEIGHT.compact
        : STRIP_HEIGHT.regular;
  const stripGap = hidePlayers || playersRow ? 0 : gap;
  const rowHeight = playersRow ? PLAYERS_ROW_HEIGHT + gap : 0;
  const indent = barWidth + barGap;
  const reserved = below ? belowHeight + gap : 0;
  const edge = boardSize
    ? Math.max(160, boardSize - indent)
    : fitBoardSize(
        avail.width - indent,
        fit === "contain"
          ? avail.height - 2 * (stripHeight + stripGap) - rowHeight - reserved
          : undefined
      );
  const measured = avail.width > 0 && (fit !== "contain" || avail.height > 0);

  // Rules.
  const gameOver = game.isGameOver();
  const side = typeof canPlay === "string" ? canPlay : undefined;
  // Premoves: the side waits for its turn on a board that is not live.
  const premoving =
    premoveAllowed &&
    !interactive &&
    !!side &&
    !gameOver &&
    game.turn() !== side;
  const playable = (piece: string) =>
    isPlayablePiece(piece, { interactive, canPlay, gameOver }) ||
    (premoving && piece[0] === side);
  const movesGame = premoving && side ? premoveGame(game, side) : null;
  const [premove, setPremove] = useState<MoveParams | null>(null);

  /** The one move rule: validate, ask the caller, write, report. */
  const attempt = (params: MoveParams): Move | null => {
    const legal = validateMove(game, params);
    if (!legal) {
      void playIllegalMoveSound();
      return null;
    }
    if (onMoveAttempt?.(legal) === false) return null;
    const played = playMove(params);
    if (!played) return null;
    onMove?.(played);
    return played;
  };

  const selectedMoves = ui.selected
    ? legalMovesFrom(premoving ? (movesGame ?? game) : game, ui.selected)
    : [];

  /** Queues a premove (a promotion becomes a queen). */
  const queuePremove = (from: Square, to: Square) => {
    const m = (movesGame ? legalMovesFrom(movesGame, from) : []).find(
      (x) => x.to === to
    );
    if (!m) return false;
    setPremove({ from, to, promotion: m.promotion ? "q" : undefined });
    return true;
  };

  // It is our turn: play the queued premove if legal, else drop it.
  const runPremove = useRef<() => void>(() => {});
  useEffect(() => {
    runPremove.current = () => {
      if (!premove) return;
      setPremove(null);
      if (interactive && validateMove(game, premove)) attempt(premove);
    };
  });
  useEffect(() => {
    if (interactive && premove) runPremove.current();
  }, [interactive, premove]);

  const handleDrop = (from: Square, to: Square, piece: Piece): boolean => {
    if (!playable(piece)) return false;
    if (from === to) return false;
    if (premoving) {
      queuePremove(from, to);
      return false;
    }
    if (isPromotionMove(game, from, to)) {
      update({ promotion: { from, to } });
      return false;
    }
    return attempt({ from, to }) !== null;
  };

  const handleSquareClick = (square: Square, piece: Piece | undefined) => {
    const hadMarks = ui.marks.length > 0;
    if (premoving) {
      const target = ui.selected
        ? selectedMoves.find((m) => m.to === square)
        : undefined;
      if (ui.selected && target && queuePremove(ui.selected, square)) {
        update({ marks: [], selected: null });
        return;
      }
      if (piece && playable(piece) && square !== ui.selected) {
        update({ marks: [], selected: square });
        return;
      }
      setPremove(null);
      update({ marks: [], selected: null });
      return;
    }
    if (!interactive) {
      if (hadMarks) update({ marks: [] });
      return;
    }
    const target = ui.selected
      ? selectedMoves.find((m) => m.to === square)
      : undefined;
    if (ui.selected && target) {
      if (target.promotion) {
        update({ marks: [], promotion: { from: ui.selected, to: square } });
        return;
      }
      attempt({ from: ui.selected, to: square });
      update({ marks: [], selected: null });
      return;
    }
    if (piece && playable(piece) && square !== ui.selected) {
      update({ marks: [], selected: square });
      return;
    }
    update({ marks: [], selected: null });
  };

  const handleRightClick = (square: Square) => {
    if (premove) {
      setPremove(null);
      return;
    }
    update({
      marks: ui.marks.includes(square)
        ? ui.marks.filter((s) => s !== square)
        : [...ui.marks, square],
    });
  };

  const handleDragBegin = (piece: Piece, source: Square) => {
    if (playable(piece)) update({ selected: source });
  };
  const handleDragEnd = () => update({ selected: null });

  const handlePromotionChoice = (choice: PromotionPiece) => {
    const pending = ui.promotion;
    update({ selected: null, promotion: null });
    if (!pending) return;
    attempt({ from: pending.from, to: pending.to, promotion: choice });
  };
  const handlePromotionCancel = () =>
    update({ selected: null, promotion: null });

  // The imperative handle.
  useImperativeHandle(
    ref,
    (): BoardHandle => ({
      animateMove: (input: MoveInput) => {
        // The newest game, so two calls in a row both see the first move.
        const current = store.get(gameAtom);
        let params: MoveParams | undefined;
        if (typeof input === "string") {
          params =
            parseUciMove(input) ?? sanToParams(current, input) ?? undefined;
          if (!params) return null;
        } else {
          params = input;
        }
        if (!validateMove(current, params)) return null;
        return playMove(params);
      },
      clearSelection: () => update({ selected: null, promotion: null }),
      getElement: () => frameRef.current,
    })
  );

  // What each square draws.
  const visuals: Record<string, SquareVisual> = {};
  const at = (square: string): SquareVisual => (visuals[square] ??= {});
  const history = game.history({ verbose: true });
  const lastMove = position.lastMove ?? history[history.length - 1];
  if (lastMove) {
    at(lastMove.from).lastMove = true;
    at(lastMove.to).lastMove = true;
    if (lastMove.captured) at(lastMove.to).taken = true;
  }
  for (const mark of squareMarks) {
    const v = at(mark.square);
    if (mark.highlight) v.highlight = mark.highlight;
    if (mark.ring) v.ring = mark.ring === true ? "key" : mark.ring;
    if (mark.ghost) v.ghost = mark.ghost;
  }
  if (ui.selected && (interactive || premoving)) {
    at(ui.selected).selected = true;
    for (const m of selectedMoves) {
      const v = at(m.to);
      v.dot = true;
      if (m.isCapture()) v.capture = true;
    }
  }
  for (const square of ui.marks) at(square).marked = true;
  const kingInCheck = checkedKingSquare(game);
  if (kingInCheck) {
    at(kingInCheck).check = true;
    if (game.isCheckmate()) at(kingInCheck).mate = true;
  }
  if (premove && premoving) {
    at(premove.from).premove = true;
    at(premove.to).premove = true;
    const moving = game.get(premove.from as never);
    if (moving) {
      at(premove.to).ghost =
        `${moving.color}${(premove.promotion ?? moving.type).toUpperCase()}` as Piece;
    }
  }

  // Arrows and badges above the pieces.
  const bestMove = position.lastEval?.bestMove;
  const classification = position.eval?.moveClassification;
  const overlayArrows: BoardArrow[] = [];
  if (
    showBestMoveArrow &&
    bestMove &&
    !(classification && NO_ARROW.includes(classification))
  ) {
    overlayArrows.push({
      from: bestMove.slice(0, 2) as Square,
      to: bestMove.slice(2, 4) as Square,
      kind: "best",
    });
  }
  overlayArrows.push(...arrows);
  const badges: { square: Square; quality: MoveQuality }[] = [];
  if (showPlayerMoveIcon && classification && position.lastMove) {
    badges.push({
      square: position.lastMove.to as Square,
      quality: qualityFromClassification(classification),
    });
  }
  for (const mark of squareMarks) {
    if (mark.badge) badges.push({ square: mark.square, quality: mark.badge });
  }

  const customPieces = piecesOf(pieceSet);

  const squares: SquareContextValue = {
    orientation,
    squareSize: edge / 8,
    coordinates,
    pieceSet,
    hue: 0,
    visuals,
  };

  const bottom = boardOrientation;
  const top = bottom === Color.White ? Color.Black : Color.White;
  const playerOf = (color: Color) =>
    color === Color.White ? whitePlayer : blackPlayer;
  const turnMark = (interactive && !!canPlay) || history.length > 0;

  const strip = (color: Color, edgeGap: "marginBottom" | "marginTop") =>
    hidePlayers || playersRow ? null : (
      <Box
        sx={{
          marginLeft: `${indent}px`,
          [edgeGap]: `${stripGap}px`,
          minWidth: 0,
        }}
      >
        <PlayerHeader
          player={playerOf(color)}
          color={color}
          gameAtom={gameAtom}
          extras={
            color === Color.White ? playerExtras?.white : playerExtras?.black
          }
          compact={narrow}
          showTurn={turnMark}
        />
      </Box>
    );

  const columnWidth = edge + indent;
  const alignment =
    justify === "start"
      ? "flex-start"
      : justify === "end"
        ? "flex-end"
        : "center";
  const picking = interactive ? ui.promotion : null;

  return (
    <Box
      ref={rootRef}
      sx={{
        display: "flex",
        justifyContent: alignment,
        alignItems: fit === "contain" ? "center" : "flex-start",
        width: "100%",
        height: fit === "contain" ? "100%" : undefined,
        minWidth: 0,
      }}
    >
      {measured && (
        <Box
          role="group"
          aria-label={ariaLabel ?? "Chess board"}
          sx={{ width: columnWidth, flex: "none", minWidth: 0 }}
        >
          {strip(top, "marginBottom")}
          {playersRow && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: "var(--space-sm)",
                height: PLAYERS_ROW_HEIGHT,
                marginBottom: `${gap}px`,
                minWidth: 0,
              }}
            >
              <PlayerTag
                player={playerOf(top)}
                color={top}
                gameAtom={gameAtom}
              />
              {showEvaluationBar ? (
                <EvaluationBar
                  direction="horizontal"
                  height={8}
                  boardOrientation={boardOrientation}
                  currentPositionAtom={currentPositionAtom}
                />
              ) : (
                <Box sx={{ flex: 1 }} />
              )}
              <PlayerTag
                player={playerOf(bottom)}
                color={bottom}
                align="end"
                gameAtom={gameAtom}
              />
            </Box>
          )}

          <Box sx={{ display: "flex", gap: `${barGap}px` }}>
            {sideBar && (
              <EvaluationBar
                height={edge}
                width={barWidth}
                boardOrientation={boardOrientation}
                currentPositionAtom={currentPositionAtom}
              />
            )}
            <Box
              ref={frameRef}
              data-board-frame=""
              sx={{
                position: "relative",
                flex: "none",
                width: edge,
                height: edge,
                borderRadius: "var(--board-radius)",
                boxShadow: "var(--shadow-board)",
                touchAction: interactive || premoving ? "none" : undefined,
              }}
            >
              <Box
                sx={{
                  width: edge,
                  height: edge,
                  borderRadius: "inherit",
                  overflow: "hidden",
                }}
              >
                <SquareContext.Provider value={squares}>
                  <Chessboard
                    id={`${boardId}-${String(canPlay)}`}
                    boardWidth={edge}
                    position={fen}
                    boardOrientation={orientation}
                    onPieceDrop={handleDrop}
                    onPromotionCheck={() => false}
                    isDraggablePiece={({ piece }) => playable(piece)}
                    customBoardStyle={NO_STYLE}
                    customLightSquareStyle={LIGHT_SQUARE}
                    customDarkSquareStyle={DARK_SQUARE}
                    customDropSquareStyle={DROP_SQUARE}
                    customArrowColor="var(--arrow-idea)"
                    customSquare={BoardSquare}
                    customPieces={customPieces}
                    showBoardNotation={false}
                    animationDuration={
                      reducedMotion ? 0 : motion.durations.pieceMove
                    }
                    onSquareClick={handleSquareClick}
                    onSquareRightClick={handleRightClick}
                    onPieceDragBegin={handleDragBegin}
                    onPieceDragEnd={handleDragEnd}
                  />
                </SquareContext.Provider>
              </Box>

              {!picking && (
                <BoardOverlay
                  size={edge}
                  orientation={orientation}
                  arrows={overlayArrows}
                  badges={badges}
                />
              )}
              {frameOverlay}
              {picking && (
                <PromotionPicker
                  size={edge}
                  orientation={orientation}
                  to={picking.to}
                  color={game.turn()}
                  pieceSet={pieceSet}
                  onSelect={handlePromotionChoice}
                  onCancel={handlePromotionCancel}
                />
              )}
            </Box>
          </Box>

          {strip(bottom, "marginTop")}

          {below && (
            <Box
              sx={{
                marginTop: `${gap}px`,
                marginLeft: `${indent}px`,
                width: edge,
                height: belowHeight > 0 ? belowHeight : undefined,
              }}
            >
              {below}
            </Box>
          )}

          <VisuallyHidden aria-live="polite" role="status">
            {liveStatus(game, lastMove?.san)}
          </VisuallyHidden>
        </Box>
      )}
    </Box>
  );
}

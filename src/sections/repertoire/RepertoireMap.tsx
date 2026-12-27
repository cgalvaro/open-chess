import { Button, ToggleButton, ToggleButtonGroup } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useCallback, useMemo, useState, type KeyboardEvent } from "react";
import {
  MiniBoard,
  MoveSequence,
  MoveText,
  UiIcon,
  sideOfPly,
} from "@/components/ui";
import {
  fenOfKey,
  findNode,
  layoutMap,
  playOnKey,
  START_KEY,
  type MapCell,
  type MapNode,
  type MapState,
  type Side,
} from "@/lib/repertoire";
import { chance, describeNodes, plural, STATE_ICON, STATE_WORD } from "./words";
import { Text } from "./ui";

/*
 * The signature picture: one row per move, one cell per "their reply, your
 * answer", as wide as it is likely. The covered part sits on the left of each
 * branch and the gaps on the right, so the solid mass narrows exactly as the
 * preparation runs out. Each state has its own fill, edge and glyph, so the
 * picture reads without colour too.
 */

const ROW_H = 52;
const CELL_H = 48;
/** Under this width the map scrolls sideways instead of shrinking. */
const MIN_WIDTH = 860;
/** Room for the glyph beside the text. */
const GLYPH_ROOM = 26;
const GUTTER = 30;

const Scroller = styled("div")({
  overflowX: "auto",
  overscrollBehaviorX: "contain",
  scrollbarWidth: "thin",
  // Room for the focus ring.
  padding: 4,
  margin: "0 -4px",
});

const Stage = styled("div")({ position: "relative" });

const RowLabel = styled("span")({
  position: "sticky",
  left: 0,
  display: "inline-grid",
  placeItems: "center",
  width: GUTTER - 8,
  height: CELL_H,
  fontSize: "var(--text-xs)",
  fontWeight: 600,
  color: "var(--color-muted)",
  fontVariantNumeric: "tabular-nums",
});

const Cell = styled("button")({
  position: "absolute",
  height: CELL_H,
  display: "flex",
  alignItems: "center",
  gap: 6,
  minWidth: 0,
  padding: "0 8px",
  border: "none",
  borderRadius: "var(--radius-sm)",
  font: "inherit",
  fontSize: "var(--text-xs)",
  lineHeight: 1.3,
  textAlign: "left",
  cursor: "pointer",
  overflow: "hidden",
  color: "var(--color-ink)",
  background: "var(--color-surface)",
  "& .words": { flex: 1, minWidth: 0, display: "grid" },
  "& .words > span": { overflow: "hidden", whiteSpace: "nowrap" },
  "& .answer": { fontWeight: 700, fontSize: "var(--text-sm)" },
  "&[data-narrow='true']": { justifyContent: "center", padding: 0 },
  "&[data-state='learned']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
  },
  "&[data-state='due']": {
    background: "var(--color-warning)",
    color: "var(--color-on-solid)",
  },
  "&[data-state='new']": {
    boxShadow: "inset 0 0 0 1px var(--color-rule)",
  },
  // Nothing stands here: an empty, dashed place.
  "&[data-state='gap']": {
    background: "transparent",
    color: "var(--color-ink-2)",
    border: "2px dashed var(--color-muted)",
  },
  "&[data-state='beyond']": {
    background: "var(--color-inset)",
    color: "var(--color-muted)",
  },
  "&:hover, &:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: 1,
    zIndex: 1,
  },
});

const Bar = styled("div")({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--space-xs) var(--space-md)",
  marginBottom: "var(--space-sm)",
});

const LegendList = styled("ul")({
  listStyle: "none",
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--space-2xs) var(--space-md)",
  margin: 0,
  padding: 0,
  fontSize: "var(--text-sm)",
  color: "var(--color-ink-2)",
  "& li": { display: "flex", alignItems: "center", gap: 6 },
});

const Swatch = styled(Cell)({
  position: "static",
  width: 24,
  height: 20,
  padding: 0,
  cursor: "default",
  justifyContent: "center",
});

const Readout = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-md)",
  marginTop: "var(--space-sm)",
  minHeight: 116,
  "& .facts": { display: "grid", gap: 4, minWidth: 0 },
  "@media (hover: none), (max-width: 959px)": { minHeight: 0 },
});

const LEGEND: MapState[] = ["learned", "due", "new", "gap"];

export const MapLegend = () => (
  <LegendList aria-label="What the cells mean">
    {LEGEND.map((state) => (
      <li key={state}>
        <Swatch as="span" data-state={state} aria-hidden>
          <UiIcon name={STATE_ICON[state]} size={12} strokeWidth={2.4} />
        </Swatch>
        {STATE_WORD[state]}
      </li>
    ))}
  </LegendList>
);

/** The width of an element, known before the first paint and followed after it. */
const useWidth = () => {
  const [width, setWidth] = useState(0);
  const ref = useCallback((el: HTMLDivElement | null) => {
    if (!el) return undefined;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
};

/** The line a cell stands for; several joined branches stand for their parent. */
const lineOf = (cell: MapCell) => {
  const [node] = cell.nodes;
  const drop = cell.nodes.length > 1 ? (node.answer ? 2 : 1) : 0;
  const count = node.ucis.length - drop;
  let key = START_KEY;
  for (const uci of node.ucis.slice(0, count))
    key = playOnKey(key, uci)?.toKey ?? key;
  return { sans: node.sans.slice(0, count), fen: fenOfKey(key) };
};

/** A figurine is wider than a letter. */
const sanWidth = (san: string) =>
  8.5 * san.length + (/^[KQRBN]/.test(san) ? 8 : 0);

/** The width the words of a cell need, so a move is never cut in half. */
const textWidth = ({ nodes, state }: MapCell) => {
  const [node] = nodes;
  if (nodes.length > 1 || node.lineEnds || state === "beyond") return 88;
  return (
    22 +
    Math.max(
      node.reply ? sanWidth(node.reply.san) : 0,
      node.answer ? sanWidth(node.answer.san) : 76
    )
  );
};

function CellFace({ cell }: { cell: MapCell }) {
  const [node] = cell.nodes;
  const needs = textWidth(cell);
  const roomy = cell.width >= needs;
  const glyph = (
    <UiIcon name={STATE_ICON[cell.state]} size={14} strokeWidth={2.4} />
  );
  if (!roomy) return cell.width >= 20 ? glyph : null;
  const several = cell.nodes.length > 1;
  const replyPly = node.answer ? node.sans.length - 2 : node.sans.length - 1;
  return (
    <>
      <span className="words">
        {several ? (
          <>
            <span>{plural(cell.nodes.length, "reply", "replies")}</span>
            <span className="answer">
              {cell.state === "gap" ? "No answer" : "Rarer"}
            </span>
          </>
        ) : node.state === "beyond" ? (
          <>
            <span>Past the data</span>
            <span className="answer">{plural(node.hidden ?? 0, "move")}</span>
          </>
        ) : node.lineEnds ? (
          <>
            <span>Line ends</span>
            <span className="answer">{chance(node.mass)}</span>
          </>
        ) : (
          <>
            {node.reply && (
              <span>
                <MoveText san={node.reply.san} side={sideOfPly(replyPly)} />
              </span>
            )}
            <span className="answer">
              {node.answer ? (
                <MoveText
                  san={node.answer.san}
                  side={sideOfPly(node.sans.length - 1)}
                />
              ) : (
                "No answer"
              )}
            </span>
          </>
        )}
      </span>
      {cell.width >= needs + GLYPH_ROOM && glyph}
    </>
  );
}

export interface RepertoireMapProps {
  side: Side;
  roots: MapNode[];
  /** Jump to the position of a line. */
  onOpen: (sans: string[]) => void;
}

export function RepertoireMap({ side, roots, onOpen }: RepertoireMapProps) {
  const { ref, width } = useWidth();
  const [mode, setMode] = useState<"open" | "zoom">("open");
  const [zoomId, setZoomId] = useState<string>();
  const [activeId, setActiveId] = useState<string>();
  const [shown, setShown] = useState<MapCell>();

  const zoomed = zoomId ? findNode(roots, zoomId) : undefined;
  const inner = Math.max(width - 8, MIN_WIDTH) - GUTTER;
  const cells = useMemo(
    () =>
      width > 0
        ? layoutMap(zoomed ? [zoomed] : roots, {
            width: inner,
            minCell: 28,
            minJoined: 12,
          })
        : [],
    [roots, zoomed, inner, width]
  );
  const rows = cells.reduce((n, c) => Math.max(n, c.row + 1), 0);
  const topMove = (zoomed ?? roots[0])?.move ?? 1;
  const current = cells.find((c) => c.id === activeId) ?? cells[0];
  const read =
    shown && cells.some((c) => c.id === shown.id) ? shown : undefined;

  const line = read ? lineOf(read) : undefined;

  const press = (cell: MapCell) => {
    const [node] = cell.nodes;
    const parent = cells.find((c) => c.id === cell.parentId)?.nodes[0];
    if (mode === "zoom") {
      const target = cell.nodes.length > 1 || !node.answer ? parent : node;
      if (target) setZoomId(target.id);
      return;
    }
    onOpen(cell.nodes.length > 1 ? (parent?.sans ?? []) : node.sans);
  };

  const onKeyDown = (event: KeyboardEvent, cell: MapCell) => {
    const row = cells
      .filter((c) => c.row === cell.row)
      .sort((a, b) => a.x - b.x);
    const at = row.findIndex((c) => c.id === cell.id);
    const next =
      event.key === "ArrowRight"
        ? row[at + 1]
        : event.key === "ArrowLeft"
          ? row[at - 1]
          : event.key === "ArrowUp"
            ? cells.find((c) => c.id === cell.parentId)
            : event.key === "ArrowDown"
              ? cells
                  .filter((c) => c.parentId === cell.id)
                  .sort((a, b) => a.x - b.x)[0]
              : undefined;
    if (!event.key.startsWith("Arrow")) return;
    event.preventDefault();
    if (!next) return;
    setActiveId(next.id);
    document.getElementById(`map-${next.id}`)?.focus();
  };

  return (
    <div>
      <Bar>
        <MapLegend />
        <ToggleButtonGroup
          exclusive
          size="small"
          value={mode}
          onChange={(_, value: "open" | "zoom" | null) =>
            value && setMode(value)
          }
          aria-label="What a press on the map does"
        >
          <ToggleButton value="open">Open position</ToggleButton>
          <ToggleButton value="zoom">Zoom in</ToggleButton>
        </ToggleButtonGroup>
      </Bar>
      {zoomed && (
        <Bar>
          <MoveSequence moves={zoomed.sans} startPly={0} wrap />
          <Button
            size="small"
            variant="outlined"
            onClick={() => setZoomId(undefined)}
          >
            Show all
          </Button>
        </Bar>
      )}
      <Scroller ref={ref} tabIndex={-1}>
        <Stage
          style={{ width: inner + GUTTER, height: rows * ROW_H }}
          role="group"
          aria-label="One row per move. Arrow keys move between lines."
          onMouseLeave={() => setShown(undefined)}
        >
          {Array.from({ length: rows }, (_, i) => (
            <div
              key={i}
              aria-hidden
              style={{
                position: "absolute",
                top: i * ROW_H,
                left: 0,
                right: 0,
              }}
            >
              <RowLabel>{topMove + i}</RowLabel>
            </div>
          ))}
          {cells.map((cell) => (
            <Cell
              key={cell.id}
              id={`map-${cell.id}`}
              type="button"
              data-state={cell.state}
              data-narrow={cell.width < textWidth(cell)}
              tabIndex={cell.id === current?.id ? 0 : -1}
              aria-label={describeNodes(cell.nodes, cell.mass)}
              style={{
                left: GUTTER + cell.x,
                top: cell.row * ROW_H,
                width: Math.max(4, cell.width - 4),
              }}
              onClick={() => press(cell)}
              onKeyDown={(e) => onKeyDown(e, cell)}
              onMouseEnter={() => setShown(cell)}
              onFocus={() => {
                setActiveId(cell.id);
                setShown(cell);
              }}
            >
              <CellFace cell={cell} />
            </Cell>
          ))}
        </Stage>
      </Scroller>
      <Readout>
        {read && line ? (
          <>
            <MiniBoard
              fen={line.fen}
              size={116}
              orientation={side === "w" ? "white" : "black"}
            />
            <div className="facts">
              <MoveSequence moves={line.sans} startPly={0} wrap />
              <Text>{describeNodes(read.nodes, read.mass)}</Text>
              {read.nodes[0].answer?.note && read.nodes.length === 1 && (
                <Text>{read.nodes[0].answer.note}</Text>
              )}
            </div>
          </>
        ) : (
          <Text>
            The width of a cell is how often you will meet it when opponents
            choose as masters do: their reply on top, your answer below.
          </Text>
        )}
      </Readout>
    </div>
  );
}

import { Box } from "@mui/material";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  Fragment,
  MouseEvent,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { buildMoveList, MoveRow, MoveToken, NodeId } from "@/lib/tree";
import { MoveClassification } from "@/types/enums";
import {
  commentEditorAtom,
  cursorAtom,
  gameEvalAtom,
  treeAtom,
} from "../states";
import CommentEditor from "./commentEditor";
import MoveActionsMenu from "./moveActionsMenu";
import MoveButton from "./moveButton";
import { displayComment } from "./comments";

/** Classifications the list marks: brilliant moves and errors. */
const SHOWN: MoveClassification[] = [
  MoveClassification.Splendid,
  MoveClassification.Inaccuracy,
  MoveClassification.Mistake,
  MoveClassification.Blunder,
];

/** Width of the move number column; variations indent by it. */
const NUMBER_COL = "2.25rem";

interface MainLinePair {
  key: string;
  moveNumber: number;
  white?: MoveToken;
  black?: MoveToken;
  /** Comment shown under the pair (always the last move's). */
  comment?: MoveToken;
}

/**
 * Splits a main line row into full-move pairs. A comment closes the pair
 * so it can sit under its move; the black move after it opens a new pair
 * with an ellipsis in the white column.
 */
const pairsOf = (row: MoveRow): MainLinePair[] => {
  const pairs: MainLinePair[] = [];
  let current: MainLinePair | undefined;
  for (const token of row.moves) {
    if (token.isWhite || !current || current.black || current.comment) {
      current = { key: token.nodeId, moveNumber: token.moveNumber };
      pairs.push(current);
    }
    if (token.isWhite) current.white = token;
    else current.black = token;
    if (displayComment(token.comment)) current.comment = token;
  }
  return pairs;
};

interface MenuState {
  anchor: HTMLElement | { x: number; y: number };
  nodeId: NodeId;
}

/**
 * The move tree: the main line in two columns, variations indented under
 * the move they replace (nested to any depth), comments inline, the
 * current move in the green tint. Click a move to go there; right click a
 * move, or use the button beside the current one, for its actions.
 */
export default function MoveTree() {
  const tree = useAtomValue(treeAtom);
  const [cursor, setCursor] = useAtom(cursorAtom);
  const gameEval = useAtomValue(gameEvalAtom);
  const editing = useAtomValue(commentEditorAtom);
  const setEditing = useSetAtom(commentEditorAtom);
  const [menu, setMenu] = useState<MenuState>();
  const listRef = useRef<HTMLDivElement>(null);

  const model = useMemo(() => buildMoveList(tree), [tree]);
  const rootPly = tree.root.ply;

  const classificationOf = useCallback(
    (token: MoveToken) => {
      if (!token.isMainLine || !gameEval) return undefined;
      const value = gameEval.positions[token.ply - rootPly]?.moveClassification;
      return value && SHOWN.includes(value) ? value : undefined;
    },
    [gameEval, rootPly]
  );

  // Keep the current move in view, scrolling the list only.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const item = list.querySelector<HTMLElement>("[aria-current='step']");
    if (!item) {
      if (cursor === "/") list.scrollTo({ top: 0 });
      return;
    }
    const listRect = list.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    if (itemRect.top < listRect.top || itemRect.bottom > listRect.bottom) {
      const centred =
        list.scrollTop +
        (itemRect.top - listRect.top) -
        listRect.height / 2 +
        itemRect.height / 2;
      // Land on a row boundary: the last row that starts at or above the
      // centred position, so no row is left half cut under the heading.
      let top = Math.max(0, centred);
      for (const row of Array.from(
        list.querySelectorAll<HTMLElement>("[role='row']")
      )) {
        const rowTop =
          list.scrollTop + row.getBoundingClientRect().top - listRect.top;
        if (rowTop > centred) break;
        top = rowTop;
      }
      list.scrollTo({ top, behavior: "smooth" });
    }
  }, [cursor, model]);

  const openMenu = useCallback(
    (nodeId: NodeId, anchor: MenuState["anchor"]) => {
      setCursor(nodeId);
      setMenu({ nodeId, anchor });
    },
    [setCursor]
  );

  const onContextMenu = useCallback(
    (nodeId: NodeId) => (event: MouseEvent) => {
      event.preventDefault();
      openMenu(nodeId, { x: event.clientX, y: event.clientY });
    },
    [openMenu]
  );

  const renderMove = (token: MoveToken, variation: boolean) => (
    <MoveButton
      key={token.nodeId}
      token={token}
      current={token.nodeId === cursor}
      variation={variation}
      classification={classificationOf(token)}
      engineGlyphs={!!gameEval && token.isMainLine}
      onSelect={() => setCursor(token.nodeId)}
      onContextMenu={onContextMenu(token.nodeId)}
      onOpenMenu={(el) => openMenu(token.nodeId, el)}
    />
  );

  // The current move's comment can be edited in place.
  const editButton = (token: MoveToken) => (
    <Box
      component="button"
      type="button"
      onClick={() => setEditing(token.nodeId)}
      aria-label={`Edit the comment on ${token.san}`}
      sx={{
        marginLeft: "0.5em",
        padding: "0 4px",
        border: "none",
        borderRadius: "var(--radius-sm)",
        background: "transparent",
        font: "inherit",
        fontWeight: 600,
        color: "var(--color-accent)",
        cursor: "pointer",
        "@media (hover: hover)": { "&:hover": { textDecoration: "underline" } },
        "&:focus-visible": {
          outline: "2px solid var(--color-focus)",
          outlineOffset: 1,
        },
      }}
    >
      Edit
    </Box>
  );

  const editorFor = (token: MoveToken | undefined): ReactNode =>
    token && editing === token.nodeId ? (
      <CommentEditor
        nodeId={token.nodeId}
        initial={token.comment}
        onDone={() => setEditing(undefined)}
      />
    ) : null;

  const renderMainRow = (row: MoveRow) =>
    pairsOf(row).map((pair) => {
      const editTarget = [pair.white, pair.black].find(
        (t) => t && t.nodeId === editing
      );
      const comment = displayComment(pair.comment?.comment);
      return (
        <Fragment key={pair.key}>
          <Box
            role="row"
            sx={{
              display: "grid",
              gridTemplateColumns: `${NUMBER_COL} minmax(0, 1fr) minmax(0, 1fr)`,
              alignItems: "center",
              columnGap: "var(--space-2xs)",
              minHeight: "var(--move-row-h, 34px)",
            }}
          >
            <Box
              role="rowheader"
              component="span"
              sx={{
                paddingRight: "var(--space-2xs)",
                textAlign: "right",
                fontVariantNumeric: "tabular-nums",
                fontSize: "var(--text-xs)",
                color: "var(--color-muted)",
              }}
            >
              {pair.moveNumber}
            </Box>
            <Box role="cell" sx={{ minWidth: 0 }}>
              {pair.white ? (
                renderMove(pair.white, false)
              ) : (
                <Box
                  component="span"
                  aria-hidden
                  sx={{
                    paddingLeft: "var(--space-sm)",
                    color: "var(--color-muted)",
                  }}
                >
                  …
                </Box>
              )}
            </Box>
            <Box role="cell" sx={{ minWidth: 0 }}>
              {pair.black && renderMove(pair.black, false)}
            </Box>
          </Box>
          {comment && !(editTarget && editTarget === pair.comment) && (
            <Box
              component="p"
              sx={{
                margin: "0 0 var(--space-2xs)",
                paddingLeft: `calc(${NUMBER_COL} + var(--space-sm))`,
                paddingRight: "var(--space-sm)",
                fontSize: "var(--text-sm)",
                lineHeight: 1.5,
                color: "var(--color-ink-2)",
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
              }}
            >
              {comment}
              {pair.comment?.nodeId === cursor && editButton(pair.comment)}
            </Box>
          )}
          {editorFor(editTarget)}
        </Fragment>
      );
    });

  const renderVariationRow = (row: MoveRow) => {
    const editTarget = row.moves.find((t) => t.nodeId === editing);
    return (
      <Fragment key={row.key}>
        <Box
          role="row"
          data-depth={row.depth}
          sx={{
            marginLeft: `calc(${NUMBER_COL} + ${row.depth - 1} * var(--space-md))`,
            paddingLeft: "var(--space-xs)",
            borderLeft: "2px solid var(--color-rule-2)",
            paddingBlock: "3px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "baseline",
            columnGap: "0.2em",
            rowGap: "2px",
            fontSize: "var(--text-sm)",
            lineHeight: 1.6,
            color: "var(--color-ink-2)",
          }}
        >
          {row.moves.map((token) => {
            const comment = displayComment(token.comment);
            return (
              <Fragment key={token.nodeId}>
                {token.startingComment && (
                  <Box
                    component="span"
                    sx={{ color: "var(--color-muted)", marginRight: "0.3em" }}
                  >
                    {token.startingComment}
                  </Box>
                )}
                {renderMove(token, true)}
                {comment && token.nodeId !== editing && (
                  <Box
                    component="span"
                    sx={{
                      color: "var(--color-muted)",
                      marginInline: "0.15em 0.35em",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {comment}
                    {token.nodeId === cursor && editButton(token)}
                  </Box>
                )}
              </Fragment>
            );
          })}
        </Box>
        {editTarget && (
          <Box
            sx={{
              marginLeft: `calc(${NUMBER_COL} + ${row.depth - 1} * var(--space-md))`,
            }}
          >
            {editorFor(editTarget)}
          </Box>
        )}
      </Fragment>
    );
  };

  const rootComment = displayComment(model.rootComment);

  return (
    <>
      <Box
        ref={listRef}
        role="table"
        aria-label="Moves and variations"
        id="moves-panel"
        sx={{
          flex: 1,
          scrollbarWidth: "thin",
          overflowY: "auto",
          minHeight: 0,
          marginX: "calc(-1 * var(--space-2xs))",
          paddingX: "var(--space-2xs)",
          paddingBottom: "var(--space-2xs)",
        }}
      >
        {rootComment && (
          <Box
            component="p"
            sx={{
              margin: "0 0 var(--space-xs)",
              paddingLeft: `calc(${NUMBER_COL} + var(--space-sm))`,
              fontSize: "var(--text-sm)",
              lineHeight: 1.5,
              color: "var(--color-ink-2)",
              whiteSpace: "pre-wrap",
            }}
          >
            {rootComment}
          </Box>
        )}
        {model.rows.map((row) =>
          row.depth === 0 ? (
            <Fragment key={row.key}>{renderMainRow(row)}</Fragment>
          ) : (
            renderVariationRow(row)
          )
        )}
      </Box>
      <MoveActionsMenu
        nodeId={menu?.nodeId}
        anchor={menu?.anchor}
        onClose={() => setMenu(undefined)}
      />
    </>
  );
}

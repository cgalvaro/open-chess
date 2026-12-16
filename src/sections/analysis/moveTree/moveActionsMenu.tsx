import { ListItemText, Menu, MenuItem } from "@mui/material";
import { useAtomValue, useSetAtom } from "jotai";
import {
  countMoves,
  cursorAfterDelete,
  deleteNode,
  getNode,
  isOnMainLine,
  linePgn,
  makeMainLine,
  NodeId,
  promoteVariation,
  requireNode,
} from "@/lib/tree";
import {
  commentEditorAtom,
  cursorAtom,
  editTreeAtom,
  treeAtom,
  treeNoticeAtom,
} from "../states";

interface Props {
  nodeId?: NodeId;
  anchor?: HTMLElement | { x: number; y: number };
  onClose: () => void;
}

/** Moves in a node's subtree, the node included. */
const subtreeSize = (tree: Parameters<typeof countMoves>[0], id: NodeId) =>
  countMoves({ ...tree, root: requireNode(tree, id) }) + 1;

/**
 * Actions on one move: comment, promote the variation, make it the main
 * line, delete from here (with undo), copy the line as PGN.
 */
export default function MoveActionsMenu({ nodeId, anchor, onClose }: Props) {
  const tree = useAtomValue(treeAtom);
  const cursor = useAtomValue(cursorAtom);
  const editTree = useSetAtom(editTreeAtom);
  const setEditing = useSetAtom(commentEditorAtom);
  const setNotice = useSetAtom(treeNoticeAtom);

  const node = nodeId ? getNode(tree, nodeId) : undefined;
  const open = !!anchor && !!node;
  const mainLine = node ? isOnMainLine(tree, node.id) : true;

  // Focus goes back to the current move after an action (the menu's own
  // focus return would fight the comment editor's autofocus).
  const refocusMove = () =>
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>("#moves-panel [aria-current='step']")
        ?.focus()
    );

  const run = (key: string, action: () => void) => () => {
    onClose();
    action();
    if (key !== "comment") refocusMove();
  };

  const items: {
    key: string;
    label: string;
    hint?: string;
    action: () => void;
    show: boolean;
  }[] = node
    ? [
        {
          key: "comment",
          label: node.comment ? "Edit comment" : "Add comment",
          hint: "C",
          show: true,
          action: () => setEditing(node.id),
        },
        {
          key: "promote",
          label: "Promote variation",
          show: !mainLine,
          action: () =>
            editTree({
              tree: promoteVariation(tree, node.id),
              message: "Variation moved up",
            }),
        },
        {
          key: "main",
          label: "Make main line",
          show: !mainLine,
          action: () =>
            editTree({
              tree: makeMainLine(tree, node.id),
              message: "Now the main line",
            }),
        },
        {
          key: "copy",
          label: "Copy line as PGN",
          show: true,
          action: () => {
            const pgn = linePgn(tree, node.id);
            navigator.clipboard
              ?.writeText?.(pgn)
              .then(() => setNotice({ message: "Line copied as PGN" }))
              .catch(() =>
                setNotice({ message: "The clipboard is not available" })
              );
          },
        },
        {
          key: "delete",
          label: "Delete from here",
          show: true,
          action: () => {
            const count = subtreeSize(tree, node.id);
            editTree({
              tree: deleteNode(tree, node.id),
              nodeId: cursorAfterDelete(cursor, node.id),
              message: `Deleted ${count} ${count === 1 ? "move" : "moves"}`,
              undoable: true,
            });
          },
        },
      ]
    : [];

  return (
    <Menu
      open={open}
      onClose={() => {
        onClose();
        refocusMove();
      }}
      disableRestoreFocus
      {...(anchor && "x" in anchor
        ? {
            anchorReference: "anchorPosition" as const,
            anchorPosition: { top: anchor.y, left: anchor.x },
          }
        : { anchorEl: anchor as HTMLElement | undefined })}
      slotProps={{ paper: { sx: { minWidth: 220 } } }}
    >
      {items
        .filter((item) => item.show)
        .map((item) => (
          <MenuItem
            key={item.key}
            onClick={run(item.key, item.action)}
            sx={
              item.key === "delete"
                ? { color: "var(--color-error)" }
                : undefined
            }
          >
            <ListItemText>{item.label}</ListItemText>
            {item.hint && (
              <span
                style={{
                  marginLeft: 16,
                  fontSize: "var(--text-xs)",
                  color: "var(--color-muted)",
                }}
              >
                {item.hint}
              </span>
            )}
          </MenuItem>
        ))}
    </Menu>
  );
}

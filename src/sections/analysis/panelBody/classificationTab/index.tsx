import { Box, Button } from "@mui/material";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";
import MoveTree from "../../moveTree";
import {
  currentPositionAtom,
  treeAtom,
  treeNoticeAtom,
  undoTreeEditAtom,
} from "../../states";
import { BlockHeader, BlockNote, BlockTitle } from "../../ui";
import { Meta, Panel } from "@/components/ui";
import { countMoves } from "@/lib/tree";

/** How long a notice stays, in ms. One with an undo stays longer. */
const NOTICE_MS = 3200;
const UNDO_MS = 8000;

/**
 * Moves block: the opening name, then the move tree (main line in two
 * columns, variations indented under the move they replace). Edits from the
 * move menu report here, with an undo when they removed something.
 */
export default function ClassificationTab() {
  const position = useAtomValue(currentPositionAtom);
  const tree = useAtomValue(treeAtom);
  const [notice, setNotice] = useAtom(treeNoticeAtom);
  const undo = useSetAtom(undoTreeEditAtom);
  const opening = position?.eval?.opening || position?.opening;
  const empty = countMoves(tree) === 0;

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(
      () => setNotice(undefined),
      notice.undo ? UNDO_MS : NOTICE_MS
    );
    return () => clearTimeout(t);
  }, [notice, setNotice]);

  return (
    <Panel
      as="section"
      padding="md"
      aria-label="Moves"
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        flex: 1,
      }}
    >
      <BlockHeader>
        <BlockTitle>Moves</BlockTitle>
      </BlockHeader>
      {opening && (
        <BlockNote
          title={opening}
          sx={{
            display: "block",
            marginBottom: "var(--space-2xs)",
            fontSize: "var(--text-sm)",
          }}
        >
          {opening}
        </BlockNote>
      )}
      <Box
        role="status"
        aria-live="polite"
        sx={{
          display: notice ? "flex" : "none",
          alignItems: "center",
          gap: "var(--space-xs)",
          minHeight: 36,
          marginBottom: "var(--space-2xs)",
          padding: "0 var(--space-2xs) 0 var(--space-sm)",
          borderRadius: "var(--radius-control)",
          background: "var(--color-paper-2)",
          fontSize: "var(--text-sm)",
          color: "var(--color-ink-2)",
        }}
      >
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
          {notice?.message}
        </Box>
        {notice?.undo && (
          <Button size="small" variant="text" onClick={() => undo()}>
            Undo
          </Button>
        )}
      </Box>
      {empty ? (
        <Meta style={{ paddingTop: "var(--space-2xs)" }}>
          No moves yet. Play one on the board or load a game. A different move
          at any point becomes a variation, so nothing is lost.
        </Meta>
      ) : (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <MoveTree />
        </Box>
      )}
    </Panel>
  );
}

import { Box, Button } from "@mui/material";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import dynamic from "next/dynamic";
import { useCallback } from "react";
import { UiIcon } from "@/components/ui";
import { playMove } from "@/lib/tree";
import { play } from "@/lib/sounds";
import { currentNodeAtom, setTreeAtom, treeAtom } from "./states";
import { BlockHeader, BlockTitle, SkeletonBar } from "./ui";

/** Loaded on first open, so the board never waits for explorer code. */
const ExplorerPanel = dynamic(
  () => import("@/sections/explorer").then((m) => m.ExplorerPanel),
  {
    ssr: false,
    loading: () => (
      <Box
        sx={{
          display: "grid",
          gap: "var(--space-xs)",
          paddingY: "var(--space-sm)",
        }}
      >
        <SkeletonBar style={{ width: "60%" }} />
        <SkeletonBar style={{ width: "80%" }} />
        <SkeletonBar style={{ width: "70%" }} />
      </Box>
    ),
  }
);

/** Whether the wide panel shows the explorer, remembered on this device. */
export const explorerOpenAtom = atomWithStorage(
  "analysis-explorer-open",
  false
);

/**
 * The opening explorer for the position on the board. Picking a move plays
 * it on the board, where it becomes a variation if the game went elsewhere.
 */
export function AnalysisExplorer() {
  const node = useAtomValue(currentNodeAtom);
  const tree = useAtomValue(treeAtom);
  const setTree = useSetAtom(setTreeAtom);

  const onPlayMove = useCallback(
    (_san: string, uci: string) => {
      try {
        const update = playMove(tree, node.id, uci);
        setTree(update);
        void play("move");
      } catch {
        // The position changed under the click: nothing to do.
      }
    },
    [tree, node.id, setTree]
  );

  return (
    <ExplorerPanel
      fen={node.fen}
      onPlayMove={onPlayMove}
      aria-label="Opening explorer for this position"
    />
  );
}

/**
 * Wide layout: a closed region under the engine with one button, mounting
 * the explorer only once the owner opens it.
 */
export default function ExplorerSection() {
  const [open, setOpen] = useAtom(explorerOpenAtom);

  return (
    <Box component="section" aria-labelledby="analysis-explorer-title">
      <BlockHeader>
        <Box id="analysis-explorer-title" sx={{ display: "contents" }}>
          <BlockTitle>Opening explorer</BlockTitle>
        </Box>
        <Button
          size="small"
          variant="text"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="analysis-explorer-body"
          endIcon={
            <Box
              component="span"
              sx={{
                display: "inline-flex",
                transition: "transform var(--dur-micro) var(--ease-out)",
                transform: open ? "rotate(180deg)" : "none",
                "@media (prefers-reduced-motion: reduce)": {
                  transition: "none",
                },
              }}
            >
              <UiIcon name="chevronDown" size={15} />
            </Box>
          }
          sx={{
            marginLeft: "auto",
            minHeight: 44,
            marginRight: "calc(-1 * var(--space-xs))",
          }}
        >
          {open ? "Hide" : "Show"}
        </Button>
      </BlockHeader>
      <Box id="analysis-explorer-body" hidden={!open}>
        {open ? <AnalysisExplorer /> : null}
      </Box>
      {!open && (
        <Box
          component="p"
          sx={{
            margin: 0,
            fontSize: "var(--text-sm)",
            color: "var(--color-muted)",
          }}
        >
          What masters and you played from this position.
        </Box>
      )}
    </Box>
  );
}

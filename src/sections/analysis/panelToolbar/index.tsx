import { Box, Button } from "@mui/material";
import { useAtomValue, useSetAtom } from "jotai";
import { useEffect, useMemo, useState } from "react";
import { KeyHint, UiIcon } from "@/components/ui";
import { shell } from "@/theme/tokens";
import { countMoves, ROOT_ID, writePgn } from "@/lib/tree";
import { commentEditorAtom, cursorAtom, treeAtom } from "../states";
import { NavButton } from "../ui";
import { useBoardKeys } from "../hooks/useBoardKeys";
import { useBoardNavigation } from "./useBoardNavigation";
import SaveButton from "./saveButton";

interface Props {
  /** Narrow layouts drop the key hints and button labels. */
  compact?: boolean;
}

/**
 * Navigation toolbar: first, previous, next, last, then flip, save to Games
 * and copy PGN (the whole tree, variations and comments included). Left and
 * right step along the line, up and down switch variations, Home and End
 * jump, F flips, C comments the current move.
 */
export default function PanelToolBar({ compact = false }: Props) {
  const tree = useAtomValue(treeAtom);
  const cursor = useAtomValue(cursorAtom);
  const setEditing = useSetAtom(commentEditorAtom);
  const nav = useBoardNavigation();
  const [copied, setCopied] = useState(false);

  const keys = useMemo(
    () => ({
      ArrowLeft: nav.prev,
      ArrowRight: nav.next,
      ArrowUp: nav.up,
      ArrowDown: nav.down,
      Home: nav.first,
      End: nav.last,
      f: nav.flip,
      c: () => {
        if (cursor !== ROOT_ID) setEditing(cursor);
      },
    }),
    [
      nav.prev,
      nav.next,
      nav.up,
      nav.down,
      nav.last,
      nav.first,
      nav.flip,
      cursor,
      setEditing,
    ]
  );
  useBoardKeys(keys);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  const hasMoves = countMoves(tree) > 0;

  const copyPgn = async () => {
    try {
      await navigator.clipboard?.writeText?.(writePgn(tree));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const docked = compact && hasMoves;
  const fill = compact;

  const toolbar = (
    <Box
      role="toolbar"
      aria-label="Move navigation"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: "var(--space-xs)",
        // On phones every key shares the width; wider, they sit in a row.
        flexWrap: compact ? "nowrap" : "wrap",
        rowGap: "var(--space-xs)",
        minWidth: 0,
        ...(compact && { gap: "6px" }),
      }}
    >
      <NavButton
        label="First position"
        icon="first"
        onClick={nav.first}
        disabled={!nav.canPrev}
        shortcut="Home"
        fill={fill}
      />
      <NavButton
        label="Previous move"
        icon="chevronLeft"
        onClick={nav.prev}
        disabled={!nav.canPrev}
        shortcut="ArrowLeft"
        fill={fill}
      />
      <NavButton
        label="Next move"
        icon="chevronRight"
        onClick={nav.next}
        disabled={!nav.canNext}
        shortcut="ArrowRight"
        fill={fill}
      />
      <NavButton
        label="Last position"
        icon="last"
        onClick={nav.last}
        disabled={!nav.canLast}
        shortcut="End"
        fill={fill}
      />
      {!compact && (
        <Box
          component="span"
          sx={{
            display: "inline-flex",
            "@container review-panel (max-width: 479px)": { display: "none" },
          }}
        >
          <KeyHint
            keys={nav.canUp || nav.canDown ? ["←", "→", "↑", "↓"] : ["←", "→"]}
            tone="subtle"
          />
        </Box>
      )}

      {compact ? (
        <Box
          aria-hidden
          sx={{
            flex: "none",
            width: "1px",
            height: 28,
            background: "var(--color-rule)",
            marginBottom: "var(--edge-button)",
          }}
        />
      ) : (
        <Box sx={{ flex: 1 }} />
      )}

      {compact ? (
        <NavButton
          label="Flip board"
          icon="flip"
          onClick={nav.flip}
          shortcut="F"
          fill
        />
      ) : (
        <Button
          variant="outlined"
          size="small"
          onClick={nav.flip}
          startIcon={<UiIcon name="flip" size={16} />}
          aria-keyshortcuts="F"
          aria-label="Flip board"
          sx={{
            minWidth: 0,
            height: 44,
            // Flat keys sit centred in their 48px slot; centre this one's face too.
            marginTop: "2px",
            marginBottom: "2px",
            "@container review-panel (max-width: 399px)": {
              minWidth: 44,
              "& .MuiButton-startIcon": { margin: 0 },
            },
          }}
        >
          <Box
            component="span"
            sx={{
              "@container review-panel (max-width: 399px)": { display: "none" },
            }}
          >
            Flip
          </Box>
          <Box
            component="span"
            sx={{
              display: "inline-flex",
              "@container review-panel (max-width: 399px)": { display: "none" },
            }}
          >
            <KeyHint keys={["F"]} tone="subtle" />
          </Box>
        </Button>
      )}
      <SaveButton fill={fill} />
      <NavButton
        label={copied ? "PGN copied" : "Copy PGN"}
        icon={copied ? "check" : "copy"}
        onClick={copyPgn}
        disabled={!hasMoves}
        fill={fill}
      />
    </Box>
  );

  // Nothing to step through yet: no bar on phones.
  if (compact && !hasMoves) return null;
  if (!docked) return toolbar;

  return (
    <>
      <Box
        sx={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: `calc(${shell.mobileBarHeight}px + env(safe-area-inset-bottom))`,
          zIndex: "var(--z-sticky)",
          padding:
            "6px max(var(--space-md), env(safe-area-inset-right)) 2px max(var(--space-md), env(safe-area-inset-left))",
          background: "var(--color-paper)",
          boxShadow: "0 -1px 0 0 var(--color-rule-2)",
        }}
      >
        {toolbar}
      </Box>
    </>
  );
}

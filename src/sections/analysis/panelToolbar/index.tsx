import { Box, Button, IconButton, Tooltip } from "@mui/material";
import { useAtomValue, useSetAtom } from "jotai";
import { useEffect, useMemo, useState } from "react";
import { KeyHint, UiIcon, VisuallyHidden } from "@/components/ui";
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

  return (
    <Box
      role="toolbar"
      aria-label="Move navigation"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: "var(--space-xs)",
        flexWrap: "wrap",
        rowGap: "var(--space-xs)",
        minWidth: 0,
      }}
    >
      <NavButton
        label="First position"
        icon="first"
        onClick={nav.first}
        disabled={!nav.canPrev}
        shortcut="Home"
      />
      <NavButton
        label="Previous move"
        icon="chevronLeft"
        onClick={nav.prev}
        disabled={!nav.canPrev}
        shortcut="ArrowLeft"
      />
      <NavButton
        label="Next move"
        icon="chevronRight"
        onClick={nav.next}
        disabled={!nav.canNext}
        shortcut="ArrowRight"
      />
      <NavButton
        label="Last position"
        icon="last"
        onClick={nav.last}
        disabled={!nav.canLast}
        shortcut="End"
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

      <Box sx={{ flex: 1 }} />

      <Button
        variant="text"
        size="small"
        onClick={nav.flip}
        startIcon={<UiIcon name="flip" size={15} />}
        aria-keyshortcuts="F"
        aria-label="Flip board"
        sx={{
          minWidth: 0,
          ...(compact && {
            minWidth: 40,
            height: 40,
            "& .MuiButton-startIcon": { margin: 0 },
          }),
          "@container review-panel (max-width: 399px)": {
            minWidth: 40,
            height: 40,
            "& .MuiButton-startIcon": { margin: 0 },
          },
        }}
      >
        {compact ? (
          <VisuallyHidden>Flip</VisuallyHidden>
        ) : (
          <Box
            component="span"
            sx={{
              "@container review-panel (max-width: 399px)": { display: "none" },
            }}
          >
            Flip
          </Box>
        )}
        {!compact && (
          <Box
            component="span"
            sx={{
              display: "inline-flex",
              "@container review-panel (max-width: 399px)": { display: "none" },
            }}
          >
            <KeyHint keys={["F"]} tone="subtle" />
          </Box>
        )}
      </Button>
      <SaveButton />

      <Tooltip title={copied ? "PGN copied" : "Copy PGN"}>
        <span style={{ display: "inline-flex" }}>
          <IconButton
            onClick={copyPgn}
            disabled={!hasMoves}
            aria-label={copied ? "PGN copied" : "Copy PGN"}
            sx={{
              width: 40,
              height: 40,
              // A 44px hit target around the 40px button.
              "&::after": { content: '""', position: "absolute", inset: -2 },
            }}
          >
            <UiIcon name={copied ? "check" : "copy"} size={18} />
          </IconButton>
        </span>
      </Tooltip>
    </Box>
  );
}

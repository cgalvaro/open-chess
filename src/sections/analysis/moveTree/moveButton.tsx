import { Box, IconButton, Tooltip } from "@mui/material";
import { MouseEvent, memo } from "react";
import {
  MoveText,
  QualityBadge,
  qualityFromClassification,
  UiIcon,
} from "@/components/ui";
import { isMoveAssessmentNag, MoveToken, nagToGlyph } from "@/lib/tree";
import { MoveClassification } from "@/types/enums";

const ERROR_TEXT: Partial<Record<MoveClassification, string>> = {
  [MoveClassification.Inaccuracy]: "var(--q-text-inaccuracy)",
  [MoveClassification.Mistake]: "var(--q-text-mistake)",
  [MoveClassification.Blunder]: "var(--q-text-blunder)",
};

interface Props {
  token: MoveToken;
  current: boolean;
  /** Variation moves flow inline with their number; main moves fill a cell. */
  variation: boolean;
  classification?: MoveClassification;
  /** A review exists for this move: its glyph is the engine's, the PGN's own !/? marks are not drawn. */
  engineGlyphs?: boolean;
  onSelect: () => void;
  onContextMenu: (event: MouseEvent) => void;
  onOpenMenu: (anchor: HTMLElement) => void;
}

/** The NAGs drawn next to a move: all of them, or without the move assessments when the engine's glyph stands in. */
const shownNags = (token: MoveToken, engineGlyphs?: boolean) =>
  engineGlyphs ? token.nags.filter((n) => !isMoveAssessmentNag(n)) : token.nags;

const moveLabel = (
  token: MoveToken,
  classification?: MoveClassification,
  engineGlyphs?: boolean
) =>
  `${token.moveNumber}${token.isWhite ? "." : "..."} ${token.san}${
    shownNags(token, engineGlyphs).length
      ? ` ${shownNags(token, engineGlyphs).map(nagToGlyph).join(" ")}`
      : ""
  }${classification ? `, ${classification}` : ""}${
    token.isMainLine ? "" : ", variation"
  }`;

/**
 * One move of the tree as a button. The current move takes the green tint
 * and shows a small button for its actions (the same menu a right click
 * opens on any move).
 */
function MoveButton({
  token,
  current,
  variation,
  classification,
  engineGlyphs,
  onSelect,
  onContextMenu,
  onOpenMenu,
}: Props) {
  const side = token.isWhite ? "w" : "b";
  const nags = shownNags(token, engineGlyphs).map(nagToGlyph).join("");

  return (
    <Box
      component="span"
      sx={{
        position: "relative",
        display: variation ? "inline-flex" : "flex",
        alignItems: "center",
        minWidth: 0,
      }}
    >
      <Box
        component="button"
        type="button"
        data-node={token.nodeId}
        onClick={current ? undefined : onSelect}
        onContextMenu={onContextMenu}
        aria-current={current ? "step" : undefined}
        aria-label={moveLabel(token, classification, engineGlyphs)}
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: variation ? "0.25em" : "var(--space-xs)",
          width: variation ? "auto" : "100%",
          height: variation ? "auto" : "calc(var(--move-row-h, 34px) - 2px)",
          minHeight: variation ? 28 : undefined,
          padding: variation ? "1px 6px" : "0 var(--space-sm)",
          paddingRight: current && !variation ? "40px" : undefined,
          margin: variation ? "0 -2px" : 0,
          border: "none",
          borderRadius: "var(--radius-sm)",
          background: current ? "var(--color-accent-soft)" : "transparent",
          color: current
            ? "var(--color-accent-soft-ink)"
            : (classification && ERROR_TEXT[classification]) ||
              (variation ? "var(--color-ink-2)" : "var(--color-ink)"),
          fontFamily: "var(--font-body)",
          fontSize: variation ? "inherit" : "var(--text-sm)",
          fontWeight: current ? 600 : variation ? 400 : 500,
          lineHeight: 1.2,
          textAlign: "left",
          cursor: current ? "default" : "pointer",
          transition: "background-color var(--dur-micro) var(--ease-out)",
          ...(!current && {
            "@media (hover: hover)": {
              "&:hover": { background: "var(--color-paper-2)" },
            },
            "&:active": { background: "var(--color-paper-3)" },
          }),
          "&:focus-visible": {
            outline: "2px solid var(--color-focus)",
            outlineOffset: 1,
          },
        }}
      >
        {variation && token.numberLabel && (
          <Box
            component="span"
            aria-hidden
            sx={{
              color: current ? "inherit" : "var(--color-muted)",
              fontVariantNumeric: "tabular-nums",
              fontWeight: 400,
            }}
          >
            {token.numberLabel}
          </Box>
        )}
        <Box component="span" sx={{ whiteSpace: "nowrap" }}>
          <MoveText san={token.san} side={side} aria-hidden />
          {nags && (
            <Box
              component="span"
              aria-hidden
              sx={{ fontWeight: 600, marginLeft: "1px" }}
            >
              {nags}
            </Box>
          )}
        </Box>
        {classification && (
          <QualityBadge
            quality={qualityFromClassification(classification)}
            size={16}
          />
        )}
      </Box>
      {current && (
        <Tooltip title="Move actions">
          <IconButton
            size="small"
            aria-label={`Actions for ${token.san}`}
            aria-haspopup="menu"
            onClick={(e) => onOpenMenu(e.currentTarget)}
            sx={{
              width: 28,
              height: 28,
              color: "var(--color-accent-soft-ink)",
              ...(variation
                ? { marginLeft: "2px" }
                : {
                    position: "absolute",
                    right: 4,
                    top: "50%",
                    marginTop: "-14px",
                  }),
              "&::after": { content: '""', position: "absolute", inset: -8 },
            }}
          >
            <UiIcon name="more" size={16} />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );
}

export default memo(MoveButton);

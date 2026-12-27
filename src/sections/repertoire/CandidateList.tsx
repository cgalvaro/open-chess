import { Button, IconButton } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useState } from "react";
import {
  MoveSequence,
  rowHover,
  rowRecipe,
  rowSeparator,
  StatusChip,
  UiIcon,
} from "@/components/ui";
import { MastersBar } from "@/sections/explorer/ResultBar";
import { formatCount, formatShare } from "@/sections/explorer/MovesList";
import { scoreOf, type Candidate } from "./candidates";
import { plural } from "./words";

const COLUMNS = "92px minmax(0, 1fr) 72px";
/** Phones: the result bar gets the room. */
const COLUMNS_NARROW = "84px minmax(0, 1fr) 46px";
const PHONE = "@media (max-width: 599px)";
const SHOWN = 8;

const Head = styled("div")({
  display: "grid",
  gridTemplateColumns: `${COLUMNS} 44px`,
  columnGap: "var(--space-sm)",
  paddingBottom: "var(--space-2xs)",
  fontSize: "var(--text-xs)",
  fontWeight: 600,
  color: "var(--color-muted)",
  [PHONE]: {
    gridTemplateColumns: `${COLUMNS_NARROW} 44px`,
    columnGap: "var(--space-xs)",
  },
  "& .end": { textAlign: "right" },
});

const List = styled("ul")({
  listStyle: "none",
  margin: "0 calc(-1 * var(--row-pad-x))",
  padding: 0,
  "& > li": {
    position: "relative",
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) 44px",
    alignItems: "center",
  },
  "& > li + li::before": rowSeparator,
});

const Move = styled("button")({
  ...rowRecipe,
  ...rowHover,
  minHeight: 60,
  display: "grid",
  gridTemplateColumns: COLUMNS,
  alignItems: "center",
  columnGap: "var(--space-sm)",
  width: "100%",
  border: "none",
  background: "transparent",
  font: "inherit",
  textAlign: "left",
  color: "var(--color-ink-2)",
  [PHONE]: {
    gridTemplateColumns: COLUMNS_NARROW,
    columnGap: "var(--space-xs)",
  },
  "&[data-status='main']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
  },
  "& .state": { display: "block", marginTop: 2 },
  "& .counts": {
    display: "flex",
    justifyContent: "space-between",
    fontSize: "var(--text-xs)",
    fontVariantNumeric: "tabular-nums",
    marginBottom: 3,
  },
  "& .own": {
    textAlign: "right",
    fontVariantNumeric: "tabular-nums",
    fontSize: "var(--text-sm)",
    lineHeight: 1.3,
  },
  "& .own b": { display: "block", color: "inherit", fontWeight: 700 },
  "& small": { fontSize: "var(--text-xs)" },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: -2,
  },
});

const San = styled(MoveSequence)({
  "&&": { fontSize: "var(--text-md)", color: "var(--color-ink)" },
});

const CHIP = {
  main: { label: "Your move", variant: "accent", icon: "check" },
  aside: { label: "Set aside", variant: "neutral", icon: null },
  covered: { label: "Covered", variant: "accent", icon: "check" },
  open: { label: "No answer", variant: "warn", icon: "target" },
} as const;

/** The moves of a position from the masters, the owner's games and the repertoire. */
export function CandidateList({
  candidates,
  ply,
  onPlay,
  onAdd,
  onRemove,
  onHover,
}: {
  candidates: Candidate[];
  ply: number;
  onPlay: (uci: string) => void;
  onAdd: (uci: string) => void;
  onRemove: (id: string) => void;
  onHover: (uci: string | undefined) => void;
}) {
  const [all, setAll] = useState(false);
  // What the owner recorded or played is never hidden behind "Show all".
  const shown = all
    ? candidates
    : candidates.filter((c, i) => i < SHOWN || c.recorded || c.mine);
  return (
    <div>
      <Head aria-hidden>
        <span>Move</span>
        <span>Masters</span>
        <span className="end">You</span>
        <span />
      </Head>
      <List aria-label="Moves from this position">
        {shown.map((c) => {
          const chip = c.status === "none" ? undefined : CHIP[c.status];
          return (
            <li key={c.uci}>
              <Move
                type="button"
                data-status={c.status}
                onClick={() => onPlay(c.uci)}
                onMouseEnter={() =>
                  window.matchMedia("(hover: hover)").matches && onHover(c.uci)
                }
                onMouseLeave={() => onHover(undefined)}
                onFocus={() => onHover(c.uci)}
                onBlur={() => onHover(undefined)}
                aria-label={[
                  `Play ${c.san}`,
                  chip?.label,
                  c.masters
                    ? `${formatCount(c.masters.games)} master games`
                    : "no master games",
                  c.mine
                    ? `${plural(c.mine.games, "game")} of yours, ${scoreOf(c.mine)} percent`
                    : undefined,
                ]
                  .filter(Boolean)
                  .join(", ")}
              >
                <span>
                  <San moves={[c.san]} startPly={ply} />
                  {chip && (
                    <span className="state">
                      <StatusChip
                        size="sm"
                        label={chip.label}
                        variant={chip.variant}
                        icon={chip.icon}
                      />
                    </span>
                  )}
                </span>
                <span>
                  {c.masters ? (
                    <>
                      <span className="counts">
                        <span>{formatShare(c.masters.sharePct)}</span>
                        <span>{formatCount(c.masters.games)}</span>
                      </span>
                      <MastersBar
                        result={c.masters.resultPct}
                        tinyNote={false}
                      />
                    </>
                  ) : (
                    <small>No master games</small>
                  )}
                </span>
                <span className="own">
                  {c.mine ? (
                    <>
                      <b>{scoreOf(c.mine)}%</b>
                      <small>{plural(c.mine.games, "game")}</small>
                    </>
                  ) : (
                    <small>None</small>
                  )}
                </span>
              </Move>
              {c.recorded ? (
                <IconButton
                  aria-label={`Remove ${c.san}`}
                  title={`Remove ${c.san}`}
                  onClick={() => onRemove(c.recorded?.id as string)}
                  sx={{ width: 44, height: 44 }}
                >
                  <UiIcon name="trash" size={20} />
                </IconButton>
              ) : (
                <IconButton
                  aria-label={`Add ${c.san} and stay here`}
                  title={`Add ${c.san} and stay here`}
                  onClick={() => onAdd(c.uci)}
                  sx={{ width: 44, height: 44 }}
                >
                  <UiIcon name="plus" size={20} />
                </IconButton>
              )}
            </li>
          );
        })}
      </List>
      {(all || shown.length < candidates.length) && (
        <Button
          variant="text"
          fullWidth
          onClick={() => setAll((v) => !v)}
          sx={{ marginBottom: "var(--space-xs)" }}
        >
          {all ? "Show fewer" : `Show all ${candidates.length} moves`}
        </Button>
      )}
    </div>
  );
}

import { InputAdornment, TextField } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useMemo, useState } from "react";
import {
  MoveSequence,
  RowItem,
  RowList,
  UiIcon,
  VisuallyHidden,
} from "@/components/ui";
import type { OpeningLine } from "@/lib/openings";
import { searchOpenings } from "@/lib/openings/search";
import { useOpeningLines } from "./hooks";

const Results = styled("div")({
  marginTop: "var(--space-xs)",
  "& .state": {
    padding: "var(--space-sm) 0",
    fontSize: "var(--text-sm)",
    color: "var(--color-ink-2)",
  },
});

const Eco = styled("span")({
  fontFamily: "var(--font-outlier)",
  fontSize: "var(--text-xs)",
  color: "var(--color-muted)",
});

const Picks = styled("div")({
  display: "flex",
  alignItems: "baseline",
  flexWrap: "wrap",
  columnGap: "var(--space-md)",
  marginTop: "var(--space-2xs)",
  fontSize: "var(--text-sm)",
  color: "var(--color-muted)",
  "& button": {
    minHeight: 44,
    padding: 0,
    border: "none",
    background: "none",
    font: "inherit",
    fontWeight: 600,
    color: "var(--color-accent)",
    cursor: "pointer",
    "@media (hover: hover)": {
      "&:hover": { textDecoration: "underline", textUnderlineOffset: 3 },
    },
    "&:active": { color: "var(--color-accent-soft-ink)" },
    "&:focus-visible": {
      outline: "2px solid var(--color-focus)",
      outlineOffset: 2,
    },
  },
});

const QUICK_PICKS = ["Italian Game", "Sicilian Defense", "Queen's Gambit"];

export interface OpeningSearchProps {
  /** Jump to the position at the end of a named line. */
  onPick: (line: OpeningLine) => void;
  /** Show the quick picks under the field (only when there is no query). */
  showPicks?: boolean;
  /** Called when the search has results or a query on screen, so the host can hide what they replace. */
  onActiveChange?: (active: boolean) => void;
  /** Focus the field when it mounts (it was opened on purpose). */
  autoFocus?: boolean;
}

/** A field that finds named openings and lines; the list loads on first use. */
export function OpeningSearch({
  onPick,
  showPicks = true,
  onActiveChange,
  autoFocus = false,
}: OpeningSearchProps) {
  const [query, setQuery] = useState("");
  const [engaged, setEngaged] = useState(false);
  const lines = useOpeningLines(engaged);
  const trimmed = query.trim();

  const matches = useMemo(
    () =>
      lines.status === "ready" && trimmed
        ? searchOpenings(lines.data, trimmed, 12)
        : [],
    [lines, trimmed]
  );

  const update = (value: string) => {
    setQuery(value);
    onActiveChange?.(value.trim().length > 0);
  };

  return (
    <div>
      <TextField
        fullWidth
        size="small"
        type="search"
        sx={{
          "& .MuiOutlinedInput-root": { minHeight: 44 },
          "& .MuiOutlinedInput-root:focus-within": {
            outline: "2px solid var(--color-focus)",
            outlineOffset: 2,
          },
          "& .MuiOutlinedInput-root:focus-within .MuiOutlinedInput-notchedOutline":
            { borderColor: "var(--color-accent)" },
        }}
        placeholder="Find an opening"
        value={query}
        onFocus={() => setEngaged(true)}
        onChange={(e) => {
          setEngaged(true);
          update(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && query) {
            e.stopPropagation();
            update("");
          }
        }}
        slotProps={{
          htmlInput: { "aria-label": "Find an opening", autoFocus },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <UiIcon name="search" size={18} />
              </InputAdornment>
            ),
          },
        }}
      />
      {!trimmed && showPicks && (
        <Picks>
          <span>Try</span>
          {QUICK_PICKS.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                setEngaged(true);
                update(name);
              }}
            >
              {name}
            </button>
          ))}
        </Picks>
      )}
      {trimmed && (
        <Results>
          {lines.status === "loading" && (
            <p className="state" role="status">
              Loading openings
            </p>
          )}
          {lines.status === "error" && (
            <p className="state" role="alert">
              The opening list could not be loaded. {lines.message}
            </p>
          )}
          {lines.status === "ready" && matches.length === 0 && (
            <p className="state" role="status">
              No opening matches &ldquo;{trimmed}&rdquo;. Try a family name such
              as Sicilian or an ECO code such as B12.
            </p>
          )}
          {matches.length > 0 && (
            <>
              <VisuallyHidden role="status">
                {matches.length} openings found
              </VisuallyHidden>
              <RowList aria-label="Openings">
                {matches.map((line) => (
                  <RowItem
                    key={`${line.eco}-${line.name}-${line.san.join(" ")}`}
                    title={line.name}
                    meta={
                      <MoveSequence
                        moves={line.san}
                        startPly={0}
                        emphasizeFirst={false}
                        maxMoves={10}
                      />
                    }
                    trailing={<Eco>{line.eco}</Eco>}
                    onClick={() => {
                      onPick(line);
                      update("");
                    }}
                    aria-label={`Open ${line.name}`}
                  />
                ))}
              </RowList>
            </>
          )}
        </Results>
      )}
    </div>
  );
}

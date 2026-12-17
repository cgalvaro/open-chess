import {
  Box,
  ListSubheader,
  MenuItem,
  Select,
  Tab,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { ReactNode } from "react";
import {
  DIFFICULTIES,
  DIFFICULTY_LABEL,
  OPENING_FAMILIES,
  OPENING_GROUP_LABEL,
  TRAINING_THEME_GROUPS,
  themeName,
  type Difficulty,
  type OpeningFamily,
  type PuzzleMode,
  type PuzzleQuery,
} from "@/lib/puzzles";
import { tabBadge } from "./queue";

const Count = styled("span")({
  marginLeft: 6,
  color: "var(--color-muted)",
  fontWeight: 500,
  fontVariantNumeric: "tabular-nums",
});

const Due = styled("span")({
  display: "inline-grid",
  placeItems: "center",
  minWidth: 20,
  height: 20,
  marginLeft: 6,
  padding: "0 6px",
  borderRadius: "var(--radius-pill)",
  background: "var(--color-accent-soft)",
  color: "var(--color-accent-soft-ink)",
  fontSize: "var(--text-xs)",
  fontWeight: 600,
  fontVariantNumeric: "tabular-nums",
});

export interface ModeTabsProps {
  mode: PuzzleMode;
  due?: number;
  mine?: number;
  onChange: (mode: PuzzleMode) => void;
}

/** Mixed, Review (with the due count) and My mistakes (with the new count). */
export function ModeTabs({ mode, due, mine, onChange }: ModeTabsProps) {
  const dueBadge = tabBadge(due, "due");
  const mineBadge = tabBadge(mine, "new");
  return (
    <Tabs
      value={mode}
      onChange={(_, v: PuzzleMode) => onChange(v)}
      aria-label="What to solve"
      variant="scrollable"
      scrollButtons={false}
    >
      <Tab value="mixed" label="New puzzles" />
      <Tab
        value="review"
        label={
          <span>
            Review
            {dueBadge && <Due aria-label={dueBadge.label}>{dueBadge.text}</Due>}
          </span>
        }
      />
      <Tab
        value="mine"
        label={
          <span>
            My mistakes
            {mineBadge && (
              <Count aria-label={mineBadge.label}>{mineBadge.text}</Count>
            )}
          </span>
        }
      />
    </Tabs>
  );
}

const Field = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-2xs)",
  minWidth: 0,
  "& > span": {
    fontSize: "var(--text-xs)",
    fontWeight: 500,
    color: "var(--color-muted)",
  },
});

const Grid = styled("div")({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
  gap: "var(--space-md)",
  alignItems: "end",
});

const groupedOpenings = (): [OpeningFamily["group"], OpeningFamily[]][] => {
  const groups = new Map<OpeningFamily["group"], OpeningFamily[]>();
  for (const f of OPENING_FAMILIES) {
    groups.set(f.group, [...(groups.get(f.group) ?? []), f]);
  }
  return [...groups.entries()];
};

const ALL = "__all";

export interface FiltersProps {
  query: PuzzleQuery;
  onChange: (next: Partial<PuzzleQuery>) => void;
  /** Theme counts from the puzzle index, to leave out empty themes. */
  themeCounts?: Map<string, number>;
}

/** Theme, opening and difficulty for new puzzles. */
export function Filters({ query, onChange, themeCounts }: FiltersProps) {
  const themeItems: ReactNode[] = [];
  for (const group of TRAINING_THEME_GROUPS) {
    const themes = group.themes.filter(
      (t) => !themeCounts || (themeCounts.get(t) ?? 0) >= 20
    );
    if (!themes.length) continue;
    themeItems.push(
      <ListSubheader key={`h-${group.id}`}>{group.label}</ListSubheader>
    );
    for (const t of themes)
      themeItems.push(
        <MenuItem key={t} value={t}>
          {themeName(t)}
        </MenuItem>
      );
  }

  const openingItems: ReactNode[] = [];
  for (const [group, families] of groupedOpenings()) {
    openingItems.push(
      <ListSubheader key={`h-${group}`}>
        {OPENING_GROUP_LABEL[group]}
      </ListSubheader>
    );
    for (const f of families)
      openingItems.push(
        <MenuItem key={f.key} value={f.key}>
          {f.name}
        </MenuItem>
      );
  }

  return (
    <Box sx={{ display: "grid", gap: "var(--space-md)" }}>
      <Grid>
        <Field>
          <span id="puzzle-theme-label">Theme</span>
          <Select
            size="small"
            value={query.theme ?? ALL}
            onChange={(e) =>
              onChange({
                theme: e.target.value === ALL ? undefined : e.target.value,
              })
            }
            labelId="puzzle-theme-label"
            MenuProps={{ slotProps: { paper: { sx: { maxHeight: 420 } } } }}
          >
            <MenuItem value={ALL}>Any theme</MenuItem>
            {themeItems}
          </Select>
        </Field>
        <Field>
          <span id="puzzle-opening-label">Opening</span>
          <Select
            size="small"
            value={query.opening ?? ALL}
            onChange={(e) =>
              onChange({
                opening: e.target.value === ALL ? undefined : e.target.value,
              })
            }
            labelId="puzzle-opening-label"
            MenuProps={{ slotProps: { paper: { sx: { maxHeight: 420 } } } }}
          >
            <MenuItem value={ALL}>Any opening</MenuItem>
            {openingItems}
          </Select>
        </Field>
      </Grid>
      <Field>
        <span id="puzzle-level-label">Difficulty</span>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={query.level}
          onChange={(_, v: Difficulty | null) => v && onChange({ level: v })}
          aria-labelledby="puzzle-level-label"
          sx={{ alignSelf: "flex-start" }}
        >
          {DIFFICULTIES.map((d) => (
            <ToggleButton
              key={d}
              value={d}
              sx={{ paddingX: "16px", minHeight: 44 }}
            >
              {DIFFICULTY_LABEL[d]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Field>
    </Box>
  );
}

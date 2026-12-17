import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Snackbar,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useMemo, useState } from "react";
import { PageTitle } from "@/components/pageTitle";
import {
  Card,
  CardTitle,
  Illustration,
  Meta,
  PageHeader,
  StickyActionBar,
  TIME_CLASS,
  UiIcon,
} from "@/components/ui";
import LoadGameButton from "@/sections/loadGame/loadGameButton";
import NewGameDialog from "@/sections/loadGame/loadGameDialog";
import { shell } from "@/theme/tokens";
import { ChipRow, MenuChip, SearchField } from "./FilterBar";
import {
  applyFilters,
  Filters,
  isFiltered,
  NO_FILTERS,
  ORIGIN_LABEL,
  GameOrigin,
  summarize,
  TIME_CLASSES,
  toListGame,
} from "./gameFacts";
import { GameList } from "./GameList";
import { Summary } from "./Summary";
import { useGameSummaries } from "./useGameSummaries";

const WIDE = `@media (min-width: ${shell.mobileMax + 1}px)`;
const PHONE = `@media (max-width: ${shell.mobileMax}px)`;

const Layout = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: "var(--space-lg)",
  alignItems: "start",
  [WIDE]: {
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 380px)",
    columnGap: "var(--space-3xl)",
    "&[data-solo='true']": { gridTemplateColumns: "minmax(0, 1fr)" },
    "& > .aside": { order: 2, position: "sticky", top: "var(--space-lg)" },
  },
  [PHONE]: { "& > .aside": { order: 0 } },
});

/* On phones the top bar already names the page: keep the heading for screen readers only. */
const PageTitleBar = styled("div")({
  [PHONE]: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
  },
});

const Stack = styled("div")({
  display: "grid",
  gap: "var(--space-sm)",
  minWidth: 0,
});

const Aside = styled("div")({
  display: "grid",
  gap: "var(--space-md)",
  minWidth: 0,
});

/* On desktop the add card leads the side column; on phones the docked bar replaces it. */
const DesktopOnly = styled("div")({ [PHONE]: { display: "none" } });
const PhoneOnly = styled("div")({ [WIDE]: { display: "none" } });

const Count = styled("div")({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  margin: 0,
  fontSize: "var(--text-sm)",
  color: "var(--color-muted)",
  fontVariantNumeric: "tabular-nums",
});

const Skeleton = styled("div")({
  display: "grid",
  gap: "var(--space-xs)",
  "& i": {
    display: "block",
    height: 76,
    borderRadius: "var(--radius-control)",
    background: "var(--color-paper-3)",
  },
  "& i:first-of-type": { height: 120 },
});

const Centered = styled("div")({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  textAlign: "center",
  gap: "var(--space-sm)",
  padding: "var(--space-lg) 0",
  "& p": { margin: 0, maxWidth: "36ch" },
  "& .art": { marginBottom: "var(--space-xs)" },
  "& .MuiButton-root": { marginTop: "var(--space-sm)" },
  [PHONE]: { "& .MuiButton-root": { width: "100%" } },
});

const ORIGINS: GameOrigin[] = ["chesscom", "lichess", "here", "pgn"];

export default function GamesPage() {
  const { summaries, games: rows, loaded, deleteGame } = useGameSummaries();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // One dialog for every add button: it must outlive the empty state.
  const [adding, setAdding] = useState(false);
  const openAdd = () => setAdding(true);

  const all = useMemo(() => {
    const byId = new Map(rows.map((g) => [g.id, g]));
    return summaries.map((s) => toListGame(s, byId.get(s.id)));
  }, [summaries, rows]);

  const visible = useMemo(() => applyFilters(all, filters), [all, filters]);
  const record = useMemo(() => summarize(all), [all]);
  const filtered = isFiltered(filters);
  // Nothing to summarise until a game has a result for the owner or a score.
  const hasStats =
    record.win + record.draw + record.loss > 0 || record.accuracyCount > 0;

  // Only the choices that exist, with how many games each holds.
  const options = useMemo(() => {
    const count = (f: (g: (typeof all)[number]) => boolean) =>
      all.filter(f).length;
    return {
      origin: ORIGINS.map((o) => ({
        value: o,
        label: ORIGIN_LABEL[o],
        count: count((g) => g.origin === o),
      })).filter((o) => o.count),
      result: (
        [
          ["win", "Won"],
          ["draw", "Drawn"],
          ["loss", "Lost"],
        ] as const
      )
        .map(([value, label]) => ({
          value,
          label,
          count: count((g) => g.outcome === value),
        }))
        .filter((o) => o.count),
      tc: TIME_CLASSES.map((t) => ({
        value: t,
        label: TIME_CLASS[t].label,
        count: count((g) => g.tc === t),
      })).filter((o) => o.count),
      review: [
        {
          value: "toReview" as const,
          label: "To review",
          count: count((g) => !g.reviewed),
        },
        {
          value: "reviewed" as const,
          label: "Reviewed",
          count: count((g) => g.reviewed),
        },
      ].filter((o) => o.count),
    };
  }, [all]);

  const set = (patch: Partial<Filters>) =>
    setFilters((f) => ({ ...f, ...patch }));

  const handleCopy = async (id: number) => {
    const game = rows.find((g) => g.id === id);
    if (!game) return;
    try {
      await navigator.clipboard.writeText(game.pgn);
      setToast("PGN copied");
    } catch {
      setToast("Could not copy. Your browser blocked clipboard access.");
    }
  };

  const confirmDelete = async () => {
    if (pendingDelete === null) return;
    await deleteGame(pendingDelete);
    setPendingDelete(null);
    setToast("Game deleted");
  };

  const pending = all.find((g) => g.id === pendingDelete);
  const empty = loaded && all.length === 0;

  return (
    <>
      <PageTitle title="Games" />
      <PageTitleBar>
        <PageHeader
          title="Games"
          compact
          actions={
            loaded && !empty ? (
              <DesktopOnly>
                <LoadGameButton
                  size="large"
                  label="Add a game"
                  onOpen={openAdd}
                />
              </DesktopOnly>
            ) : undefined
          }
        />
      </PageTitleBar>

      {empty ? (
        <Card>
          <Centered>
            <div className="art">
              <Illustration name="emptyGames" size={160} />
            </div>
            <CardTitle as="h2">No saved games yet</CardTitle>
            <Meta as="p">
              Games you import or play here stay on this device. A review finds
              the moves that decided each one.
            </Meta>
            <LoadGameButton
              size="hero"
              label="Add a game"
              fullWidth={false}
              onOpen={openAdd}
            />
            <Button
              component={NextLink}
              href="/play"
              variant="outlined"
              sx={{ minHeight: 48 }}
            >
              Or play a bot
            </Button>
          </Centered>
        </Card>
      ) : !loaded ? (
        <Skeleton aria-busy aria-label="Loading games">
          <i />
          <i />
          <i />
          <i />
        </Skeleton>
      ) : (
        <>
          <Layout data-solo={hasStats ? "false" : "true"}>
            {hasStats && (
              <Aside className="aside">
                <Summary r={record} />
              </Aside>
            )}
            <Stack>
              <SearchField
                value={filters.query}
                onChange={(query) => set({ query })}
              />
              <ChipRow>
                <MenuChip
                  label="Source"
                  value={filters.origin}
                  options={options.origin}
                  onChange={(origin) => set({ origin })}
                />
                <MenuChip
                  label="Result"
                  value={filters.result}
                  options={options.result}
                  onChange={(result) => set({ result })}
                />
                <MenuChip
                  label="Time"
                  value={filters.tc}
                  options={options.tc}
                  onChange={(tc) => set({ tc })}
                />
                <MenuChip
                  label="Reviewed"
                  value={filters.review}
                  options={options.review}
                  onChange={(review) => set({ review })}
                />
              </ChipRow>
              {filtered && (
                <Count>
                  <span role="status">
                    {visible.length} of {all.length}{" "}
                    {all.length === 1 ? "game" : "games"}
                  </span>
                  {visible.length > 0 && (
                    <Button
                      variant="text"
                      size="small"
                      onClick={() => setFilters(NO_FILTERS)}
                      sx={{ minHeight: 44 }}
                    >
                      Clear filters
                    </Button>
                  )}
                </Count>
              )}
              {visible.length ? (
                <GameList
                  games={visible}
                  onCopy={handleCopy}
                  onDelete={setPendingDelete}
                />
              ) : (
                <Card>
                  <Centered>
                    <UiIcon name="search" size={28} />
                    <CardTitle as="h2">No games match</CardTitle>
                    <Meta as="p">
                      {filters.query.trim()
                        ? `Nothing found for \u201c${filters.query.trim()}\u201d with these filters.`
                        : "No saved game fits these filters."}
                    </Meta>
                    <Button
                      variant="outlined"
                      onClick={() => setFilters(NO_FILTERS)}
                      sx={{ minHeight: 44 }}
                    >
                      Clear filters
                    </Button>
                  </Centered>
                </Card>
              )}
            </Stack>
          </Layout>
          <PhoneOnly>
            <StickyActionBar label="Add a game">
              <LoadGameButton
                size="hero"
                label="Add a game"
                fullWidth
                onOpen={openAdd}
              />
            </StickyActionBar>
          </PhoneOnly>
        </>
      )}

      <NewGameDialog open={adding} onClose={() => setAdding(false)} />

      <Dialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        aria-labelledby="delete-game-title"
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id="delete-game-title">Delete this game?</DialogTitle>
        <DialogContent>
          {pending
            ? `The game against ${pending.title} (${pending.dateLabel}) and its review will be removed from this device.`
            : "The game and its review will be removed from this device."}
        </DialogContent>
        <DialogActions>
          <Button
            variant="text"
            onClick={() => setPendingDelete(null)}
            sx={{ minHeight: 44 }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={confirmDelete}
            sx={{ minHeight: 44 }}
          >
            Delete game
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={!!toast}
        autoHideDuration={2600}
        onClose={() => setToast(null)}
        message={toast}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ bottom: { xs: 168, md: 24 } }}
      />
    </>
  );
}

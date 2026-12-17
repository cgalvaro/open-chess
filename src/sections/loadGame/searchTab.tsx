import {
  Autocomplete,
  Box,
  Button,
  IconButton,
  List,
  TextField,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { UiIcon } from "@/components/ui";
import { useDebounce } from "@/hooks/useDebounce";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { SkeletonBar } from "@/sections/analysis/ui";
import type { LoadedGame } from "@/types/game";
import { GameItem } from "./gameItem";
import { withoutRecentSearch, withRecentSearch } from "./recentNames";

export interface SearchTabProps<G extends LoadedGame> {
  /** Field label, also used as the accessible name of the field. */
  label: string;
  /** localStorage key of the stored list of names. */
  storageKey: string;
  delayMs: number;
  fetchGames: (name: string, signal?: AbortSignal) => Promise<G[]>;
  /** Called with the picked game and the orientation of the board. */
  onPick: (game: G, orientation: boolean) => void;
}

const parseNames = (stored: string | null): string[] =>
  (stored ?? "")
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean);

const sameName = (a: string | undefined, b: string | undefined) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

const MESSAGE_SX = {
  fontSize: "var(--text-sm)",
  paddingY: "var(--space-xs)",
} as const;

function LoadingRows() {
  return (
    <Box role="status" aria-label="Loading games">
      {[0, 1, 2].map((i) => (
        <Box
          key={i}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-sm)",
            minHeight: "var(--row-h)",
            paddingX: "var(--row-pad-x)",
          }}
        >
          <SkeletonBar
            style={{ width: 28, height: 28, flex: "none", borderRadius: 0 }}
          />
          <Box sx={{ flex: 1, display: "grid", gap: "var(--space-xs)" }}>
            <SkeletonBar style={{ width: "60%", height: 8 }} />
            <SkeletonBar style={{ width: "40%", height: 8 }} />
          </Box>
        </Box>
      ))}
    </Box>
  );
}

export function SearchTab<G extends LoadedGame>({
  label,
  storageKey,
  delayMs,
  fetchGames,
  onPick,
}: SearchTabProps<G>) {
  const [stored, setStored] = useLocalStorage<string>(storageKey, "");
  const names = parseNames(stored);
  const owner = names[0] ?? "";

  // null until the owner has touched the field in this mounting.
  const [typed, setTyped] = useState<string | null>(null);
  const value = typed ?? owner;
  const debounced = useDebounce(value, delayMs);
  // "Find games" searches at once instead of waiting for the pause.
  const [forced, setForced] = useState<string | null>(null);
  const searched = forced === value ? value : debounced;

  const writeNames = (next: string[]) => {
    if (stored === null) return;
    try {
      setStored(next.join(","));
    } catch {
      // Storage unavailable: nothing is remembered.
    }
  };

  const query = useQuery({
    queryKey: ["load-game", storageKey, searched],
    queryFn: ({ signal }) => fetchGames(searched, signal),
    enabled: searched !== "",
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const pick = (game: G) => {
    const searchedName = searched.toLowerCase();
    const blackIsSearched =
      !!game.black.name && game.black.name.toLowerCase() === searchedName;
    onPick(game, !blackIsSearched);
    const next = withRecentSearch(names, searched);
    if (next !== names) writeNames(next);
  };

  const forget = (name: string) => {
    const next = withoutRecentSearch(names, name);
    if (next !== names) writeNames(next);
  };

  let body: React.ReactNode = null;
  if (searched !== "") {
    if (query.isError) {
      body = (
        <Box role="alert" sx={{ ...MESSAGE_SX, color: "var(--color-error)" }}>
          No player with this name. Check the spelling.
        </Box>
      );
    } else if (query.isPending || !query.data) {
      body = <LoadingRows />;
    } else if (query.data.length === 0) {
      body = (
        <Box role="status" sx={{ ...MESSAGE_SX, color: "var(--color-ink-2)" }}>
          No recent games for this player.
        </Box>
      );
    } else {
      body = (
        <List
          aria-label="Recent games"
          disablePadding
          sx={{
            marginX: "calc(-1 * var(--row-pad-x))",
            width: "calc(100% + 2 * var(--row-pad-x))",
          }}
        >
          {query.data.map((game) => (
            <GameItem
              key={game.id}
              game={game}
              onClick={() => pick(game)}
              perspectiveUserColor={
                sameName(game.white.name, searched) ? "white" : "black"
              }
            />
          ))}
        </List>
      );
    }
  }

  return (
    <Box>
      <Autocomplete
        freeSolo
        fullWidth
        options={names}
        inputValue={value}
        onInputChange={(_event, input, reason) => {
          if (reason !== "input" && reason !== "clear") return;
          setTyped(input.trim());
        }}
        onChange={(_event, chosen) => {
          if (typeof chosen === "string") setTyped(chosen.trim());
        }}
        filterOptions={(options) => options}
        renderOption={(props, option, state) => {
          const { key, ...rest } = props as typeof props & { key: string };
          return (
            <Box
              component="li"
              key={key}
              {...rest}
              sx={{ display: "flex", justifyContent: "space-between" }}
            >
              <span>{option}</span>
              {state.index > 0 ? (
                <IconButton
                  aria-label={`Forget ${option}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    forget(option);
                  }}
                  sx={{ width: 44, height: 44, color: "var(--color-muted)" }}
                >
                  <UiIcon name="close" size={14} />
                </IconButton>
              ) : null}
            </Box>
          );
        }}
        renderInput={(params) => (
          <TextField {...params} label={label} placeholder="Username" />
        )}
      />
      <Button
        variant="contained"
        size="hero"
        fullWidth
        disabled={!value.trim()}
        onClick={() => setForced(value)}
        sx={{ marginTop: "var(--space-sm)" }}
      >
        Find games
      </Button>
      {searched !== "" ? (
        <Box sx={{ marginTop: "var(--space-sm)", minHeight: 100 }}>{body}</Box>
      ) : null}
    </Box>
  );
}

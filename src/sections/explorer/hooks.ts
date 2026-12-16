import { useEffect, useRef, useState } from "react";
import {
  explorer,
  loadUserExplorer,
  type ExplorerPosition,
  type UserExplorer,
} from "@/lib/explorer";
import { subscribeGames } from "@/lib/storage/games";
import { readKnownUsernames } from "@/sections/games/gameSummary";
import { loadOpeningLines, type OpeningLinesFile } from "@/lib/openings";

export type LoadState<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

const loading = { status: "loading" } as const;

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";

/**
 * Master statistics for a position. `data` is undefined when the position is
 * not in the database. While a new position loads the state is "loading".
 */
export const useMasterPosition = (
  fen: string,
  retry = 0
): LoadState<ExplorerPosition | undefined> => {
  const [state, setState] = useState<{
    fen: string;
    retry: number;
    value: LoadState<ExplorerPosition | undefined>;
  }>({ fen, retry, value: loading });

  useEffect(() => {
    let active = true;
    explorer
      .lookup(fen)
      .then((data) => {
        if (active) setState({ fen, retry, value: { status: "ready", data } });
      })
      .catch((error) => {
        if (active)
          setState({
            fen,
            retry,
            value: { status: "error", message: messageOf(error) },
          });
      });
    return () => {
      active = false;
    };
  }, [fen, retry]);

  return state.fen === fen && state.retry === retry ? state.value : loading;
};

/** The explorer built from the owner's saved games; rebuilt when games change. */
export const useUserExplorer = (): LoadState<UserExplorer> => {
  const [state, setState] = useState<LoadState<UserExplorer>>(loading);
  const [version, setVersion] = useState(0);

  useEffect(() => subscribeGames(() => setVersion((v) => v + 1)), []);

  useEffect(() => {
    let active = true;
    loadUserExplorer({ names: readKnownUsernames() })
      .then((data) => {
        if (active) setState({ status: "ready", data });
      })
      .catch((error) => {
        if (active) setState({ status: "error", message: messageOf(error) });
      });
    return () => {
      active = false;
    };
  }, [version]);

  return state;
};

/** Loads the named opening lines on first use (when `enabled`). */
export const useOpeningLines = (
  enabled: boolean
): LoadState<OpeningLinesFile> => {
  const [state, setState] = useState<LoadState<OpeningLinesFile>>(loading);
  const started = useRef(false);

  useEffect(() => {
    if (!enabled || started.current) return;
    started.current = true;
    loadOpeningLines()
      .then((data) => setState({ status: "ready", data }))
      .catch((error) => {
        started.current = false;
        setState({ status: "error", message: messageOf(error) });
      });
  }, [enabled]);

  return state;
};

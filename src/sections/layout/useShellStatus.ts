import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import {
  DEFAULT_ENGINE,
  ENGINE_LABELS,
  normalizeEngineName,
} from "@/constants";

export interface ShellStatus {
  online: boolean;
  /** Short label of the analysis engine, e.g. "Stockfish 18 Lite". */
  engineLabel: string;
}

const readEngineLabel = (): string => {
  try {
    const raw = window.localStorage.getItem("engine-name");
    // A stored name of a removed engine maps to the default engine.
    if (raw) return ENGINE_LABELS[normalizeEngineName(JSON.parse(raw))].small;
  } catch {
    // Unreadable value: fall back to the default engine.
  }
  return ENGINE_LABELS[DEFAULT_ENGINE].small;
};

/**
 * Connectivity and engine shown in the sidebar footer.
 * When the offline service lands (sections/appServices), expose its
 * "ready for offline" state here so the footer can say so.
 */
export const useShellStatus = (): ShellStatus => {
  const [online, setOnline] = useState(true);
  const [engineLabel, setEngineLabel] = useState(
    ENGINE_LABELS[DEFAULT_ENGINE].small
  );

  const { pathname } = useRouter();

  // Re-read after navigation: the engine can change in the analysis settings.
  useEffect(() => {
    setEngineLabel(readEngineLabel());
  }, [pathname]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    const onStorage = (e: StorageEvent) => {
      if (e.key === "engine-name") setEngineLabel(readEngineLabel());
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return { online, engineLabel };
};

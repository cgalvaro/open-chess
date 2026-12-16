import { useColorScheme } from "@mui/material/styles";
import type { StorageManager } from "@mui/system/cssVars";
import { useCallback } from "react";
import { ThemeMode } from "./tokens";

/**
 * The theme preference keeps its historical localStorage key:
 * "useDarkMode" holds a JSON boolean (true = dark, false = light) or the JSON
 * string "system" for "Match the device". No key means no choice yet: the app
 * starts in light, the default mode.
 */
export const DARK_MODE_STORAGE_KEY = "useDarkMode";

export type ThemePreference = ThemeMode | "system";

/** The mode used when nothing is stored. */
export const DEFAULT_THEME_PREFERENCE: ThemePreference = "light";

export const SYSTEM_PREFERENCE_VALUE = JSON.stringify("system");

export const readStoredMode = (raw: string | null): ThemeMode | undefined => {
  if (raw === "true") return "dark";
  if (raw === "false") return "light";
  return undefined;
};

/** The stored preference, or the default when nothing (or junk) is stored. */
export const readStoredPreference = (raw: string | null): ThemePreference =>
  raw === SYSTEM_PREFERENCE_VALUE
    ? "system"
    : (readStoredMode(raw) ?? DEFAULT_THEME_PREFERENCE);

/**
 * Lets MUI's colour scheme provider read and write the legacy "useDarkMode"
 * key instead of its own "mui-mode" key. MUI asks for the "mode" key and the
 * per-mode colour scheme keys; only the mode is persisted.
 */
export const darkModeStorageManager: StorageManager = ({ key }) => {
  const isModeKey = !key.includes("color-scheme");
  return {
    get(defaultValue) {
      if (typeof window === "undefined") return undefined;
      if (!isModeKey) return defaultValue;
      try {
        return readStoredPreference(
          window.localStorage.getItem(DARK_MODE_STORAGE_KEY)
        );
      } catch {
        return defaultValue;
      }
    },
    set(value) {
      if (!isModeKey || typeof window === "undefined") return;
      try {
        if (value === undefined || value === null) {
          window.localStorage.removeItem(DARK_MODE_STORAGE_KEY);
        } else if (value === "system") {
          window.localStorage.setItem(
            DARK_MODE_STORAGE_KEY,
            SYSTEM_PREFERENCE_VALUE
          );
        } else {
          window.localStorage.setItem(
            DARK_MODE_STORAGE_KEY,
            JSON.stringify(value !== "light")
          );
        }
      } catch {
        // Storage can be unavailable (private mode); the choice then lasts for the session.
      }
    },
    subscribe(handler) {
      if (!isModeKey || typeof window === "undefined") return () => undefined;
      const listener = (event: StorageEvent) => {
        if (event.key === DARK_MODE_STORAGE_KEY) {
          handler(readStoredPreference(event.newValue));
        }
      };
      window.addEventListener("storage", listener);
      return () => window.removeEventListener("storage", listener);
    },
  };
};

/**
 * Inline script for _document. Runs before first paint: a stored light or dark
 * wins, "system" asks the OS, and nothing stored means light. Keep it
 * dependency free.
 */
export const themeInitScript = `(function(){try{var v=localStorage.getItem("${DARK_MODE_STORAGE_KEY}");var m=v==="true"?"dark":v==='${SYSTEM_PREFERENCE_VALUE}'?(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):"light";var d=document.documentElement;d.setAttribute("data-theme",m);d.style.colorScheme=m;}catch(e){}})();`;

export interface ThemeModeApi {
  /** The mode on screen. "light" until the client has resolved the preference. */
  mode: ThemeMode;
  isDark: boolean;
  /** The stored choice: light, dark, or system (no explicit choice). */
  preference: ThemePreference;
  setMode: (mode: ThemeMode) => void;
  setPreference: (preference: ThemePreference) => void;
  toggleMode: () => void;
}

/** Read and change the colour mode. */
export const useThemeMode = (): ThemeModeApi => {
  const { mode, systemMode, setMode } = useColorScheme();
  const resolved: ThemeMode =
    (mode === "system" ? systemMode : mode) === "dark" ? "dark" : "light";
  const preference: ThemePreference =
    mode === "light" || mode === "dark" ? mode : "system";

  const set = useCallback((next: ThemeMode) => setMode(next), [setMode]);
  const setPref = useCallback(
    (next: ThemePreference) => setMode(next),
    [setMode]
  );
  const toggle = useCallback(
    () => setMode(resolved === "dark" ? "light" : "dark"),
    [setMode, resolved]
  );

  return {
    mode: resolved,
    isDark: resolved === "dark",
    preference,
    setMode: set,
    setPreference: setPref,
    toggleMode: toggle,
  };
};

export const THEME_MODE_LABELS: Record<ThemeMode, string> = {
  dark: "Dark",
  light: "Light",
};

export const THEME_PREFERENCE_LABELS: Record<ThemePreference, string> = {
  system: "Match the device",
  light: "Light",
  dark: "Dark",
};

import { Global } from "@emotion/react";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { useAtomValue, useSetAtom } from "jotai";
import { PropsWithChildren, useEffect } from "react";
import { pieceSetAtom } from "@/components/board/states";
import {
  applyBoardColors,
  boardColorsAtom,
  DEFAULT_PIECE_SET,
} from "./boardAppearance";
import { globalCss } from "./globalStyles";
import { createAppTheme } from "./muiTheme";
import { darkModeStorageManager, DEFAULT_THEME_PREFERENCE } from "./themeMode";

const theme = createAppTheme();

/** Keeps board appearance preferences applied app-wide. Renders nothing. */
function BoardAppearanceSync() {
  const boardColors = useAtomValue(boardColorsAtom);
  const setPieceSet = useSetAtom(pieceSetAtom);

  useEffect(() => {
    applyBoardColors(boardColors);
  }, [boardColors]);

  // Pick the house piece set once for people who never chose one. A "merida"
  // stored by the first redesign's automatic pick moves to the current house
  // set once; a set chosen after that is kept.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("pieceSet");
      const seen = window.localStorage.getItem("pieceSetDefault");
      if (stored === null || (stored === '"merida"' && seen === null)) {
        setPieceSet(DEFAULT_PIECE_SET);
      }
      window.localStorage.setItem("pieceSetDefault", DEFAULT_PIECE_SET);
    } catch {
      // Storage unavailable: keep the board default.
    }
  }, [setPieceSet]);

  return null;
}

export default function AppThemeProvider({ children }: PropsWithChildren) {
  return (
    <ThemeProvider
      theme={theme}
      defaultMode={DEFAULT_THEME_PREFERENCE}
      storageManager={darkModeStorageManager}
      disableTransitionOnChange
    >
      <CssBaseline enableColorScheme />
      <Global styles={globalCss} />
      <BoardAppearanceSync />
      {children}
    </ThemeProvider>
  );
}

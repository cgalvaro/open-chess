import { tokensCss } from "./cssVars";

/**
 * The token block, injected once by AppThemeProvider through Emotion's
 * <Global>. The base rules live in src/theme/global.css (imported by _app).
 */
export const globalCss = tokensCss();

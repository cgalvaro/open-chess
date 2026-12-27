import {
  ColorTokens,
  MOVE_QUALITIES,
  ThemeMode,
  board,
  colorsByMode,
  elevation,
  fonts,
  motion,
  moveQuality,
  radius,
  shadows,
  shell,
  space,
  typeScale,
  zIndex,
} from "./tokens";

/** camelCase key to kebab-case CSS variable name, e.g. paper2 -> --paper-2. */
export const toVarName = (key: string): string =>
  `--${key
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/([a-z])(\d)/g, "$1-$2")
    .toLowerCase()}`;

/** The CSS variable name of a colour role, e.g. paper2 -> --color-paper-2. */
export const colorVarName = (key: keyof ColorTokens): string =>
  `--color${toVarName(key).slice(1)}`;

/** `cssVar("paper2")` returns `var(--color-paper-2)`. */
export const cssVar = (key: keyof ColorTokens): string =>
  `var(${colorVarName(key)})`;

/**
 * Names the first redesign used. They resolve to the new roles so code that
 * has not been restyled yet (board, analysis, play) keeps rendering. Do not use
 * them in new code; design.md lists the current names.
 */
export const LEGACY_ALIASES: Record<string, string> = {
  "--bg": "var(--color-paper)",
  "--bg-sunken": "var(--color-paper-2)",
  "--surface": "var(--color-paper)",
  "--surface-2": "var(--color-paper-2)",
  "--surface-3": "var(--color-paper-3)",
  "--line": "var(--color-rule)",
  "--line-strong": "var(--color-rule)",
  "--text": "var(--color-ink)",
  "--text-2": "var(--color-ink-2)",
  "--text-3": "var(--color-muted)",
  "--accent-strong": "var(--color-accent)",
  "--accent-line": "var(--color-accent)",
  "--success": "var(--color-success)",
  "--warning": "var(--color-warning)",
  "--danger": "var(--color-error)",
  "--info": "var(--color-ink-2)",
  "--hover": "var(--color-paper-2)",
  "--scrim": "var(--color-scrim)",
  "--focus-color": "var(--color-focus)",
  "--shadow-overlay": "var(--shadow-card)",
  "--font-serif": "var(--font-display)",
  "--font-sans": "var(--font-body)",
  "--font-mono": "var(--font-outlier)",
  "--dur-instant": "var(--dur-micro)",
  "--dur-fast": "var(--dur-micro)",
  "--dur-base": "var(--dur-short)",
  "--dur-slow": "var(--dur-long)",
  "--ease-standard": "var(--ease-out)",
  "--ease-enter": "var(--ease-out)",
  "--ease-exit": "var(--ease-in)",
};

/** Variables that change with the mode. */
export const modeVars = (mode: ThemeMode): Record<string, string> => {
  const colors = colorsByMode[mode];
  const vars: Record<string, string> = {};
  for (const [key, value] of Object.entries(colors)) {
    vars[colorVarName(key as keyof ColorTokens)] = value;
  }
  for (const [q, value] of Object.entries(moveQuality.text[mode])) {
    vars[`--q-text-${q}`] = value;
  }
  vars["--shadow-card"] = shadows[mode].float;
  vars["--elev-flat"] = elevation[mode].flat;
  vars["--elev-raised"] = elevation[mode].raised;
  vars["--elev-overlay"] = elevation[mode].overlay;
  vars["--focus-ring"] =
    "0 0 0 2px var(--color-paper), 0 0 0 4px var(--color-focus)";
  // The accent keeps the hue of the light accent; the old name points at the role.
  vars["--accent"] = "var(--color-accent)";
  vars["--accent-ink"] = "var(--color-accent-ink)";
  vars["--accent-soft"] = "var(--color-accent-soft)";
  vars["--eval-white"] = "var(--color-eval-white)";
  vars["--eval-black"] = "var(--color-eval-black)";
  Object.assign(vars, LEGACY_ALIASES);
  return vars;
};

/** Variables shared by both modes. */
export const sharedVars = (): Record<string, string> => {
  const vars: Record<string, string> = {};
  for (const [key, value] of Object.entries(space)) {
    vars[`--space-${key}`] = `${value}px`;
  }
  for (const [key, value] of Object.entries(typeScale)) {
    vars[`--text-${key}`] = `${value}rem`;
  }
  vars["--text-display"] = "var(--text-2xl)";
  vars["--text-section"] = "1.5rem";
  vars["--text-title"] = "var(--text-md)";
  vars["--font-display"] = fonts.display;
  vars["--font-body"] = fonts.body;
  vars["--font-outlier"] = fonts.outlier;
  vars["--display-weight"] = "400";
  vars["--title-weight"] = "400";
  vars["--figure-weight"] = "400";
  vars["--tracking-display"] = "-0.012em";
  vars["--tracking-head"] = "-0.004em";
  vars["--radius-sm"] = `${radius.sm}px`;
  vars["--radius-control"] = `${radius.control}px`;
  vars["--radius-button"] = `${radius.button}px`;
  vars["--radius-card"] = `${radius.card}px`;
  vars["--radius-panel"] = `${radius.panel}px`;
  vars["--radius-pill"] = `${radius.pill}px`;
  vars["--rule-hair"] = "1px";
  vars["--control-h"] = "44px";
  vars["--control-h-sm"] = "36px";
  vars["--control-h-touch"] = "48px";
  vars["--control-h-hero"] = "56px";
  vars["--hit"] = "44px";
  // Solid edges under raised surfaces and buttons (see elevation in tokens.ts).
  vars["--edge-card"] = `${elevation.edge.card}px`;
  vars["--edge-button"] = `${elevation.edge.button}px`;
  vars["--edge-press"] = `${elevation.edge.press}px`;
  // Rows: list and table rows share one height and padding.
  vars["--row-h"] = "64px";
  vars["--row-h-compact"] = "48px";
  vars["--row-pad-x"] = "var(--space-sm)";
  // Space between the regions of a screen, and inside a soft panel.
  vars["--region-gap"] = "var(--space-xl)";
  vars["--panel-pad"] = "var(--space-lg)";
  vars["--card-pad"] = "var(--space-lg)";
  vars["--card-pad-phone"] = "var(--space-md)";
  vars["--container"] = `${shell.container}px`;
  vars["--dur-micro"] = `${motion.durations.micro}ms`;
  vars["--dur-short"] = `${motion.durations.short}ms`;
  vars["--dur-long"] = `${motion.durations.long}ms`;
  vars["--dur-piece-move"] = `${motion.durations.pieceMove}ms`;
  vars["--dur-page"] = `${motion.durations.page}ms`;
  vars["--dur-eval-bar"] = `${motion.durations.evalBar}ms`;
  vars["--ease-out"] = motion.easings.out;
  vars["--ease-in"] = motion.easings.in;
  vars["--ease-in-out"] = motion.easings.inOut;
  vars["--ease-piece"] = motion.easings.piece;
  vars["--ease-spring"] = motion.easings.spring;
  vars["--ease-glide"] = motion.easings.glide;
  for (const [key, value] of Object.entries(zIndex)) {
    vars[`--z${toVarName(key).slice(1)}`] = String(value);
  }
  for (const q of MOVE_QUALITIES) {
    vars[`--q-${q}`] = moveQuality.fills[q];
  }
  vars["--q-glyph-ink"] = moveQuality.glyphInk;
  vars["--sq-light-base"] = board.lightSquare;
  vars["--sq-dark-base"] = board.darkSquare;
  vars["--sq-last"] = board.lastMove;
  vars["--sq-select"] = board.selected;
  vars["--sq-dot"] = board.legalDot;
  vars["--sq-capture-ring"] = board.legalCaptureRing;
  vars["--sq-check"] = board.check;
  vars["--sq-key-ring"] = board.keySquareRing;
  vars["--arrow-best"] = board.arrows.best;
  vars["--arrow-idea"] = board.arrows.idea;
  vars["--arrow-alt"] = board.arrows.alternative;
  vars["--arrow-bad"] = board.arrows.bad;
  vars["--arrow-opacity"] = String(board.arrows.opacity);
  vars["--coord-on-light"] = board.coordinates.onLight;
  vars["--coord-on-dark"] = board.coordinates.onDark;
  vars["--badge-ring"] = board.badgeRing;
  vars["--board-radius"] = `${board.frame.radius}px`;
  vars["--figurine-halo"] = board.figurineHalo;
  vars["--shadow-board"] = board.frame.shadow;
  vars["--sidebar-width"] = `${shell.sidebarWidth}px`;
  vars["--rail-width"] = `${shell.railWidth}px`;
  vars["--mobile-bar-height"] = `${shell.mobileBarHeight}px`;
  return vars;
};

const block = (vars: Record<string, string>): string =>
  Object.entries(vars)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join("\n");

/**
 * The token block, the only place a colour or a font family is written.
 * Light is the default on :root (also with scripting off); [data-theme="dark"]
 * carries the derived dark values. "Match the device" is resolved by the init
 * script, which always sets data-theme.
 */
export const tokensCss = (): string => {
  const dark = `${block(modeVars("dark"))}\n  color-scheme: dark;`;
  // Squares: the chosen preset (the -base variables) as is in light, mixed
  // toward the paper in dark. .sq-scope re-derives them under an element that
  // sets its own -base values (the Settings preview tiles).
  const sqLight = block(squareVars("light"));
  const sqDark = block(squareVars("dark"));
  return [
    `:root, [data-theme="light"] {\n${block(sharedVars())}\n${block(
      modeVars("light")
    )}\n${sqLight}\n  color-scheme: light;\n}`,
    `.sq-scope {\n${sqLight}\n}`,
    `[data-theme="dark"] {\n${dark}\n}`,
    `[data-theme="dark"], [data-theme="dark"] .sq-scope {\n${sqDark}\n}`,
  ].join("\n");
};

/** --sq-light and --sq-dark per mode, from the preset's -base variables. */
export const squareVars = (mode: ThemeMode): Record<string, string> => {
  if (mode === "light") {
    return {
      "--sq-light": "var(--sq-light-base)",
      "--sq-dark": "var(--sq-dark-base)",
    };
  }
  const keep = board.darkModeKeep;
  return {
    "--sq-light": `color-mix(in oklch, var(--sq-light-base) ${keep}%, var(--color-paper))`,
    "--sq-dark": `color-mix(in oklch, var(--sq-dark-base) ${keep}%, var(--color-paper))`,
  };
};

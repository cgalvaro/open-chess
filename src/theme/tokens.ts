// The Open Chess token source. Light and dark are derived from one set of
// roles; cssVars.ts turns this module into the one CSS token block (:root for
// light, [data-theme="dark"] for dark) and the MUI theme reads the same values.
// See design.md at the repo root.

export type ThemeMode = "dark" | "light";

/** Colour roles. Values are OKLCH strings; `oklchToHex` converts them for MUI. */
export interface ColorTokens {
  /** Page ground: a warm paper, a clear step below the cards that sit on it. */
  paper: string;
  /** First paper step: the sidebar, row hover, wells inside a card. */
  paper2: string;
  /** Second paper step: pressed rows, tracks, tags at rest. */
  paper3: string;
  /** Raised surface: cards, tiles, menus, dialogs, the bottom bar. */
  surface: string;
  /** The solid lower edge of a raised neutral surface (cards, secondary buttons). */
  edge: string;
  /** Recessed wells: progress tracks, segmented controls. */
  inset: string;
  /** Headings and primary text. */
  ink: string;
  /** Body text. */
  ink2: string;
  /** Secondary text, column labels, icons at rest. */
  muted: string;
  /** Field edges and the rare separator that has to be seen. */
  rule: string;
  /** The faint separator between airy rows. */
  rule2: string;
  /** Chess green: the primary action, the current selection, the "in" state. */
  accent: string;
  accentInk: string;
  /** Soft green tint for selected rows and nav items, with its text colour. */
  accentSoft: string;
  accentSoftInk: string;
  /** The solid lower edge of the green fill (primary buttons, win badges). */
  accentEdge: string;
  /** The lower edge of the soft green tint (the "do this now" card). */
  accentSoftEdge: string;
  focus: string;
  error: string;
  /** Soft red tint for a lost game or a destructive state, with its text colour. */
  errorSoft: string;
  errorSoftInk: string;
  /** The solid lower edge of the red fill. */
  errorEdge: string;
  /** Text and glyphs on solid fills (green, red, the draw grey). */
  onSolid: string;
  success: string;
  warning: string;
  /** Overlay behind dialogs and sheets. */
  scrim: string;
  evalWhite: string;
  evalBlack: string;
  /* Illustration palette: flat fills, each with a darker solid edge. */
  /** Outline of every illustration shape. */
  illoLine: string;
  /** A white piece, a page, a cloud. */
  illoCream: string;
  illoCreamEdge: string;
  /** A black piece. */
  illoInk: string;
  illoInkEdge: string;
  /** Trophies, stars, the spark of a good move. */
  illoGold: string;
  illoGoldEdge: string;
  /** The green of grass, flags and good marks in a scene (lighter than the accent). */
  illoGreen: string;
  illoGreenEdge: string;
  /** A second supporting hue: lenses, water, the "idea" mark. */
  illoSky: string;
  illoSkyEdge: string;
  /** The spot behind a scene. */
  illoSpot: string;
}

export const lightColors: ColorTokens = {
  paper: "oklch(95.2% 0.008 85)",
  paper2: "oklch(93% 0.01 85)",
  paper3: "oklch(90.2% 0.012 85)",
  surface: "oklch(99.4% 0.003 85)",
  edge: "oklch(84.5% 0.014 85)",
  inset: "oklch(91.8% 0.011 85)",
  ink: "oklch(21% 0.01 75)",
  ink2: "oklch(33% 0.01 75)",
  muted: "oklch(46.5% 0.012 75)",
  rule: "oklch(86.5% 0.012 85)",
  rule2: "oklch(91.5% 0.01 85)",
  accent: "oklch(49% 0.1 152)",
  accentInk: "oklch(98.8% 0.005 85)",
  accentSoft: "oklch(90% 0.058 152)",
  accentSoftInk: "oklch(31% 0.07 152)",
  accentEdge: "oklch(36% 0.085 152)",
  accentSoftEdge: "oklch(82% 0.07 152)",
  focus: "oklch(49% 0.1 152)",
  error: "oklch(50% 0.17 27)",
  errorSoft: "oklch(93.5% 0.03 27)",
  errorSoftInk: "oklch(38% 0.13 27)",
  errorEdge: "oklch(38% 0.14 27)",
  onSolid: "oklch(99% 0.004 85)",
  success: "oklch(48% 0.1 152)",
  warning: "oklch(48% 0.1 70)",
  scrim: "oklch(22% 0.01 75 / 0.32)",
  evalWhite: "oklch(97% 0.006 85)",
  evalBlack: "oklch(30% 0.01 75)",
  illoLine: "oklch(27% 0.02 75)",
  illoCream: "oklch(98% 0.012 90)",
  illoCreamEdge: "oklch(83% 0.03 85)",
  illoInk: "oklch(36% 0.015 75)",
  illoInkEdge: "oklch(24% 0.012 75)",
  illoGold: "oklch(82% 0.14 85)",
  illoGoldEdge: "oklch(64% 0.13 70)",
  illoGreen: "oklch(72% 0.13 150)",
  illoGreenEdge: "oklch(50% 0.11 152)",
  illoSky: "oklch(76% 0.09 230)",
  illoSkyEdge: "oklch(58% 0.1 240)",
  illoSpot: "oklch(91% 0.05 152)",
};

/** Derived, never inverted: elevation gets lighter, the accent gains lightness and loses a little chroma, hues hold. */
export const darkColors: ColorTokens = {
  paper: "oklch(16% 0.006 80)",
  paper2: "oklch(20.5% 0.007 80)",
  paper3: "oklch(25% 0.008 80)",
  surface: "oklch(22.5% 0.008 80)",
  edge: "oklch(10.5% 0.005 80)",
  inset: "oklch(14% 0.006 80)",
  ink: "oklch(94% 0.006 85)",
  ink2: "oklch(85.5% 0.006 85)",
  muted: "oklch(71% 0.008 85)",
  rule: "oklch(33% 0.008 80)",
  rule2: "oklch(28% 0.008 80)",
  accent: "oklch(75% 0.11 152)",
  accentInk: "oklch(16% 0.006 80)",
  accentSoft: "oklch(30% 0.05 152)",
  accentSoftInk: "oklch(89% 0.06 152)",
  accentEdge: "oklch(52% 0.09 152)",
  accentSoftEdge: "oklch(19% 0.035 152)",
  focus: "oklch(75% 0.11 152)",
  error: "oklch(72% 0.13 27)",
  errorSoft: "oklch(29% 0.05 27)",
  errorSoftInk: "oklch(87% 0.06 27)",
  errorEdge: "oklch(50% 0.12 27)",
  onSolid: "oklch(16% 0.006 80)",
  success: "oklch(75% 0.1 152)",
  warning: "oklch(80% 0.1 80)",
  scrim: "oklch(8% 0.005 80 / 0.6)",
  evalWhite: "oklch(82% 0.006 85)",
  evalBlack: "oklch(11% 0.005 80)",
  illoLine: "oklch(13% 0.008 80)",
  illoCream: "oklch(92% 0.014 90)",
  illoCreamEdge: "oklch(70% 0.03 85)",
  illoInk: "oklch(40% 0.015 75)",
  illoInkEdge: "oklch(27% 0.012 75)",
  illoGold: "oklch(80% 0.13 85)",
  illoGoldEdge: "oklch(58% 0.12 70)",
  illoGreen: "oklch(70% 0.12 150)",
  illoGreenEdge: "oklch(48% 0.1 152)",
  illoSky: "oklch(72% 0.09 230)",
  illoSkyEdge: "oklch(52% 0.1 240)",
  illoSpot: "oklch(27% 0.045 152)",
};

export const colorsByMode: Record<ThemeMode, ColorTokens> = {
  dark: darkColors,
  light: lightColors,
};

export const MOVE_QUALITIES = [
  "brilliant",
  "best",
  "excellent",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "blunder",
] as const;

export type MoveQuality = (typeof MOVE_QUALITIES)[number];

/**
 * Move quality is state: a restrained fill that always carries a glyph, and a
 * word wherever there is room. Fills are shared by both modes so a badge looks
 * the same on the board; text colours change per mode for contrast.
 */
export const moveQuality = {
  fills: {
    brilliant: "oklch(74% 0.1 188)",
    best: "oklch(74% 0.12 150)",
    excellent: "oklch(81% 0.1 135)",
    good: "oklch(84% 0.01 100)",
    book: "oklch(77% 0.035 70)",
    inaccuracy: "oklch(85% 0.12 90)",
    mistake: "oklch(75% 0.13 55)",
    blunder: "oklch(65% 0.16 27)",
  } satisfies Record<MoveQuality, string>,
  glyphInk: "oklch(18% 0 0)",
  /** Text colour of the three bad qualities, per mode. Others use ink-2. */
  text: {
    light: {
      inaccuracy: "oklch(50% 0.1 75)",
      mistake: "oklch(52% 0.13 50)",
      blunder: "oklch(50% 0.17 27)",
    },
    dark: {
      inaccuracy: "oklch(85% 0.11 90)",
      mistake: "oklch(78% 0.12 55)",
      blunder: "oklch(72% 0.13 27)",
    },
  },
  labels: {
    brilliant: "Brilliant",
    best: "Best",
    excellent: "Excellent",
    good: "Good",
    book: "Book",
    inaccuracy: "Inaccuracy",
    mistake: "Mistake",
    blunder: "Blunder",
  } satisfies Record<MoveQuality, string>,
} as const;

/**
 * The board: a classic green and cream that shares its hue family with the
 * accent, flat pieces (chessnut), a warm yellow tint for the last move and
 * the selection (it reads on green, cream, wood and stone alike), a flat red
 * tint for check, no shadow at rest. One set of values serves both modes.
 */
export const board = {
  lightSquare: "oklch(93% 0.032 100)",
  darkSquare: "oklch(62% 0.075 140)",
  lastMove: "oklch(86% 0.13 98 / 0.55)",
  selected: "oklch(80% 0.14 95 / 0.68)",
  legalDot: "oklch(24% 0.03 140 / 0.24)",
  legalCaptureRing: "inset 0 0 0 4px oklch(24% 0.03 140 / 0.24)",
  check: "oklch(62% 0.19 27 / 0.6)",
  keySquareRing: "inset 0 0 0 3px oklch(42% 0.1 152)",
  arrows: {
    best: "oklch(46% 0.13 158)",
    idea: "oklch(62% 0.15 55)",
    alternative: "oklch(52% 0.12 255)",
    bad: "oklch(54% 0.18 27)",
    opacity: 0.85,
  },
  /**
   * In dark mode every square colour is mixed with the paper by this share
   * (percent of the square kept), so the board sits on the dark page instead
   * of glaring from it.
   */
  darkModeKeep: 86,
  /** Coordinates: one quiet tone per square colour, readable on every preset in both modes. */
  coordinates: {
    onLight: "oklch(42% 0.04 140)",
    onDark: "oklch(95% 0.02 100)",
  },
  /** Square colour presets offered in Settings. Green is the house board. */
  presets: {
    wood: { light: "oklch(89% 0.04 80)", dark: "oklch(63% 0.07 62)" },
    walnut: { light: "oklch(84% 0.05 80)", dark: "oklch(56% 0.065 55)" },
    stone: { light: "oklch(92.5% 0.006 85)", dark: "oklch(74% 0.012 85)" },
    slate: { light: "oklch(90% 0.01 230)", dark: "oklch(62% 0.035 245)" },
    print: { light: "oklch(95% 0.012 85)", dark: "oklch(77% 0.022 80)" },
  },
  badgeRing: "0 0 0 1.5px oklch(18% 0 0 / 0.55)",
  frame: { radius: 6, shadow: "none" },
  pieceSet: "chessnut",
  /** Piece set drawn as figurines in notation. Fixed, so notation reads the same whatever the board set. */
  figurineSet: "chessnut",
  /** Halo around black figurines in dark mode, so a black piece reads on dark paper. */
  figurineHalo: "oklch(80% 0.01 85)",
} as const;

export const fonts = {
  /** Epilogue, self-hosted through @fontsource-variable/epilogue. */
  display:
    '"Epilogue Variable", "Epilogue", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  body: "var(--font-display)",
  /** IBM Plex Mono: notation, engine lines, clocks and figures that compare in a column. */
  outlier: '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace',
} as const;

/** The fixed app type scale, in rem: 13, 15, 16, 19, 23, 29, 36, 44 px. Rows read at md (16). */
export const typeScale = {
  xs: 0.8125,
  sm: 0.9375,
  md: 1,
  lg: 1.1875,
  xl: 1.4375,
  "2xl": 1.8125,
  "3xl": 2.25,
  "4xl": 2.75,
} as const;

/**
 * Headings are semibold (600) up to region level, page titles and big figures
 * bold (700). Labels and row titles sit at 600 so they hold on a phone.
 */
export const fontWeights = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
} as const;

/** Spacing scale in px: 3xs 2 to 4xl 144. */
export const space = {
  "3xs": 2,
  "2xs": 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 40,
  "2xl": 64,
  "3xl": 96,
  "4xl": 144,
} as const;

export const radius = {
  /** Kbd, result badges, evaluation chips. */
  sm: 6,
  /** Inputs, rows, menu items, small buttons. */
  control: 12,
  /** Buttons. */
  button: 14,
  /** Cards, tiles, menus. */
  card: 20,
  /** Dialogs and sheets (and the legacy panel name, now a card). */
  panel: 20,
  pill: 999,
} as const;

/**
 * Elevation: three steps, all solid. Raised surfaces stand on a hard lower
 * edge (an offset shadow with no blur) in the darker `edge` role, so a card
 * or a button reads as a thing you can press. Only overlays (menus, dialogs,
 * sheets) get a soft drop, and only in light. No glows, no gradients.
 */
export const elevation = {
  /** Height of the solid lower edge, px. Buttons drop by `press` when pressed. */
  edge: { card: 3, button: 4, press: 2 },
  light: {
    flat: "none",
    raised: "0 0 0 1px var(--color-rule-2), 0 3px 0 0 var(--color-edge)",
    overlay:
      "0 0 0 1px var(--color-rule), 0 18px 36px -12px oklch(20% 0 0 / 0.28)",
  },
  dark: {
    flat: "none",
    raised: "0 0 0 1px var(--color-rule-2), 0 3px 0 0 var(--color-edge)",
    overlay: "0 0 0 1px var(--color-rule), 0 4px 0 0 var(--color-edge)",
  },
} as const;

/** Shadow under something that floats (menus, dialogs): the overlay step. */
export const shadows = {
  light: { float: elevation.light.overlay },
  dark: { float: elevation.dark.overlay },
} as const;

export const motion = {
  durations: {
    micro: 120,
    short: 220,
    long: 420,
    pieceMove: 180,
    evalBar: 420,
  },
  easings: {
    out: "cubic-bezier(0.16, 1, 0.3, 1)",
    in: "cubic-bezier(0.7, 0, 0.84, 0)",
    inOut: "cubic-bezier(0.65, 0, 0.35, 1)",
    piece: "cubic-bezier(0.25, 0.1, 0.25, 1)",
  },
} as const;

export const zIndex = {
  base: 1,
  raised: 10,
  dropdown: 100,
  sticky: 200,
  stickyNav: 300,
  modal: 400,
  toast: 500,
  tooltip: 600,
} as const;

/** Layout constants of the app shell. */
export const shell = {
  sidebarWidth: 224,
  railWidth: 64,
  mobileBarHeight: 68,
  mobileTopBarHeight: 52,
  /** Below this width the shell switches to the top bar and the bottom tab bar (60rem). */
  mobileMax: 959,
  /** Below this width (and above mobileMax) the sidebar collapses to the rail. */
  railMax: 1199,
  /** Reading pages cap their content here; board workspaces use the full width. */
  container: 1200,
} as const;

/* ---------- OKLCH to sRGB, for MUI's palette and meta theme-color ---------- */

const parseOklch = (value: string) => {
  const m = value.match(
    /oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)/
  );
  if (!m) throw new Error(`Not an oklch() colour: ${value}`);
  return {
    l: Number(m[1]) / 100,
    c: Number(m[2]),
    h: Number(m[3]),
    alpha: m[4] === undefined ? 1 : Number(m[4]),
  };
};

/** Linear sRGB channels (0..1, unclamped) of an oklch() string. */
export const oklchToLinearRgb = (value: string): [number, number, number] => {
  const { l, c, h } = parseOklch(value);
  const hr = (h * Math.PI) / 180;
  const a = c * Math.cos(hr);
  const b = c * Math.sin(hr);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
};

const toSrgb = (x: number) => {
  const v = Math.min(1, Math.max(0, x));
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
};

/** "#rrggbb" (or "#rrggbbaa" with alpha) for an oklch() string. */
export const oklchToHex = (value: string): string => {
  const { alpha } = parseOklch(value);
  const hex = (n: number) =>
    Math.round(n * 255)
      .toString(16)
      .padStart(2, "0");
  const rgb = oklchToLinearRgb(value).map(toSrgb);
  return `#${rgb.map(hex).join("")}${alpha < 1 ? hex(alpha) : ""}`;
};

/** WCAG relative luminance of an oklch() string. */
export const luminance = (value: string): number => {
  const [r, g, b] = oklchToLinearRgb(value).map((v) =>
    Math.min(1, Math.max(0, v))
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio between two opaque oklch() colours. */
export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

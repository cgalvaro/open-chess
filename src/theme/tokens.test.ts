import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  colorVarName,
  LEGACY_ALIASES,
  modeVars,
  sharedVars,
  toVarName,
  tokensCss,
} from "./cssVars";
import {
  board,
  ColorTokens,
  MOVE_QUALITIES,
  contrast,
  darkColors,
  lightColors,
  moveQuality,
  oklchToHex,
} from "./tokens";

const ROLES: (keyof ColorTokens)[] = [
  "paper",
  "paper2",
  "paper3",
  "ink",
  "ink2",
  "muted",
  "rule",
  "rule2",
  "accent",
  "accentInk",
  "accentSoft",
  "accentSoftInk",
  "focus",
  "error",
  "errorSoft",
  "errorSoftInk",
  "success",
  "warning",
  "scrim",
  "evalWhite",
  "evalBlack",
];

const hue = (value: string) =>
  Number(value.match(/oklch\([^ ]+ [^ ]+ ([\d.]+)/)![1]);
const lightness = (value: string) =>
  Number(value.match(/oklch\(([\d.]+)%/)![1]);
const chroma = (value: string) =>
  Number(value.match(/oklch\([^ ]+ ([\d.]+)/)![1]);

describe("the token block", () => {
  it("declares every colour role in both modes", () => {
    for (const mode of ["light", "dark"] as const) {
      const vars = modeVars(mode);
      for (const role of ROLES) {
        expect(vars[colorVarName(role)], `${mode} ${role}`).toMatch(/^oklch\(/);
      }
    }
  });

  it("emits light on :root (the default mode) and dark on data-theme", () => {
    const css = tokensCss();
    expect(css).toContain(':root, [data-theme="light"]');
    expect(css).toContain('[data-theme="dark"]');
    // Light is the default: nothing switches to dark without data-theme.
    expect(css).not.toContain(":root:not([data-theme])");
  });

  it("never uses a pure black or white", () => {
    for (const colors of [lightColors, darkColors]) {
      for (const value of Object.values(colors)) {
        const l = lightness(value);
        expect(l).toBeGreaterThan(0);
        expect(l).toBeLessThan(100);
      }
    }
  });

  it("keeps the accent a chess green with one hue across modes", () => {
    for (const t of [lightColors, darkColors]) {
      expect(hue(t.accent)).toBeGreaterThanOrEqual(135);
      expect(hue(t.accent)).toBeLessThanOrEqual(165);
      expect(t.focus).toBe(t.accent);
    }
    expect(hue(darkColors.accent)).toBe(hue(lightColors.accent));
    expect(hue(darkColors.accentSoft)).toBe(hue(lightColors.accentSoft));
  });

  it("keeps the paper and ink near neutral (a hint of warmth only)", () => {
    for (const t of [lightColors, darkColors]) {
      for (const role of [
        "paper",
        "paper2",
        "paper3",
        "ink",
        "ink2",
        "muted",
      ] as const) {
        expect(chroma(t[role]), role).toBeLessThanOrEqual(0.015);
      }
    }
  });

  it("makes the dark mode lighter as surfaces rise", () => {
    expect(lightness(darkColors.paper2)).toBeGreaterThan(
      lightness(darkColors.paper)
    );
    expect(lightness(darkColors.paper3)).toBeGreaterThan(
      lightness(darkColors.paper2)
    );
    expect(lightness(lightColors.paper2)).toBeLessThan(
      lightness(lightColors.paper)
    );
  });

  it("keeps fonts to Epilogue and IBM Plex Mono", () => {
    const shared = sharedVars();
    expect(shared["--font-display"]).toMatch(/^"Epilogue Variable"/);
    expect(shared["--font-body"]).toBe("var(--font-display)");
    expect(shared["--font-outlier"]).toMatch(/^"IBM Plex Mono"/);
    expect(tokensCss()).not.toMatch(/Fraunces|IBM Plex Sans|Roboto/);
  });

  it("maps every legacy name onto a current token", () => {
    for (const value of Object.values(LEGACY_ALIASES)) {
      expect(value).toMatch(/^var\(--|^normal$/);
    }
  });
});

describe("contrast holds in both modes", () => {
  for (const [mode, t] of [
    ["light", lightColors],
    ["dark", darkColors],
  ] as const) {
    it(mode, () => {
      expect(contrast(t.ink, t.paper)).toBeGreaterThanOrEqual(12);
      for (const ground of [t.paper, t.paper2, t.paper3]) {
        expect(contrast(t.ink2, ground)).toBeGreaterThanOrEqual(7);
        expect(contrast(t.muted, ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.error, ground)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(t.accent, t.paper)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.accentInk, t.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.accentSoftInk, t.accentSoft)).toBeGreaterThanOrEqual(
        4.5
      );
      // The soft tint must still read as a selection against the page.
      expect(contrast(t.accentSoft, t.paper)).toBeGreaterThan(1.08);
      expect(contrast(t.errorSoftInk, t.errorSoft)).toBeGreaterThanOrEqual(4.5);
      // Text on a soft panel (paper-2) keeps its contrast.
      expect(contrast(t.accent, t.paper2)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.ink, t.paper2)).toBeGreaterThanOrEqual(12);
      expect(contrast(t.paper, t.ink)).toBeGreaterThanOrEqual(12);
      expect(contrast(t.focus, t.paper)).toBeGreaterThanOrEqual(3);
      expect(contrast(t.focus, t.paper2)).toBeGreaterThanOrEqual(3);
      expect(contrast(t.success, t.paper)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.warning, t.paper)).toBeGreaterThanOrEqual(4.5);
      for (const q of ["inaccuracy", "mistake", "blunder"] as const) {
        expect(contrast(moveQuality.text[mode][q], t.paper)).toBeGreaterThan(
          4.5
        );
      }
    });
  }

  it("move-quality glyphs read on their fills", () => {
    for (const q of MOVE_QUALITIES) {
      expect(
        contrast(moveQuality.glyphInk, moveQuality.fills[q])
      ).toBeGreaterThan(4.5);
    }
  });
});

describe("helpers", () => {
  it("names variables in kebab case", () => {
    expect(toVarName("paper2")).toBe("--paper-2");
    expect(colorVarName("accentSoftInk")).toBe("--color-accent-soft-ink");
  });

  it("converts oklch to hex", () => {
    expect(oklchToHex("oklch(16% 0 0)")).toBe("#0d0d0d");
    expect(oklchToHex("oklch(99.5% 0.003 100)")).toBe("#fefdfb");
    expect(oklchToHex("oklch(16% 0 0 / 0.5)")).toHaveLength(9);
  });

  it("keeps global.css free of literal colours and transition: all", () => {
    const css = readFileSync(join(__dirname, "global.css"), "utf8");
    expect(css).not.toMatch(/transition:\s*all/);
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|oklch\(/i);
  });
});

describe("the board", () => {
  it("is green and cream by default, in the accent's hue family", () => {
    expect(hue(board.darkSquare)).toBeGreaterThanOrEqual(120);
    expect(hue(board.darkSquare)).toBeLessThanOrEqual(160);
    expect(lightness(board.lightSquare)).toBeGreaterThan(88);
    // Quieter than a toy green.
    expect(chroma(board.darkSquare)).toBeLessThanOrEqual(0.09);
  });

  it("draws pieces and figurines from a permissively licensed set", () => {
    expect(board.pieceSet).toBe("chessnut");
    expect(board.figurineSet).toBe("chessnut");
  });

  it("keeps coordinates readable on the house squares", () => {
    expect(
      contrast(board.coordinates.onLight, board.lightSquare)
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(board.coordinates.onDark, board.darkSquare)
    ).toBeGreaterThanOrEqual(3);
  });
});

describe("evaluation chips", () => {
  it("read in both modes", () => {
    for (const t of [lightColors, darkColors]) {
      expect(contrast(t.evalBlack, t.evalWhite)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

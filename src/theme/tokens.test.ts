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
  "surface",
  "edge",
  "inset",
  "ink",
  "ink2",
  "muted",
  "rule",
  "rule2",
  "accent",
  "accentInk",
  "accentSoft",
  "accentSoftInk",
  "accentEdge",
  "accentSoftEdge",
  "focus",
  "error",
  "errorSoft",
  "errorSoftInk",
  "errorEdge",
  "onSolid",
  "success",
  "warning",
  "scrim",
  "evalWhite",
  "evalBlack",
  "illoLine",
  "illoCream",
  "illoCreamEdge",
  "illoInk",
  "illoInkEdge",
  "illoGold",
  "illoGoldEdge",
  "illoGreen",
  "illoGreenEdge",
  "illoSky",
  "illoSkyEdge",
  "illoSpot",
  "wood",
  "woodInk",
  "room",
  "baize",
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

  it("keeps the page one sheet: frames, not lifted cards", () => {
    for (const [mode, t] of [
      ["light", lightColors],
      ["dark", darkColors],
    ] as const) {
      const vars = modeVars(mode);
      expect(vars["--elev-flat"]).toBe("none");
      // Raised is a hairline frame: no offset, no blur.
      expect(vars["--elev-raised"]).toBe("0 0 0 1px var(--color-rule)");
      // Only what floats casts a shadow.
      expect(vars["--elev-overlay"]).toMatch(/48px/);
      // A frame is seen on the page and on a surface.
      expect(contrast(t.rule, t.paper)).toBeGreaterThan(1.3);
      expect(contrast(t.rule, t.surface)).toBeGreaterThan(1.3);
      // A track is seen on the page.
      expect(contrast(t.paper3, t.paper)).toBeGreaterThan(1.12);
      expect(lightness(t.surface)).toBeGreaterThan(lightness(t.paper));
      for (const role of ["surface", "edge", "inset"] as const) {
        expect(chroma(t[role]), role).toBeLessThanOrEqual(0.015);
      }
    }
    const shared = sharedVars();
    expect(shared["--edge-card"]).toBe("0px");
    expect(shared["--edge-button"]).toBe("0px");
  });

  it("keeps the photographed room the same in both modes, and its words readable", () => {
    for (const role of ["wood", "woodInk", "room"] as const) {
      expect(darkColors[role]).toBe(lightColors[role]);
    }
    for (const t of [lightColors, darkColors]) {
      expect(contrast(t.wood, t.room)).toBeGreaterThanOrEqual(7);
      expect(contrast(t.wood, t.baize)).toBeGreaterThanOrEqual(7);
      expect(contrast(t.woodInk, t.wood)).toBeGreaterThanOrEqual(7);
      // Text on a photograph or the sidebar uses the dark roles.
      for (const ground of [t.room, t.baize]) {
        expect(contrast(darkColors.ink, ground)).toBeGreaterThanOrEqual(12);
        expect(contrast(darkColors.ink2, ground)).toBeGreaterThanOrEqual(7);
        expect(contrast(darkColors.muted, ground)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("keeps fonts to Old Standard, Libre Franklin and IBM Plex Mono", () => {
    const shared = sharedVars();
    expect(shared["--font-display"]).toMatch(/^"Old Standard TT"/);
    expect(shared["--font-body"]).toMatch(/^"Libre Franklin Variable"/);
    expect(shared["--font-outlier"]).toMatch(/^"IBM Plex Mono"/);
    expect(tokensCss()).not.toMatch(/Fraunces|IBM Plex Sans|Roboto|Epilogue/);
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
      // Text on raised cards.
      expect(contrast(t.ink, t.surface)).toBeGreaterThanOrEqual(12);
      expect(contrast(t.muted, t.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.accent, t.surface)).toBeGreaterThanOrEqual(4.5);
      // Glyphs on the solid result badges: win, loss, draw.
      for (const fill of [t.accent, t.error, t.muted]) {
        expect(contrast(t.onSolid, fill)).toBeGreaterThanOrEqual(4.5);
      }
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

describe("illustrations", () => {
  it("outline every shape so it reads on the spot, the card and the page", () => {
    for (const t of [lightColors, darkColors]) {
      for (const fill of [t.illoCream, t.illoGold, t.illoSky, t.illoGreen]) {
        expect(contrast(t.illoLine, fill)).toBeGreaterThanOrEqual(4.5);
      }
      for (const [fill, edge] of [
        [t.illoCream, t.illoCreamEdge],
        [t.illoInk, t.illoInkEdge],
        [t.illoGold, t.illoGoldEdge],
        [t.illoSky, t.illoSkyEdge],
        [t.illoGreen, t.illoGreenEdge],
      ]) {
        expect(lightness(edge)).toBeLessThan(lightness(fill));
      }
      // A white piece and a black piece stay apart.
      expect(contrast(t.illoCream, t.illoInk)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("evaluation chips", () => {
  it("read in both modes", () => {
    for (const t of [lightColors, darkColors]) {
      expect(contrast(t.evalBlack, t.evalWhite)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

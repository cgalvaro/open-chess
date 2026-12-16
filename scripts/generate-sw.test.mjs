import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildManifest, fileHash } from "./generate-sw.mjs";

const files = [
  "index.html",
  "play.html",
  "play/game.html",
  "learn/index.html",
  "404.html",
  "sw.js",
  "_next/static/chunks/main-abc.js",
  "_next/static/css/app-1.css",
  "_next/static/media/plex-latin.woff2",
  "_next/static/media/plex-latin.woff",
  "engines/stockfish-18/stockfish-18-lite-single.js",
  "engines/stockfish-18/stockfish-18-lite-single.wasm",
  "engines/stockfish-17/stockfish-17-single.js",
  "engines/daro/daro_bg.wasm",
  "piece/chessnut/wK.svg",
  "piece/rhosgfx/wK.svg",
  "data/puzzles/0001.json",
  "puzzles/index.json",
  "explorer/c/abc.json",
  "lessons/catalogue.json",
  "openings/lines.json",
  "maia/maia2-rapid.onnx",
  "dev/ui.html",
  "favicon.ico",
];

describe("service worker manifest", () => {
  const m = buildManifest(files, (f) => f);

  it("precaches the shell and default pieces only", () => {
    expect(m.precache).toContain("index.html");
    expect(m.precache).toContain("play/game.html");
    expect(m.precache).toContain("_next/static/chunks/main-abc.js");
    expect(m.precache).toContain("_next/static/media/plex-latin.woff2");
    expect(m.precache).not.toContain("dev/ui.html");
    expect(m.precache).not.toContain(
      "engines/stockfish-18/stockfish-18-lite-single.wasm"
    );
    expect(m.precache).toContain("piece/chessnut/wK.svg");
    expect(m.precache).not.toContain("sw.js");
    expect(m.precache).not.toContain("engines/stockfish-17/stockfish-17-single.js");
    expect(m.precache).not.toContain("piece/rhosgfx/wK.svg");
    expect(m.precache).not.toContain("data/puzzles/0001.json");
    expect(m.precache).not.toContain("_next/static/media/plex-latin.woff");
  });

  it("keeps the dev pages and the icons straight", () => {
    expect(Object.keys(m.routes).some((r) => r.startsWith("dev"))).toBe(false);
    expect(buildManifest(["maskable-512x512.png"], (f) => f).precache).toEqual([
      "maskable-512x512.png",
    ]);
  });

  it("lists other public files with their hash, without Maia", () => {
    expect(m.assets["piece/rhosgfx/wK.svg"]).toBe("piece/rhosgfx/wK.svg");
    expect(m.assets).toHaveProperty("engines/stockfish-17/stockfish-17-single.js");
    expect(m.assets).not.toHaveProperty("maia/maia2-rapid.onnx");
    expect(m.assets).not.toHaveProperty("index.html");
    expect(m.assets).not.toHaveProperty("piece/chessnut/wK.svg");
    expect(m.assets).not.toHaveProperty("sw.js");
  });

  it("fetches the data and the default engine after the first visit", () => {
    expect(m.warm).toEqual([
      "engines/daro/daro_bg.wasm",
      "engines/stockfish-18/stockfish-18-lite-single.js",
      "engines/stockfish-18/stockfish-18-lite-single.wasm",
      "explorer/c/abc.json",
      "lessons/catalogue.json",
      "openings/lines.json",
      "puzzles/index.json",
    ]);
  });

  it("maps extensionless routes to their HTML files", () => {
    expect(m.routes).toMatchObject({
      play: "play.html",
      "play/game": "play/game.html",
      learn: "learn/index.html",
      404: "404.html",
    });
    expect(m.routes).not.toHaveProperty("index");
  });

  it("changes the version when a precached file changes, not otherwise", () => {
    const same = buildManifest(files, (f) => f);
    const changed = buildManifest(files, (f) => (f === "index.html" ? "new" : f));
    const dataOnly = buildManifest([...files, "data/x.json"], (f) => f);
    expect(same.version).toBe(m.version);
    expect(changed.version).not.toBe(m.version);
    expect(dataOnly.version).toBe(m.version);
  });

  it("keys engines by content, so a rebuilt binary of the same size is replaced", () => {
    const dir = mkdtempSync(join(tmpdir(), "sw-hash-"));
    try {
      mkdirSync(join(dir, "engines", "daro"), { recursive: true });
      const rel = "engines/daro/daro_bg.wasm";
      writeFileSync(join(dir, rel), Buffer.from([0, 97, 115, 109, 1]));
      const before = buildManifest([rel], (f) => fileHash(dir, f));
      writeFileSync(join(dir, rel), Buffer.from([0, 97, 115, 109, 2]));
      const after = buildManifest([rel], (f) => fileHash(dir, f));
      expect(before.assets[rel]).toMatch(/^[0-9a-f]{12}$/);
      expect(after.assets[rel]).not.toBe(before.assets[rel]);
      expect(after.warm).toEqual([rel]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

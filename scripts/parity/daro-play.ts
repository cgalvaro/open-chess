// S-play in headless Chromium: opens /play/game?bot=<id>, plays as the human
// until the bot has answered from its engine (after its opening book), and
// checks every bot reply is legal and the page logged no console error. For
// the Daro rungs (pip, mara, theo) it also checks the worker fetched
// public/engines/daro/daro_bg.wasm, the Rust build of the engine.
//
//   npm run build && node scripts/parity/serve.mjs out 3400 &
//   npx tsx scripts/parity/daro-play.ts --base http://localhost:3400 --bot mara
//   npx tsx scripts/parity/daro-play.ts --base ... --bot sable --offline
//
// Options: --bot pip, --moves <n> (bot replies to wait for; default enough to
// pass the book), --book <plies> (the bot's opening book length; default
// from the ladder; at least one reply after it must come from the engine),
// --offline: visit the home page online once, wait until the service worker
// has cached the app shell and the warmed files (Daro's and Stockfish's
// binaries among them), then cut the network and play the game offline.
// A bot above the first rung is locked in a fresh browser: before opening its
// game the script stores two won ladder games against every bot below it (the
// ladderGames collection of the progress database, docs/STORAGE.md), in this
// headless profile only. Exit code 1 on any failure; prints a JSON summary.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { Chess } from "chess.js";

const args = process.argv.slice(2);
const flag = (name: string, fallback: string): string => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback;
};
const base = flag("base", "http://localhost:3400").replace(/\/$/, "");
const botId = flag("bot", "pip");
const offline = args.includes("--offline");
const BOOK_PLIES: Record<string, number> = {
  pip: 4,
  mara: 6,
  theo: 10,
  kasper: 12,
  sable: 14,
};
const DARO_BOTS = ["pip", "mara", "theo"];
const isDaro = DARO_BOTS.includes(botId);
const bookPlies = Number(flag("book", String(BOOK_PLIES[botId] ?? 4)));
// Replies at plies 2, 4, ... (or 1, 3, ...): three past the book.
const wantReplies = Number(
  flag("moves", String(Math.max(8, Math.ceil(bookPlies / 2) + 3)))
);
/** Files the service worker must hold before the offline game. */
const OFFLINE_FILES = [
  "engines/daro/daro_bg.wasm",
  "engines/stockfish-18/stockfish-18-lite-single.wasm",
];

/** Ladder bot ids in roster order, read from src/lib/bots/ladder.ts. */
const ladderIds = (): string[] =>
  [
    ...readFileSync(
      join(__dirname, "..", "..", "src", "lib", "bots", "ladder.ts"),
      "utf8"
    ).matchAll(/^ {4}id: "([a-z0-9-]+)",$/gm),
  ].map((m) => m[1]);

/** Two won games (a won match) against every bot below `botId`. */
const unlockRecords = (target: string) => {
  const ids = ladderIds();
  const below = ids.slice(0, Math.max(0, ids.indexOf(target)));
  const at = "2026-01-01T00:00:00.000Z";
  return below.flatMap((id, i) =>
    [0, 1].map((g) => ({
      collection: "ladderGames",
      id: `daro-play-${id}-${g}`,
      data: {
        v: 1,
        botId: id,
        botElo: 0,
        playerColor: g === 0 ? "white" : "black",
        result: "win",
        at: new Date(Date.parse(at) + (i * 2 + g) * 60_000).toISOString(),
      },
      updatedAt: at,
      deviceId: "daro-play",
    }))
  );
};

// The Playwright surface used here (Playwright is preinstalled globally).
interface Locator {
  click(): Promise<void>;
  innerText(): Promise<string>;
}
interface Page {
  goto(url: string, o?: { waitUntil?: string }): Promise<unknown>;
  locator(selector: string): Locator & { first(): Locator };
  evaluate<R>(fn: () => R): Promise<R>;
  evaluate<R, A>(fn: (arg: A) => R, arg: A): Promise<R>;
  on(event: string, cb: (arg: never) => void): void;
  addInitScript(script: string): Promise<void>;
  waitForTimeout(ms: number): Promise<void>;
}
interface Context {
  newPage(): Promise<Page>;
  on(event: string, cb: (arg: never) => void): void;
  setOffline(offline: boolean): Promise<void>;
}
interface Browser {
  newContext(o?: object): Promise<Context>;
  close(): Promise<void>;
}
const { chromium } = createRequire(__filename)("playwright") as {
  chromium: { launch(): Promise<Browser> };
};

// 1.e4 first (as the gate asks), then quiet developing moves.
const PREFERRED = [
  "e2e4",
  "g1f3",
  "b1c3",
  "d2d3",
  "c2c3",
  "h2h3",
  "a2a3",
  "g8f6",
  "b8c6",
  "d7d6",
  "c7c6",
  "h7h6",
  "a7a6",
];

const placementOf = (chess: Chess): string =>
  chess
    .board()
    .flat()
    .filter((p): p is NonNullable<typeof p> => p !== null)
    .map((p) => `${p.color}${p.type.toUpperCase()}@${p.square}`)
    .sort()
    .join(" ");

const main = async () => {
  const browser = await chromium.launch();
  const failures: string[] = [];
  const consoleErrors: string[] = [];
  const wasmRequests: string[] = [];
  const botMoves: { ply: number; uci: string }[] = [];
  let cached: string[] = [];
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
    });
    ctx.on("request", (req: { url(): string }) => {
      if (req.url().includes("daro_bg.wasm")) wasmRequests.push(req.url());
    });
    const page = await ctx.newPage();
    page.on("console", (msg: { type(): string; text(): string }) => {
      if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 300));
    });
    page.on("pageerror", (err: Error) =>
      consoleErrors.push(String(err.message).slice(0, 300))
    );
    page.on("request", (req: { url(): string }) => {
      if (req.url().includes("daro_bg.wasm")) wasmRequests.push(req.url());
    });
    const unlock = unlockRecords(botId);
    if (unlock.length > 0 || offline) {
      await page.goto(`${base}/`, { waitUntil: "networkidle" });
    }
    if (unlock.length > 0) {
      await page.evaluate(
        (records) =>
          new Promise<void>((resolve, reject) => {
            const open = indexedDB.open("chessdaro", 1);
            open.onupgradeneeded = () => {
              const db = open.result;
              const store = db.createObjectStore("records", {
                keyPath: ["collection", "id"],
              });
              store.createIndex("byCollection", "collection");
              db.createObjectStore("meta", { keyPath: "key" });
            };
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
              const tx = open.result.transaction("records", "readwrite");
              for (const r of records) tx.objectStore("records").put(r);
              tx.oncomplete = () => {
                open.result.close();
                resolve();
              };
              tx.onerror = () => reject(tx.error);
            };
          }),
        unlock
      );
    }
    if (offline) {
      // The first visit registers the worker, which precaches the shell and,
      // once active, fetches the warmed files (scripts/sw-template.js).
      for (let t = 0; t < 240; t++) {
        cached = await page.evaluate(async (files: string[]) => {
          if (!("serviceWorker" in navigator)) return [];
          const reg = await navigator.serviceWorker.getRegistration();
          if (!reg?.active) return [];
          reg.active.postMessage({ type: "warm" });
          const out: string[] = [];
          for (const name of await caches.keys()) {
            const cache = await caches.open(name);
            for (const req of await cache.keys()) {
              const f = files.find((x) =>
                new URL(req.url).pathname.endsWith(x)
              );
              if (f) out.push(f);
            }
          }
          return [...new Set(out)];
        }, OFFLINE_FILES);
        if (cached.length === OFFLINE_FILES.length) break;
        await page.waitForTimeout(500);
      }
      if (cached.length !== OFFLINE_FILES.length) {
        failures.push(
          `not cached after the first visit: ${OFFLINE_FILES.filter((f) => !cached.includes(f)).join(", ")}`
        );
      }
      await ctx.setOffline(true);
    }
    await page.goto(`${base}/play/game?bot=${botId}`, {
      waitUntil: offline ? "load" : "networkidle",
    });
    await page.waitForTimeout(1500);

    const domPlacement = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll("[data-piece]"))
          .map(
            (e) =>
              `${e.getAttribute("data-piece")}@${e.closest("[data-square]")?.getAttribute("data-square")}`
          )
          .sort()
          .join(" ")
      );
    const sq = (s: string) =>
      page.locator(`[data-square-color][data-square="${s}"]`);
    const panel = await page
      .locator("[aria-label='Game panel']")
      .first()
      .innerText()
      .catch(() => "");
    const human = /You play Black/.test(panel) ? "b" : "w";

    const chess = new Chess();
    let replies = 0;
    let idle = 0;
    while (replies < wantReplies && !chess.isGameOver() && idle < 40) {
      if (chess.turn() === human) {
        const legal = chess
          .moves({ verbose: true })
          .map((m) => m.from + m.to + (m.promotion ?? ""));
        const uci = PREFERRED.find((m) => legal.includes(m)) ?? legal[0];
        await sq(uci.slice(0, 2)).click();
        await sq(uci.slice(2, 4)).click();
        chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci[4],
        });
        // The board shows the move, or already the bot's answer too.
        const mine = placementOf(chess);
        const answers = new Set(
          chess.moves({ verbose: true }).map((m) => {
            const probe = new Chess(chess.fen());
            probe.move(m.san);
            return placementOf(probe);
          })
        );
        let taken = false;
        for (let t = 0; t < 20 && !taken; t++) {
          await page.waitForTimeout(250);
          const now = await domPlacement();
          taken = now === mine || answers.has(now);
        }
        if (!taken) {
          failures.push(`the board did not take ${uci}`);
          break;
        }
        continue;
      }
      // Bot to move: wait until the board shows one legal reply.
      const fen = chess.fen();
      const before = placementOf(chess);
      let found: string | null = null;
      for (let t = 0; t < 30 && !found; t++) {
        await page.waitForTimeout(500);
        const now = await domPlacement();
        if (now === before) continue;
        for (const m of chess.moves({ verbose: true })) {
          const probe = new Chess(fen);
          probe.move(m.san);
          if (placementOf(probe) === now) {
            found = m.from + m.to + (m.promotion ?? "");
            break;
          }
        }
        if (!found) {
          failures.push(
            `the bot made a move that is not legal in ${fen}: board ${now}`
          );
          break;
        }
      }
      if (!found) {
        if (!failures.length)
          failures.push(`no bot reply within 15 s in ${fen}`);
        break;
      }
      chess.move({
        from: found.slice(0, 2),
        to: found.slice(2, 4),
        promotion: found[4],
      });
      botMoves.push({ ply: chess.history().length, uci: found });
      replies++;
      idle = 0;
    }

    // Book moves stop after bookMaxPly: replies that end after it come from
    // the engine (or are forced, which is the same move).
    const engineMoves = botMoves.filter((m) => m.ply > bookPlies);
    if (engineMoves.length === 0) failures.push("no engine move to check");
    if (consoleErrors.length > 0) failures.push("console errors");
    if (isDaro && !offline && wasmRequests.length === 0) {
      failures.push("daro_bg.wasm was never requested");
    }
    const summary = {
      base,
      bot: botId,
      offline,
      cachedBeforeOffline: offline ? cached : undefined,
      human,
      pgnMoves: chess.history(),
      botMoves,
      engineMoves: engineMoves.length,
      wasmRequests: [...new Set(wasmRequests)],
      consoleErrors,
      failures,
      ok: failures.length === 0,
    };
    console.log(JSON.stringify(summary, null, 1));
    if (!summary.ok) process.exitCode = 1;
  } finally {
    await browser.close();
  }
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

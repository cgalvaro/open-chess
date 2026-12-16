#!/usr/bin/env node
// UI parity scenarios (FX-UI): drive the served static build in headless
// Chrome, save DOM-observable results and screenshots, and diff them against
// the baseline recorded from the current app.
//
//   npm run parity:ui -- <scenario|all> --base http://127.0.0.1:3400 [--update] [--tag root|sub]
//
//   scenarios: routes, offline, board, analysis, import, play, wasmreview
//   (wasmreview is FX-WASM-REVIEW, recorded with --update; it is not part of `all`)
//   --base URL    where the build is served, with its base path ("/" or "/sub")
//   --update      write the baseline (parity/ui/baseline/<tag>/) instead of diffing
//   --tag NAME    baseline set; default "root" (use "sub" for a build served under /sub)
//   --games N     analysis: how many of the six tree fixtures to review (default 6, as the A9 gate asks)
//   --threshold   allowed share of differing pixels per screenshot (default 0.005)
//
// Builds nothing: it expects an up-to-date `npm run build`. Serve out/ with
//   node scripts/parity/serve.mjs out 3400            (base path "/")
//   NEXT_PUBLIC_BASE_PATH=/sub npm run build, then
//   node scripts/parity/serve.mjs out 3401 --prefix /sub   (base "/sub")
// Results of a run go to parity/ui/run/<tag>/ (not committed).
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = (() => {
  try {
    return require("playwright");
  } catch {
    return require("playwright-core");
  }
})();

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const flag = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] !== undefined && !args[i + 1].startsWith("--") ? args[i + 1] : d;
};
const scenarioArgs = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--") && !["--update"].includes(args[i - 1])));
const BASE = flag("base", "http://127.0.0.1:3400").replace(/\/$/, "");
const TAG = flag("tag", BASE.match(/^https?:\/\/[^/]+(\/.+)$/) ? "sub" : "root");
const UPDATE = args.includes("--update");
const THRESHOLD = Number(flag("threshold", "0.005"));
const GAMES = Number(flag("games", "6"));
const BASELINE = join(root, "parity/ui/baseline", TAG);
const RUN = join(root, "parity/ui/run", TAG);
const OUT = UPDATE ? BASELINE : RUN;
const SIZES = [390, 1440];
const MODES = ["light", "dark"];
const FIXTURES = join(root, "parity/fixtures");
const http = (f) => readFileSync(join(FIXTURES, "http", f), "utf8");

const url = (path) => `${BASE}${path}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();

// ---- page helpers --------------------------------------------------------

const newContext = async (browser, { width = 1440, blockEngine = false, offline = false } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, serviceWorkers: "allow" });
  const errors = [];
  const failed = [];
  ctx.on("page", (p) => {
    p.on("console", (m) => m.type() === "error" && errors.push(clean(m.text()).slice(0, 200)));
    p.on("pageerror", (e) => errors.push(`pageerror: ${clean(e.message).slice(0, 200)}`));
    p.on("response", (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url().replace(BASE, "")}`));
  });
  // Blocks the analysis engine (Stockfish); Daro's WebAssembly build stays
  // reachable, since the Daro bots need it to answer (B1f).
  if (blockEngine) await ctx.route(/\/engines\/(?!daro\/)/, (r) => r.abort());
  if (offline) await ctx.setOffline(true);
  return { ctx, errors, failed };
};

const setMode = async (page, mode) => {
  for (let i = 0; i < 3; i++) {
    const cur = await page.evaluate(() => document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
    if (cur === mode) return cur;
    await page.getByRole("button", { name: "Switch between light and dark mode" }).first().click();
    await sleep(150);
  }
  return page.evaluate(() => document.documentElement.getAttribute("data-theme"));
};

/** Screenshots of the current route at both widths and modes. */
const shoot = async (browser, name, path, saved, { blockEngine = true, prepare } = {}) => {
  const shots = [];
  for (const width of SIZES) {
    const { ctx } = await newContext(browser, { width, blockEngine });
    const page = await ctx.newPage();
    await page.goto(url(path), { waitUntil: "networkidle" });
    for (const mode of MODES) {
      const got = await setMode(page, mode);
      if (prepare) await prepare(page);
      await page.addStyleTag({ content: "*{caret-color:transparent!important;animation:none!important;transition:none!important}" });
      await sleep(250);
      const file = `${name}-${width}-${mode}.png`;
      mkdirSync(join(OUT, "screens"), { recursive: true });
      const buf = await page.screenshot({ path: join(OUT, "screens", file), fullPage: false });
      shots.push({ file, width, mode, appliedMode: got, bytes: buf.length });
    }
    await ctx.close();
  }
  saved.push(...shots);
  return shots.map((s) => ({ file: s.file, appliedMode: s.appliedMode }));
};

const placement = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-piece]")]
      .map((e) => `${e.getAttribute("data-piece")}@${e.closest("[data-square]")?.getAttribute("data-square")}`)
      .sort()
      .join(" ")
  );
const sq = (page, s) => page.locator(`[data-square-color][data-square="${s}"]`);
const clickMove = async (page, from, to) => {
  await sq(page, from).click();
  await sq(page, to).click();
  await sleep(500); // the piece animation runs 200 ms
};
const dragMove = async (page, from, to) => {
  const a = await sq(page, from).boundingBox();
  const b = await sq(page, to).boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
  await sleep(500);
};
const moveLabels = (page) =>
  page.evaluate(() => [...document.querySelectorAll("button[aria-label]")].map((e) => e.getAttribute("aria-label")).filter((l) => /^\d+\.(\.\.)? /.test(l)));
const guard = async (fn) => {
  try {
    return await fn();
  } catch (e) {
    return { error: clean(String(e.message)).slice(0, 240) };
  }
};
const localKeys = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));

// ---- scenarios -------------------------------------------------------------

const ROUTES = ["/", "/play", "/puzzles", "/learn", "/analysis", "/explorer", "/games", "/settings", "/dev/ui", "/dev/board"];

const scenarios = {
  // Every route loads without console errors; layout screenshots.
  async routes(browser, saved) {
    const results = {};
    const { ctx, errors, failed } = await newContext(browser, { blockEngine: false });
    const page = await ctx.newPage();
    for (const path of ROUTES) {
      errors.length = 0;
      failed.length = 0;
      const res = await guard(async () => {
        const r = await page.goto(url(path), { waitUntil: "networkidle" });
        await sleep(300);
        return {
          status: r.status(),
          title: await page.title(),
          h1: clean(await page.locator("h1").first().textContent({ timeout: 3000 }).catch(() => "")),
          mainLinks: await page.evaluate(() => [...document.querySelectorAll("nav a[href]")].map((a) => a.getAttribute("href")).filter((v, i, a) => a.indexOf(v) === i)),
          bodyHasText: (await page.evaluate(() => document.body.innerText.length)) > 40,
        };
      });
      // engine requests that fail are not route errors; filter the noise of aborted media
      results[path] = { ...res, consoleErrors: [...errors], failedRequests: failed.filter((f) => !f.includes("/engines/")) };
    }
    const missing = await page.goto(url("/this-route-does-not-exist"), { waitUntil: "load" }).then((r) => r.status());
    results["/this-route-does-not-exist"] = { status: missing };
    await ctx.close();
    const screens = {};
    // /puzzles draws a different random puzzle on every visit: its content is
    // hidden so that only the shell and layout are compared.
    const hideMain = (page) => page.addStyleTag({ content: "main{visibility:hidden!important}" });
    for (const path of ROUTES.filter((p) => p !== "/dev/board")) {
      screens[path] = await shoot(browser, `routes${path.replace(/\//g, "_") || "_home"}`, path, saved, { prepare: path === "/puzzles" ? hideMain : undefined });
    }
    return { results, screens };
  },

  // After one online visit every route also loads with the network off.
  async offline(browser) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "allow" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(clean(e.message).slice(0, 160)));
    await page.goto(url("/"), { waitUntil: "networkidle" });
    const sw = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return "unsupported";
      const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 20000))]);
      return reg ? "active" : "not ready";
    });
    // First online pass over the routes so their data is fetched once.
    const paths = ["/", "/play", "/puzzles", "/learn", "/analysis", "/explorer", "/games", "/settings"];
    for (const p of paths) await page.goto(url(p), { waitUntil: "networkidle" }).catch(() => undefined);
    await sleep(2500);
    await ctx.setOffline(true);
    const results = {};
    for (const p of paths) {
      errors.length = 0;
      results[p] = await guard(async () => {
        const r = await page.goto(url(p), { waitUntil: "load", timeout: 20000 });
        await sleep(500);
        return { status: r?.status() ?? null, h1: clean(await page.locator("h1").first().textContent({ timeout: 4000 }).catch(() => "")), pageErrors: [...errors] };
      });
    }
    await ctx.close();
    return { serviceWorker: sw, results };
  },

  // Board interactions on the analysis board.
  async board(browser, saved) {
    const { ctx, errors } = await newContext(browser, { blockEngine: true });
    const page = await ctx.newPage();
    const out = {};
    const open = async (fen) => {
      await page.goto(url(fen ? `/analysis?fen=${encodeURIComponent(fen)}` : "/analysis"), { waitUntil: "networkidle" });
      await sleep(200);
    };
    out.start = await guard(async () => { await open(); return { placement: (await placement(page)).split(" ").length }; });
    out.click = await guard(async () => { await open(); await clickMove(page, "e2", "e4"); await clickMove(page, "e7", "e5"); return { placement: await placement(page), moves: await moveLabels(page) }; });
    out.drag = await guard(async () => { await open(); await dragMove(page, "d2", "d4"); await dragMove(page, "d7", "d5"); return { placement: await placement(page), moves: await moveLabels(page) }; });
    out.illegal = await guard(async () => { await open(); await clickMove(page, "e2", "e5"); return { placement: (await placement(page)).includes("wP@e2"), moves: await moveLabels(page) }; });
    out.captureAndVariation = await guard(async () => {
      await open();
      for (const [a, b] of [["e2", "e4"], ["d7", "d5"], ["e4", "d5"]]) await clickMove(page, a, b);
      await page.getByRole("button", { name: "Previous move" }).click();
      await clickMove(page, "g1", "f3"); // a different move: a variation
      return { moves: await moveLabels(page), placement: await placement(page) };
    });
    out.castling = {};
    for (const [name, fen, from, to] of [["white-kingside", "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "e1", "g1"], ["white-queenside", "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "e1", "c1"], ["black-kingside", "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1", "e8", "g8"], ["black-queenside", "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1", "e8", "c8"]]) {
      out.castling[name] = await guard(async () => { await open(fen); await clickMove(page, from, to); return { moves: await moveLabels(page), placement: await placement(page) }; });
    }
    out.enPassant = await guard(async () => { await open("rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3"); await clickMove(page, "e5", "f6"); return { moves: await moveLabels(page), placement: await placement(page) }; });
    out.promotion = {};
    for (const [piece, how] of [["queen", "click"], ["rook", "click"], ["bishop", "drag"], ["knight", "drag"]]) {
      out.promotion[`${piece}-${how}`] = await guard(async () => {
        await open("8/P6k/8/8/8/8/8/K7 w - - 0 1");
        if (how === "click") await clickMove(page, "a7", "a8");
        else await dragMove(page, "a7", "a8");
        await sleep(300);
        const options = await page.evaluate(() => [...document.querySelectorAll("[data-piece], [role=dialog] *, [role=menu] *")].map((e) => e.getAttribute("data-piece") || e.getAttribute("aria-label") || "").filter(Boolean).filter((v, i, a) => a.indexOf(v) === i && /^[wb][QRBN]$|queen|rook|bishop|knight/i.test(v)));
        const candidate = page.locator(`[aria-label*="${piece}" i], [data-piece="w${{ queen: "Q", rook: "R", bishop: "B", knight: "N" }[piece]}"]`).last();
        await candidate.click({ timeout: 3000 });
        await sleep(200);
        return { options, moves: await moveLabels(page), placement: await placement(page) };
      });
    }
    out.flip = await guard(async () => {
      await open();
      const before = await sq(page, "a1").boundingBox();
      await page.getByRole("button", { name: "Flip board" }).click();
      await sleep(200);
      const after = await sq(page, "a1").boundingBox();
      return { a1MovedToTop: after.y < before.y, a1MovedRight: after.x > before.x };
    });
    out.userArrow = await guard(async () => {
      await open();
      const a = await sq(page, "e2").boundingBox();
      const b = await sq(page, "e4").boundingBox();
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down({ button: "right" });
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
      await page.mouse.up({ button: "right" });
      await sleep(150);
      return { arrows: await page.locator("svg line, svg polygon, svg path[marker-end]").count() > 0 };
    });
    out.rightClickHighlight = await guard(async () => {
      await open();
      await sq(page, "d4").click({ button: "right" });
      await sleep(120);
      return { bg: await sq(page, "d4").evaluate((e) => getComputedStyle(e.firstElementChild).backgroundColor !== "rgba(0, 0, 0, 0)" || e.firstElementChild.innerHTML.includes("background")) };
    });
    out.consoleErrors = [...errors];
    await ctx.close();
    out.screens = {
      start: await shoot(browser, "board-start", "/analysis", saved),
      midgame: await shoot(browser, "board-promotion-position", "/analysis?fen=8/P6k/8/8/8/8/8/K7%20w%20-%20-%200%201", saved),
    };
    return out;
  },

  // Review a pasted game with the default engine, walk it, save it, reopen it.
  async analysis(browser, saved) {
    const names = ["lichess-export", "black-to-move", "opera-annotated", "promotions-castling", "saavedra", "deep-nested"].slice(0, GAMES);
    const results = {};
    for (const name of names) {
      const { ctx, errors } = await newContext(browser, { blockEngine: false });
      const page = await ctx.newPage();
      page.setDefaultTimeout(15000);
      // One worker, so the review does not depend on how positions are shared
      // between workers (the evals then repeat from run to run).
      await ctx.addInitScript(() => localStorage.setItem("engineWorkersNb", "1"));
      results[name] = await guard(async () => {
        const pgn = readFileSync(join(root, "src/lib/tree/fixtures", `${name}.pgn`), "utf8");
        await page.goto(url("/analysis"), { waitUntil: "networkidle" });
        await page.getByRole("button", { name: "Load a game" }).click();
        await page.getByRole("button", { name: "PGN", exact: true }).click();
        await page.getByLabel("PGN text").fill(pgn);
        await page.getByRole("button", { name: "Load game" }).click();
        // The review starts by itself and ends when its progress text goes.
        await page.getByText("Reviewing the game").first().waitFor({ state: "visible", timeout: 20000 }).catch(() => undefined);
        await page.getByText("Reviewing the game").first().waitFor({ state: "hidden", timeout: 240000 });
        await sleep(500);
        const moves = await moveLabels(page);
        const summary = clean(await page.locator("main").innerText().catch(() => page.locator("body").innerText()));
        const pick = (re) => summary.match(re)?.[0] ?? null;
        const result = {
          header: clean(await page.locator("h1").first().textContent()),
          moves,
          accuracyTexts: [...summary.matchAll(/\b\d{1,3}(?:\.\d)?\s?%/g)].map((m) => m[0]).slice(0, 8),
          ratingTexts: [...summary.matchAll(/\b[12]?\d{3}\b/g)].map((m) => m[0]).slice(0, 12),
          verdictWords: ["Blunder", "Mistake", "Inaccuracy", "Best", "Excellent", "Brilliant", "Book"].filter((w) => summary.includes(w)),
          sample: pick(/Mistake\.[^.]*\./),
        };
        // Walk every move with the Next button: pieces on the board per position.
        const first = page.getByRole("button", { name: "First position" });
        if (await first.isEnabled()) await first.click();
        const next = page.getByRole("button", { name: "Next move" });
        const walk = [];
        for (let i = 0; i < 90; i++) {
          walk.push((await placement(page)).split(" ").length);
          if (await next.isDisabled()) break;
          await next.click();
          await sleep(320); // wait out the piece animation
        }
        result.walkPieces = walk;
        result.evalComments = [...summary.matchAll(/\([+-]?\d+\.\d+ → [+-]?\d+\.\d+\) \w+\./g)].map((m) => m[0]);
        // A variation, then save.
        if (await first.isEnabled()) await first.click();
        await sleep(500);
        await clickMove(page, "d2", "d4").catch(() => undefined);
        if (!(await moveLabels(page)).some((l) => /variation/.test(l) && /d4/.test(l))) await clickMove(page, "d2", "d4").catch(() => undefined);
        result.afterVariation = await moveLabels(page);
        const save = page.getByRole("button", { name: /save/i }).first();
        result.saveFound = (await save.count()) > 0;
        if (result.saveFound) {
          await save.click();
          await sleep(800);
          await page.goto(url("/games"), { waitUntil: "networkidle" });
          await sleep(1200);
          result.games = clean(await page.locator("[role=table]").first().innerText().catch(() => ""));
          const link = page.locator("a[href*='gameId']").first();
          if ((await link.count()) > 0) {
            await link.click();
            await page.waitForLoadState("networkidle");
            await sleep(800);
            result.reopened = { moves: await moveLabels(page), url: page.url().replace(BASE, "") };
          }
        }
        return result;
      });
      results[name].consoleErrors = errors.filter((e) => !/engine/i.test(e));
      await ctx.close();
    }
    return results;
  },

  // FX-WASM-REVIEW: the review of six FX-GAMES games produced by the app in
  // headless Chrome (Stockfish 18 lite, 1 worker, depth 12, MultiPV 3), read
  // back from the saved game in IndexedDB. A6's live gate compares a run with
  // this recording exactly. Needs the app's own engine; run it on an idle machine.
  async wasmreview(browser) {
    const ids = ["tree-opera-annotated", "tree-lichess-export", "tree-black-to-move", "chesscom-style-01", "daro-600-s1", "daro-2000-s1"];
    const games = JSON.parse(readFileSync(join(FIXTURES, "games.json"), "utf8")).games.filter((g) => ids.includes(g.id));
    const out = {};
    for (const g of games) {
      const { ctx } = await newContext(browser, { blockEngine: false });
      await ctx.addInitScript(() => {
        localStorage.setItem("engineWorkersNb", "1");
        localStorage.setItem("engine-depth", "12");
        localStorage.setItem("engine-multi-pv", "3");
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(20000);
      out[g.id] = await guard(async () => {
        await page.goto(url("/analysis"), { waitUntil: "networkidle" });
        await page.getByRole("button", { name: "Load a game" }).click();
        await page.getByRole("button", { name: "PGN", exact: true }).click();
        await page.getByLabel("PGN text").fill(g.pgn);
        await page.getByRole("button", { name: "Load game" }).click();
        await page.getByText("Reviewing the game").first().waitFor({ state: "visible", timeout: 20000 }).catch(() => undefined);
        await page.getByText("Reviewing the game").first().waitFor({ state: "hidden", timeout: 300000 });
        await sleep(500);
        await page.getByRole("button", { name: /save/i }).first().click();
        await sleep(1000);
        const stored = await page.evaluate(
          () =>
            new Promise((resolve, reject) => {
              const open = indexedDB.open("games");
              open.onerror = () => reject(open.error);
              open.onsuccess = () => {
                const all = open.result.transaction("games").objectStore("games").getAll();
                all.onsuccess = () => resolve(all.result);
                all.onerror = () => reject(all.error);
              };
            })
        );
        const rec = stored[0];
        if (!rec?.eval) throw new Error("no review stored");
        const evaluation = { ...rec.eval, settings: { ...rec.eval.settings, date: "<date>" } };
        return { moves: g.uci.length, positions: evaluation.positions.length, eval: evaluation };
      });
      await ctx.close();
    }
    return out;
  },

  // Import with the network routed to FX-HTTP: search, list, pick, load.
  async import(browser) {
    const { ctx, errors } = await newContext(browser, { blockEngine: true });
    const requests = [];
    await ctx.route(/api\.chess\.com|lichess\.org\/(api|game)/, (route) => {
      const u = route.request().url();
      requests.push(u);
      const m = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body });
      if (u.includes("api.chess.com") && /games\/\d{4}\/\d{2}$/.test(u)) {
        const routes = JSON.parse(http("chesscom-routes.json")).routes;
        const hit = Object.entries(routes).find(([k]) => k.endsWith(u.split("/games/")[1]));
        return m(JSON.stringify(hit ? hit[1].body : {}));
      }
      if (u.includes("api.chess.com")) return m(http("chesscom-avatar.json"));
      if (u.includes("/games/user/")) return route.fulfill({ status: 200, contentType: "application/x-ndjson", headers: { "access-control-allow-origin": "*" }, body: http("lichess-games-user.ndjson") });
      if (u.includes("/game/export/")) return m(http("lichess-game-export.json"));
      return m(http("lichess-cloud-eval-notfound.json"), 404);
    });
    await ctx.addInitScript(() => {
      const Real = Date;
      const fixed = Real.parse("2026-12-16T10:00:00Z");
      globalThis.Date = class extends Real {
        constructor(...a) {
          if (a.length) super(...a);
          else super(fixed);
        }
        static now() {
          return fixed;
        }
      };
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const out = {};
    await page.goto(url("/analysis"), { waitUntil: "networkidle" });
    out.chesscom = await guard(async () => {
      await page.getByRole("button", { name: "Load a game" }).click();
      await page.getByRole("button", { name: "Chess.com", exact: true }).click();
      const input = page.getByLabel(/chess\.com username/i).first();
      await input.fill("casey_rook");
      await input.press("Enter");
      await sleep(1200);
      const dialog = clean(await page.locator("[role=dialog]").innerText());
      const items = await page.locator("[role=dialog] button, [role=dialog] [role=option], [role=dialog] li").allInnerTexts();
      return { dialogText: dialog.slice(0, 600), items: items.map(clean).filter(Boolean).slice(0, 12) };
    });
    out.lichess = await guard(async () => {
      await page.getByRole("button", { name: "Lichess", exact: true }).click();
      const input = page.getByLabel(/lichess username/i).first();
      await input.fill("casey_rook");
      await input.press("Enter");
      await sleep(1200);
      return { dialogText: clean(await page.locator("[role=dialog]").innerText()).slice(0, 600) };
    });
    out.picked = await guard(async () => {
      await page.getByText("Lila_Fianchetto").first().click();
      await sleep(1200);
      return { header: clean(await page.locator("h1").first().textContent()), moves: await moveLabels(page), dialogClosed: (await page.locator("[role=dialog]").count()) === 0 };
    });
    // Stored keys that hold usernames or import choices (device ids and
    // timestamps are volatile and left out).
    out.storedKeys = await guard(async () => Object.fromEntries(Object.entries(await localKeys(page)).filter(([k, v]) => !/device-id|persist|seen/.test(k) && !/^\d{4}-\d\d-\d\dT/.test(v))));
    out.requests = requests.map((r) => r.replace(/until=\d+/, "until=T"));
    out.consoleErrors = errors.filter((e) => !/engine/i.test(e));
    await ctx.close();
    return out;
  },

  // A ladder game against the first bot: start, move, bot answers, resume.
  async play(browser, saved) {
    const { ctx, errors } = await newContext(browser, { blockEngine: true });
    const page = await ctx.newPage();
    const out = {};
    out.ladder = await guard(async () => {
      await page.goto(url("/play"), { waitUntil: "networkidle" });
      const h1 = clean(await page.locator("h1").first().textContent());
      const bots = await page.locator("a[aria-label*='up next' i], a[href*='/play/game']").evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") || e.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60)));
      return { h1, bots };
    });
    out.game = await guard(async () => {
      await page.locator("a[href*='/play/game']").first().click();
      await page.waitForLoadState("networkidle");
      await sleep(800);
      const panel = async () => clean(await page.locator("[aria-label='Game panel']").innerText());
      const first = await panel();
      const white = await sq(page, "e2").evaluate((e) => !!e.querySelector("[data-piece='wP']")).catch(() => false);
      if (white) await clickMove(page, "e2", "e4");
      await sleep(6000); // the bot answers after its thinking time
      const during = await panel();
      const before = await placement(page);
      const blackMoved = before !== (await placement(page)).replace(/wP@e4/, "wP@e2") && /b[NP]@[a-h][3-6]/.test(before);
      await page.reload({ waitUntil: "networkidle" });
      await sleep(1200);
      const after = await placement(page);
      const san = during.match(/Moves 1 move 1 (\S+)(?: (\S+))?/);
      return {
        header: first.match(/^\S+ \d+/)?.[0] ?? null,
        match: first.match(/Ladder match \d+, game \d+\./)?.[0] ?? null,
        youPlay: first.match(/You play (White|Black)/)?.[1] ?? null,
        playerWhite: white,
        firstMoveText: san?.[1] ?? null,
        botAnswered: !!san?.[2] && blackMoved,
        pieces: before.split(" ").length,
        resumedSamePosition: before === after,
        hasResign: during.includes("Resign"),
      };
    });
    out.consoleErrors = errors;
    await ctx.close();
    out.screens = { ladder: await shoot(browser, "play-ladder", "/play", saved) };
    return out;
  },
};

// ---- pixel diff --------------------------------------------------------------

const diffImages = async (browser, aBuf, bBuf) => {
  const page = await browser.newPage();
  try {
    return await page.evaluate(async ([a, b]) => {
      const load = async (b64) => {
        const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
        const bmp = await createImageBitmap(blob);
        const c = new OffscreenCanvas(bmp.width, bmp.height);
        const ctx = c.getContext("2d");
        ctx.drawImage(bmp, 0, 0);
        return { w: bmp.width, h: bmp.height, d: ctx.getImageData(0, 0, bmp.width, bmp.height).data };
      };
      const [x, y] = await Promise.all([load(a), load(b)]);
      if (x.w !== y.w || x.h !== y.h) return { sizeDiffers: true, ratio: 1 };
      let n = 0;
      for (let i = 0; i < x.d.length; i += 4) {
        if (Math.abs(x.d[i] - y.d[i]) + Math.abs(x.d[i + 1] - y.d[i + 1]) + Math.abs(x.d[i + 2] - y.d[i + 2]) > 48) n++;
      }
      return { sizeDiffers: false, ratio: n / (x.w * x.h) };
    }, [aBuf.toString("base64"), bBuf.toString("base64")]);
  } finally {
    await page.close();
  }
};

// Volatile values (timings, ids) are not compared: they are replaced by a marker.
const stable = (v) => JSON.parse(JSON.stringify(v, (_, x) => (typeof x === "string" ? x.replace(/\b\d{10,}\b/g, "<n>") : x)));

const main = async () => {
  const wanted = scenarioArgs.includes("all") || scenarioArgs.length === 0 ? Object.keys(scenarios).filter((n) => n !== "wasmreview") : scenarioArgs;
  for (const w of wanted) if (!scenarios[w]) throw new Error(`unknown scenario ${w} (have ${Object.keys(scenarios).join(", ")})`);
  const browser = await chromium.launch();
  let failures = 0;
  mkdirSync(OUT, { recursive: true });
  for (const name of wanted) {
    const t = Date.now();
    const saved = [];
    const data = stable(await scenarios[name](browser, saved));
    writeFileSync(join(OUT, `${name}.json`), JSON.stringify({ scenario: name, base: BASE, tag: TAG, data }, null, 1) + "\n");
    const lines = [`${name}: ${((Date.now() - t) / 1000).toFixed(0)} s, ${saved.length} screenshots`];
    if (!UPDATE) {
      const basePath = join(BASELINE, `${name}.json`);
      if (!existsSync(basePath)) {
        lines.push("  no baseline: run with --update first");
        failures++;
      } else {
        const base = JSON.parse(readFileSync(basePath, "utf8")).data;
        const same = JSON.stringify(base) === JSON.stringify(data);
        lines.push(`  DOM results: ${same ? "equal" : "DIFFERENT (compare parity/ui/baseline vs parity/ui/run)"}`);
        if (!same) failures++;
        for (const s of saved) {
          const bp = join(BASELINE, "screens", s.file);
          if (!existsSync(bp)) {
            lines.push(`  ${s.file}: no baseline`);
            failures++;
            continue;
          }
          const d = await diffImages(browser, readFileSync(bp), readFileSync(join(OUT, "screens", s.file)));
          const ok = !d.sizeDiffers && d.ratio <= THRESHOLD;
          if (!ok) failures++;
          lines.push(`  ${s.file}: ${d.sizeDiffers ? "size differs" : (d.ratio * 100).toFixed(2) + " % differ"}${ok ? "" : "  <-- over threshold"}`);
        }
      }
    }
    console.log(lines.join("\n"));
  }
  await browser.close();
  process.exit(failures ? 1 : 0);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

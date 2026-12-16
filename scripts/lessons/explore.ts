// Authoring helper: plays a SAN move list and prints, for every move, its
// engine score and the engine's top moves. Writes nothing.
//
//   STOCKFISH_PATH=... npx tsx scripts/lessons/explore.ts "e4 e5 Nf3 Nc6 Bc4 Nd4" [--try "Nxe5,Nxd4"] [--depth 18] [--fen FEN]
//
// --try scores extra candidate moves in the final position.
import { Chess } from "chess.js";
import { Stockfish, formatCp } from "./stockfish";
import { CachedEngine, DEFAULT_CACHE_FILE } from "./engine-cache";
import { basename, join } from "node:path";

const args = process.argv.slice(2);
const opt = (n: string) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const moves = (args[0] ?? "").split(/\s+/).filter(Boolean);
const depth = Number(opt("--depth") ?? 18);
const tries = (opt("--try") ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const fen = opt("--fen");

async function main() {
  const path = process.env.STOCKFISH_PATH;
  if (!path) throw new Error("Set STOCKFISH_PATH");
  const sf = new Stockfish(path);
  const threads = Number(opt("--threads") ?? 2);
  await sf.init({ Threads: threads, Hash: 128 });
  const engine = new CachedEngine(
    sf,
    join(__dirname, "..", "..", DEFAULT_CACHE_FILE),
    `${basename(path)}:t${threads}`
  );
  const chess = new Chess(fen);
  const san = (f: string, uci: string) => {
    const c = new Chess(f);
    return c.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    }).san;
  };
  const report = async (label: string, f: string, cands: string[]) => {
    const main = await engine.search(f, depth, { multiPv: 3 });
    const top = main.lines
      .map((l) => `${san(f, l.pv[0])} ${formatCp(l.cp)}`)
      .join(", ");
    const parts: string[] = [];
    for (const c of cands) {
      const m = new Chess(f).move(c);
      const uci = `${m.from}${m.to}${m.promotion ?? ""}`;
      const hit = main.lines.find((l) => l.pv[0] === uci);
      const cp = hit
        ? hit.cp
        : (await engine.search(f, depth, { searchmoves: [uci] })).lines[0]?.cp;
      const best = main.lines[0]?.cp ?? 0;
      parts.push(
        `${m.san} ${formatCp(cp ?? 0)} (loss ${Math.max(0, best - (cp ?? 0))})`
      );
    }
    const pv = main.lines[0]?.pv.slice(0, 8) ?? [];
    const pvChess = new Chess(f);
    const pvSan = pv.map(
      (u) =>
        pvChess.move({
          from: u.slice(0, 2),
          to: u.slice(2, 4),
          promotion: u[4],
        }).san
    );
    console.log(
      `${label}: ${parts.join("; ")} | top: ${top} | pv: ${pvSan.join(" ")}`
    );
  };
  for (const m of moves) {
    const f = chess.fen();
    const n = `${chess.moveNumber()}${chess.turn() === "w" ? "." : "..."}`;
    await report(`${n}${m}`, f, [m]);
    chess.move(m);
  }
  if (tries.length) await report("final", chess.fen(), tries);
  else await report("final", chess.fen(), []);
  console.log(`FEN ${chess.fen()}`);
  engine.save();
  sf.quit();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

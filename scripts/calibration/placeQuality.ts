// Reads daroQuality.ts outputs and places each level on the chess.com rapid
// scale: for each player of each game, the average centipawn loss over the
// moves played from positions within 10 pawns (|eval| < 1000, mate counted as
// 1000), read as 3100 x e^(-K x loss), then the median over players. K was
// fitted the same way on 154 rated players of 79 chess.com rapid games
// (docs/BOTS.md, "Chess.com scale"). The 95% interval is a bootstrap over
// players (seeded).
//
//   npx tsx scripts/calibration/placeQuality.ts parity/c-elo/*/*.json
import { readFileSync } from "node:fs";
import { createRng } from "@/lib/rng";

const K = 0.0179;
const CAP = 1000;

type Eval = { cp?: number; mate?: number };
const score = (e: Eval) =>
  e.cp !== undefined
    ? Math.max(-CAP, Math.min(CAP, e.cp))
    : (e.mate ?? 0) > 0
      ? CAP
      : -CAP;

const playableLoss = (evals: Eval[]): number[] => {
  const s = evals.map(score);
  const loss: [number[], number[]] = [[], []];
  for (let i = 0; i + 1 < s.length; i++) {
    if (Math.abs(s[i]) >= CAP) continue;
    const drop = i % 2 === 0 ? s[i] - s[i + 1] : s[i + 1] - s[i];
    loss[i % 2].push(Math.min(Math.max(drop, 0), CAP));
  }
  return loss
    .filter((l) => l.length > 0)
    .map((l) => l.reduce((a, b) => a + b, 0) / l.length);
};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const groups = new Map<string, number[]>();
for (const file of process.argv.slice(2)) {
  const data = JSON.parse(readFileSync(file, "utf8"));
  const key = `${data.player ?? "daro"} ${data.elo}`;
  const list = groups.get(key) ?? [];
  for (const g of data.games) list.push(...playableLoss(g.evals));
  groups.set(key, list);
}

const rng = createRng(1);
for (const [key, losses] of [...groups].sort()) {
  const ratings = losses.map((l) => 3100 * Math.exp(-K * l));
  const boots: number[] = [];
  for (let b = 0; b < 400; b++)
    boots.push(
      median(ratings.map(() => ratings[Math.floor(rng() * ratings.length)]))
    );
  boots.sort((a, b) => a - b);
  console.log(
    `${key}: players ${ratings.length}, chess.com ${Math.round(median(ratings))} [${Math.round(boots[10])}, ${Math.round(boots[389])}]`
  );
}

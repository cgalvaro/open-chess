// Worker thread for build-explorer pass 1. Scans one broadcast dump and writes
// one line per kept game to a work file:
//   <dedupHash>\t<whiteElo>\t<blackElo>\t<year>\t<score x2>\t<plies>\t<first N SAN tokens>
// Games are written verbatim; the dedupe and the move replay happen in pass 2.
import { parentPort, workerData } from "node:worker_threads";
import { createWriteStream } from "node:fs";
import { once } from "node:events";
import { readLines } from "./stream";
import { scanPgnLines } from "./pgnScan";
import { cyrb53 } from "../../src/lib/explorer/key";

export interface ScanJob {
  file: string;
  out: string;
  maxPly: number;
}

const run = async (job: ScanJob) => {
  const out = createWriteStream(job.out + ".tmp");
  let buffer: string[] = [];
  const flush = async () => {
    if (buffer.length === 0) return;
    const text = buffer.join("");
    buffer = [];
    if (!out.write(text)) await once(out, "drain");
  };
  let pending: Promise<void> = Promise.resolve();
  const { seen, kept } = await scanPgnLines(readLines(job.file), (game) => {
    const hash = cyrb53(
      `${game.white}|${game.black}|${game.score}|${game.moves.join(" ")}`
    ).toString(36);
    buffer.push(
      `${hash}\t${game.whiteElo}\t${game.blackElo}\t${game.year}\t${game.score * 2}\t${game.moves.length}\t${game.moves.slice(0, job.maxPly).join(" ")}\n`
    );
    if (buffer.length >= 2000) pending = pending.then(flush);
  });
  await pending;
  await flush();
  out.end();
  await once(out, "finish");
  const { renameSync } = await import("node:fs");
  renameSync(job.out + ".tmp", job.out);
  return { seen, kept };
};

if (parentPort) {
  run(workerData as ScanJob).then(
    (result) => parentPort!.postMessage({ ok: true, ...result }),
    (error) =>
      parentPort!.postMessage({
        ok: false,
        error: String(error?.stack ?? error),
      })
  );
}

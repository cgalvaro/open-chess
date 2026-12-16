// Checks every lesson in public/lessons against chess.js and Stockfish.
// Never edits lesson files. See docs/LESSON_SCHEMA.md, "Verifier".
//
//   STOCKFISH_PATH=/path/to/stockfish npx tsx scripts/verify-lessons.ts [lesson ids or files] [options]
//
// Options: --depth N (default 18), --threads N (default 2), --hash MB (default 128),
// --margin CP (default 60), --mistake-min CP (default 80), --report FILE
// (default scripts/lessons/report.md), --cache FILE, --no-cache.
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, join, relative } from "node:path";
import { validateCatalogue, lessonFilePath } from "../src/lib/lessons/validate";
import { Stockfish } from "./lessons/stockfish";
import { CachedEngine, DEFAULT_CACHE_FILE } from "./lessons/engine-cache";
import {
  DEFAULT_VERIFY_OPTIONS,
  LessonReport,
  VerifyOptions,
  verifyLesson,
} from "./lessons/verify-core";

const ROOT = join(__dirname, "..");
const LESSONS_DIR = join(ROOT, "public", "lessons");

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const VALUE_FLAGS = [
  "--depth",
  "--threads",
  "--hash",
  "--margin",
  "--mistake-min",
  "--report",
  "--cache",
];
const positional = args.filter(
  (a, i) => !a.startsWith("--") && !VALUE_FLAGS.includes(args[i - 1] ?? "")
);

const options: VerifyOptions = {
  ...DEFAULT_VERIFY_OPTIONS,
  depth: Number(option("--depth") ?? DEFAULT_VERIFY_OPTIONS.depth),
  margin: Number(option("--margin") ?? DEFAULT_VERIFY_OPTIONS.margin),
  mistakeMinLoss: Number(
    option("--mistake-min") ?? DEFAULT_VERIFY_OPTIONS.mistakeMinLoss
  ),
};
const threads = Number(option("--threads") ?? 2);
const hash = Number(option("--hash") ?? 128);
const reportFile =
  option("--report") ?? join(ROOT, "scripts", "lessons", "report.md");
const cacheFile = flag("--no-cache")
  ? null
  : (option("--cache") ?? join(ROOT, DEFAULT_CACHE_FILE));

const listJsonFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return listJsonFiles(p);
    return name.endsWith(".json") ? [p] : [];
  });

const readJson = (file: string): unknown =>
  JSON.parse(readFileSync(file, "utf8"));

async function main() {
  const sfPath = process.env.STOCKFISH_PATH;
  if (!sfPath || !existsSync(sfPath)) {
    console.error("Set STOCKFISH_PATH to a native Stockfish binary.");
    process.exit(2);
  }

  const globalFailures: string[] = [];
  const globalWarnings: string[] = [];
  const catalogueFile = join(LESSONS_DIR, "catalogue.json");
  const catalogue = validateCatalogue(readJson(catalogueFile));
  const listed = new Map<string, string>(); // file -> course id
  if (!catalogue.ok) {
    globalFailures.push(...catalogue.errors);
  } else {
    for (const course of catalogue.value.courses) {
      for (const l of course.lessons) {
        const file = join(LESSONS_DIR, l.file);
        listed.set(file, course.id);
        if (!existsSync(file)) {
          globalFailures.push(
            `catalogue: ${l.id} points to missing file ${l.file}`
          );
          continue;
        }
        const lesson = readJson(file) as {
          id?: string;
          courseId?: string;
          title?: string;
        };
        if (lesson.id !== l.id)
          globalFailures.push(
            `${l.file}: id is ${lesson.id}, catalogue says ${l.id}`
          );
        if (lesson.courseId !== course.id) {
          globalFailures.push(
            `${l.file}: courseId is ${lesson.courseId}, catalogue says ${course.id}`
          );
        }
        if (lesson.title !== l.title)
          globalWarnings.push(`${l.file}: title differs from the catalogue`);
      }
    }
  }

  const allFiles = listJsonFiles(LESSONS_DIR).filter(
    (f) => basename(f) !== "catalogue.json"
  );
  for (const f of allFiles) {
    if (!listed.has(f))
      globalWarnings.push(`${relative(ROOT, f)}: not listed in the catalogue`);
  }
  const selected = positional.length
    ? allFiles.filter((f) =>
        positional.some(
          (p) =>
            f.endsWith(p) ||
            f === join(ROOT, p) ||
            f === join(LESSONS_DIR, lessonFilePath(p))
        )
      )
    : allFiles;
  if (positional.length && selected.length === 0) {
    console.error(`No lesson matches ${positional.join(", ")}`);
    process.exit(2);
  }

  const sf = new Stockfish(sfPath);
  await sf.init({ Threads: threads, Hash: hash });
  const engine = new CachedEngine(
    sf,
    cacheFile,
    `${basename(sfPath)}:t${threads}`
  );

  const reports: LessonReport[] = [];
  for (const file of selected) {
    const rel = relative(ROOT, file);
    process.stdout.write(`Checking ${rel} ... `);
    let raw: unknown;
    try {
      raw = readJson(file);
    } catch (e) {
      reports.push({
        lessonId: rel,
        file: rel,
        failures: [`invalid JSON: ${e}`],
        warnings: [],
        details: [],
      });
      console.log("invalid JSON");
      continue;
    }
    const r = await verifyLesson(engine, raw, rel, options);
    reports.push(r);
    engine.save();
    console.log(
      r.failures.length
        ? `FAILED (${r.failures.length})`
        : `passed${r.warnings.length ? ` with ${r.warnings.length} warnings` : ""}`
    );
    for (const f of r.failures) console.log(`  failure: ${f}`);
    for (const w of r.warnings) console.log(`  warning: ${w}`);
  }
  sf.quit();
  engine.save();

  const failed =
    reports.filter((r) => r.failures.length).length +
    (globalFailures.length ? 1 : 0);
  const out: string[] = [
    "# Lesson verification report",
    "",
    `Generated by scripts/verify-lessons.ts. Engine: ${basename(sfPath)}, depth ${options.depth}, MultiPV ${options.multiPv}, threads ${threads}. Margin ${options.margin} cp, mistake minimum ${options.mistakeMinLoss} cp. Scores are in pawns; for a move, from the mover's side.`,
    "",
    `Lessons checked: ${reports.length}. Failed: ${reports.filter((r) => r.failures.length).length}.`,
    "",
  ];
  if (globalFailures.length || globalWarnings.length) {
    out.push("## Catalogue", "");
    for (const f of globalFailures) out.push(`- FAILURE: ${f}`);
    for (const w of globalWarnings) out.push(`- warning: ${w}`);
    out.push("");
  }
  for (const r of reports) {
    out.push(
      `## ${r.lessonId}: ${r.failures.length ? "FAILED" : "passed"}`,
      "",
      `File: ${r.file}`,
      ""
    );
    for (const f of r.failures) out.push(`- FAILURE: ${f}`);
    for (const w of r.warnings) out.push(`- warning: ${w}`);
    if (r.failures.length || r.warnings.length) out.push("");
    out.push("Engine numbers:", "");
    for (const d of r.details) out.push(`- ${d}`);
    out.push("");
  }
  writeFileSync(reportFile, out.join("\n"));
  console.log(
    `\n${reports.length} lessons, ${failed} failed. Engine cache: ${engine.hits} hits, ${engine.misses} searches. Report: ${relative(ROOT, reportFile)}`
  );
  for (const f of globalFailures) console.log(`  catalogue failure: ${f}`);
  for (const w of globalWarnings) console.log(`  catalogue warning: ${w}`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});

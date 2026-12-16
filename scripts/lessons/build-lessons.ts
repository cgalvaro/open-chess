// Builds public/lessons from the course sources in scripts/lessons/courses.
// Fills in FEN, side and UCI for every step from the SAN moves.
//
//   npx tsx scripts/lessons/build-lessons.ts          write the files
//   npx tsx scripts/lessons/build-lessons.ts --check  exit 1 if a file is stale
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { buildCatalogue, toJson } from "../../src/lib/lessons/build";
import {
  lessonFilePath,
  validateCatalogue,
  validateLesson,
  checkLessonMoves,
} from "../../src/lib/lessons/validate";
import { COURSES } from "./courses";

const OUT = join(__dirname, "..", "..", "public", "lessons");
const check = process.argv.includes("--check");

const { catalogue, lessons } = buildCatalogue(COURSES);
const files: [string, string][] = [
  ["catalogue.json", toJson(catalogue)],
  ...lessons.map((l): [string, string] => [lessonFilePath(l.id), toJson(l)]),
];

let problems = 0;
const cat = validateCatalogue(catalogue);
if (!cat.ok) {
  problems++;
  cat.errors.forEach((e) => console.error(e));
}
for (const l of lessons) {
  const v = validateLesson(l);
  const errors = v.ok ? checkLessonMoves(l) : v.errors;
  if (errors.length) {
    problems++;
    errors.forEach((e) => console.error(e));
  }
}

let stale = 0;
for (const [rel, content] of files) {
  const path = join(OUT, rel);
  const current = existsSync(path) ? readFileSync(path, "utf8") : null;
  if (current === content) continue;
  stale++;
  if (check) {
    console.error(`stale: public/lessons/${rel}`);
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    console.log(`wrote public/lessons/${rel}`);
  }
}
console.log(
  `${lessons.length} lessons, ${stale} ${check ? "stale" : "written"}, ${problems} with problems.`
);
process.exit(problems || (check && stale) ? 1 : 0);

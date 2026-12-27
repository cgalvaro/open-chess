// Everything the palette can open: screens, things to do, courses and
// lessons, puzzle themes, openings and saved games.
import type { UiIconName } from "@/components/ui";
import type { Findable } from "@/lib/command/match";
import type { Catalogue } from "@/lib/lessons";
import { OPENING_FAMILIES } from "@/lib/puzzles/catalog";
import { puzzleHref } from "@/lib/puzzles/query";
import { PUZZLE_THEMES } from "@/lib/puzzles/themes";
import type { StoredGame } from "@/lib/storage/games";
import {
  formatGameDate,
  getOpening,
  getOwnerSide,
  parsePgnDate,
  readablePlayer,
} from "@/sections/games/gameSummary";
import { NAV_GROUPS, SETTINGS_ITEM } from "@/sections/layout/navConfig";

export type CommandGroup =
  | "Go to"
  | "Do"
  | "Courses and lessons"
  | "Puzzles"
  | "Games";

export const GROUP_ORDER: readonly CommandGroup[] = [
  "Do",
  "Games",
  "Go to",
  "Courses and lessons",
  "Puzzles",
];

export interface Command extends Findable {
  id: string;
  group: CommandGroup;
  icon: UiIconName;
  /** A few muted words at the right. */
  note?: string;
  href?: string;
  run?: () => void;
}

export const pageCommands = (): Command[] =>
  [...NAV_GROUPS.flatMap((g) => g.items), SETTINGS_ITEM].flatMap((item) =>
    (item.tabs ?? [item]).map((page) => ({
      id: `page:${page.href}`,
      group: "Go to" as const,
      title: page.label,
      words: item.tabs ? item.label : undefined,
      note: page.hint,
      icon: item.icon,
      href: page.href,
    }))
  );

const SETTINGS_PLACES = [
  ["appearance", "Appearance", "dark light mode theme notation figurines"],
  ["board", "Board and pieces", "colours green wood set sound volume"],
  ["accounts", "Accounts", "chess.com lichess username"],
  ["sync", "Sync", "github backup"],
  ["engine", "Engine", "stockfish depth lines"],
  ["data", "Data", "export import backup delete"],
] as const;

export const settingCommands = (): Command[] =>
  SETTINGS_PLACES.map(([id, title, words]) => ({
    id: `setting:${id}`,
    group: "Go to",
    title: `Settings: ${title}`,
    words,
    icon: "settings",
    href: `/settings#${id}`,
  }));

export const courseCommands = (catalogue?: Catalogue): Command[] =>
  (catalogue?.courses ?? []).flatMap((course) => [
    {
      id: `course:${course.id}`,
      group: "Courses and lessons" as const,
      title: course.title,
      words: `course ${course.group} ${course.level}`,
      note: "Course",
      icon: "learn" as const,
      href: `/learn?course=${course.id}`,
    },
    ...course.lessons.map((lesson) => ({
      id: `lesson:${lesson.id}`,
      group: "Courses and lessons" as const,
      title: lesson.title,
      words: `lesson ${course.title}`,
      note: course.title,
      icon: "learn" as const,
      href: `/learn/lesson?id=${encodeURIComponent(lesson.id)}`,
    })),
  ]);

export const puzzleCommands = (): Command[] => [
  {
    id: "puzzle:review",
    group: "Puzzles",
    title: "Puzzles to review",
    words: "due repeat missed",
    icon: "puzzle",
    href: puzzleHref({ mode: "review" }),
  },
  {
    id: "puzzle:mine",
    group: "Puzzles",
    title: "Your own mistakes",
    words: "puzzles games blunders",
    icon: "puzzle",
    href: puzzleHref({ mode: "mine" }),
  },
  ...Object.entries(PUZZLE_THEMES).map(
    ([key, theme]): Command => ({
      id: `theme:${key}`,
      group: "Puzzles",
      title: theme.name,
      words: "puzzles theme",
      note: "Theme",
      icon: "puzzle",
      href: puzzleHref({ theme: key }),
    })
  ),
  ...OPENING_FAMILIES.map(
    (family): Command => ({
      id: `opening:${family.key}`,
      group: "Puzzles",
      title: `${family.name} puzzles`,
      words: "opening",
      note: "Opening",
      icon: "puzzle",
      href: puzzleHref({ opening: family.key }),
    })
  ),
];

/** Newest first, so an empty search shows the last games. */
export const gameCommands = (
  games: readonly StoredGame[],
  names: string[],
  today: Date
): Command[] =>
  games
    .map((g) => ({ g, date: parsePgnDate(g.date) }))
    .sort(
      (a, b) =>
        (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0) || b.g.id - a.g.id
    )
    .map(({ g, date }) => {
      const side = getOwnerSide(g, names);
      const white = readablePlayer(g.white, "White").name;
      const black = readablePlayer(g.black, "Black").name;
      const opening = getOpening(g);
      return {
        id: `game:${g.id}`,
        group: "Games",
        title: side
          ? `Against ${side === "w" ? black : white}`
          : `${white} and ${black}`,
        words: `game ${white} ${black} ${opening.name ?? ""} ${opening.eco ?? ""} ${g.event ?? ""}`,
        note: date ? formatGameDate(date, today) : undefined,
        icon: "games",
        href: `/analysis?gameId=${g.id}`,
      };
    });

// Finding a thing by a few letters of its name. Every word typed must be
// found; a word that starts a word of the name counts more than one inside.

export interface Findable {
  title: string;
  /** Other words it answers to: a group, a player, an ECO code. */
  words?: string;
}

/** Lower case, no accents, punctuation as spaces. */
export const normalise = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}+#=-]+/gu, " ")
    .trim();

const wordScore = (word: string, haystack: string): number => {
  if (haystack === word) return 12;
  const at = haystack.indexOf(word);
  if (at < 0) return 0;
  if (at === 0) return 8;
  return ` ${haystack}`.includes(` ${word}`) ? 5 : 1;
};

/** 0 when it does not match. */
export const score = (item: Findable, query: string): number => {
  const words = normalise(query).split(" ").filter(Boolean);
  if (!words.length) return 1;
  const title = normalise(item.title);
  const more = normalise(item.words ?? "");
  let sum = title === words.join(" ") ? 20 : 0;
  for (const word of words) {
    const s = Math.max(
      wordScore(word, title) * 3,
      // One letter inside other words is noise.
      word.length > 1 ? wordScore(word, more) : 0
    );
    if (!s) return 0;
    sum += s;
  }
  // Of two equal matches the shorter name is the closer one.
  return sum + 1 / (1 + title.length);
};

/** The matches, best first; equal ones keep their order. */
export const search = <T extends Findable>(
  items: readonly T[],
  query: string,
  limit = Infinity
): T[] =>
  items
    .map((item, i) => ({ item, i, s: score(item, query) }))
    .filter((m) => m.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, limit)
    .map((m) => m.item);

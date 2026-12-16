const DAY = 86_400_000;

/** "today", "tomorrow", "in 3 days" or a date, for a due time. */
export const dueWords = (due: string, now: Date = new Date()): string => {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((Date.parse(due) - start.getTime()) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  if (days < 14) return `in ${days} days`;
  return `on ${new Date(due).toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
  })}`;
};

export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n} ${n === 1 ? one : many}`;

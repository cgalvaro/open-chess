import type { Gap, MapNode, MapState, MoveState } from "@/lib/repertoire";
import type { UiIconName } from "@/components/ui";

/** A chance as the owner reads it: "45%", "2.9%", "under 0.1%". */
export const chance = (p: number): string => {
  const pct = p * 100;
  if (pct <= 0) return "0%";
  if (pct < 0.1) return "under 0.1%";
  if (pct < 10) return `${Number(pct.toFixed(1))}%`;
  // 99.6% is not "always".
  return `${pct > 99 && pct < 100 ? 99 : Math.round(pct)}%`;
};

export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n} ${n === 1 ? one : many}`;

export const STATE_WORD: Record<MapState, string> = {
  learned: "Learned",
  due: "Due",
  new: "New",
  gap: "Gap",
  beyond: "Past the master games",
};

export const STATE_ICON: Record<MapState, UiIconName> = {
  learned: "check",
  due: "clock",
  new: "plus",
  gap: "target",
  beyond: "more",
};

export const stateWord = (state: MoveState): string => STATE_WORD[state];

/** "2... c5" or "3. Nf3" for the move after `ply` moves, for plain text. */
export const numbered = (san: string, ply: number): string =>
  `${Math.floor(ply / 2) + 1}${ply % 2 === 0 ? "." : "..."} ${san}`;

/** What a map cell says to a screen reader. */
export const describeNodes = (nodes: readonly MapNode[], mass: number) => {
  const [node] = nodes;
  const often = `${chance(mass)} of games`;
  if (nodes.length > 1)
    return node.state === "gap"
      ? `${nodes.length} replies without an answer, ${often}`
      : `${nodes.length} rarer replies, ${often}`;
  if (node.state === "beyond")
    return `${plural(node.hidden ?? 0, "move")} past the end of the master games`;
  if (node.lineEnds) return `Your line ends here, ${often}`;
  const replyPly = node.answer ? node.sans.length - 2 : node.sans.length - 1;
  const parts = [
    node.reply ? numbered(node.reply.san, replyPly) : undefined,
    node.answer ? `you play ${node.answer.san}` : "no answer yet",
    often,
    STATE_WORD[node.state].toLowerCase(),
  ];
  return parts.filter(Boolean).join(", ");
};

export const gapText = (gap: Gap): string =>
  gap.kind === "first"
    ? "Your first move is not chosen yet"
    : gap.kind === "answer"
      ? `No answer yet on move ${gap.move}`
      : `Not covered, your move ${gap.move}`;

/** "4 min 12 s" for a session, "38 s" under a minute. */
export const duration = (ms: number): string => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
};

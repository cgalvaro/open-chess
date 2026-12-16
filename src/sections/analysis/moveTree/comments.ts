/*
 * Lichess and chess.com exports carry clock and eval commands inside
 * comments, such as "[%clk 0:09:58]". They stay in the PGN but are hidden
 * from the reader and kept when a comment is edited.
 */

const COMMAND = /\[%[^\]]*\]/g;

/** The readable part of a comment, or undefined when nothing is left. */
export const displayComment = (comment?: string): string | undefined => {
  if (!comment) return undefined;
  const text = comment.replace(COMMAND, " ").replace(/\s+/g, " ").trim();
  return text || undefined;
};

/** A new comment text with the original's commands kept at its end. */
export const mergeComment = (text: string, original?: string): string => {
  const commands = original?.match(COMMAND) ?? [];
  return [text.trim(), ...commands].filter(Boolean).join(" ");
};

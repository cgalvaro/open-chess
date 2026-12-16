/**
 * Which side the owner played in a game, from the player names: "You" (games
 * played in the app before an account was linked) or one of the owner's
 * linked chess.com or Lichess names. Undefined when it is not clear (no name
 * matches, or both do).
 */
export const ownerSide = (
  whiteName: string | undefined,
  blackName: string | undefined,
  isMyName: (name: string | undefined) => boolean
): "white" | "black" | undefined => {
  const isOwner = (name: string | undefined) =>
    name?.trim().toLowerCase() === "you" || isMyName(name);
  const white = isOwner(whiteName);
  const black = isOwner(blackName);
  if (white === black) return undefined;
  return white ? "white" : "black";
};

/** Board orientation (true: White at the bottom) for a game the owner opens. */
export const ownerOrientation = (
  whiteName: string | undefined,
  blackName: string | undefined,
  isMyName: (name: string | undefined) => boolean
): boolean => ownerSide(whiteName, blackName, isMyName) !== "black";

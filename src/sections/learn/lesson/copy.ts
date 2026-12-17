/**
 * What to say after a wrong move in a guided lesson. Arrows are mentioned only
 * when the step draws some, so the advice never points at nothing.
 */
export const wrongMoveAdvice = (hasArrows: boolean): string =>
  hasArrows
    ? "Read the idea and the arrows, or take a hint."
    : "Read the idea again, or take a hint.";

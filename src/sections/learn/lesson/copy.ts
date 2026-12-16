/**
 * What to say after a wrong move in a guided lesson. Arrows are mentioned only
 * when the step draws some, so the advice never points at nothing.
 */
export const wrongMoveAdvice = (hasArrows: boolean): string =>
  hasArrows
    ? "Read the idea again and look at the arrows. Stuck? Take a hint."
    : "Read the idea again. Stuck? Take a hint.";

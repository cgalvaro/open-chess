import { Button } from "@mui/material";
import NextLink from "next/link";
import { KeyHint } from "@/components/ui";
import { recapActions } from "./endActions";
import type { PlaySession } from "./session";

/** After resigning the useful move is the next game, not a review. */
export const reviewFirst = (session: PlaySession) =>
  !(session.end?.reason === "resignation" && session.end.result === "loss");

/**
 * Review and the next game as two buttons; the primary one is the likelier
 * next step (the next game after a resignation, otherwise the review).
 */
export function EndButtons({
  session,
  size,
  hint = false,
}: {
  session: PlaySession;
  size: "large" | "hero";
  hint?: boolean;
}) {
  const reviewHref = session.outcome?.savedGameId
    ? `/analysis?gameId=${session.outcome.savedGameId}`
    : undefined;
  const { next } = recapActions(session);
  const first = reviewFirst(session) || !next;
  const review = (
    <Button
      key="review"
      variant={first ? "contained" : "outlined"}
      size={size}
      component={NextLink}
      href={reviewHref ?? "#"}
      disabled={!reviewHref}
    >
      Review this game
      {hint && <KeyHint keys={["R"]} tone={first ? "onAccent" : "default"} />}
    </Button>
  );
  const nextButton = next && (
    <Button
      key="next"
      variant={first ? "outlined" : "contained"}
      size={size}
      component={NextLink}
      href={next.href}
    >
      {next.label}
    </Button>
  );
  return <>{first ? [review, nextButton] : [nextButton, review]}</>;
}

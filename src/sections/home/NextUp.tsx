import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  KeyHint,
  ResultBadge,
  Scene,
  SceneActions,
  SceneContext,
  SceneFacts,
  type SceneName,
  SceneText,
  TextLink,
  useKeyboardShortcut,
} from "@/components/ui";
import { sourceLabel } from "@/lib/home/recentGames";
import { BlockState, NextAction } from "./hooks";

const Ghost = styled("div")({
  "& i": {
    display: "block",
    height: 44,
    width: "82%",
    background: "color-mix(in oklch, var(--color-ink) 9%, transparent)",
    marginBottom: "var(--space-md)",
  },
  "& i + i": { width: "58%", height: 16 },
});

const SECONDARY: Partial<
  Record<NextAction["kind"], { label: string; href: string }>
> = {
  "review-game": { label: "All games", href: "/games" },
};

const SCENE: Record<NextAction["kind"], SceneName> = {
  "review-game": "review",
  "review-puzzles": "tactic",
  "review-lessons": "endgame",
  lesson: "opening",
  puzzles: "tactic",
  ladder: "start",
  play: "start",
};

const scene = (n: NextAction): SceneName =>
  n.doneForToday ? "endgame" : SCENE[n.kind];

/**
 * The one thing to do now, over a photograph of the pieces it is about, with
 * one button. Which thing is decided by chooseNext (src/lib/home/nextAction.ts).
 */
export function NextUp({
  state,
  date,
}: {
  state: BlockState<NextAction>;
  /** Today, in words. Empty until the client knows it. */
  date: string;
}) {
  const router = useRouter();
  const next = state.status === "ready" ? state.data : undefined;
  useKeyboardShortcut("n", () => {
    if (next) router.push(next.href);
  });

  const day = <SceneContext>{date || "\u00a0"}</SceneContext>;
  if (state.status === "loading") {
    return (
      <Scene name="start" size="lg" aria-busy aria-label="Next up">
        <>
          {day}
          <Ghost aria-hidden>
            <i />
            <i />
          </Ghost>
        </>
      </Scene>
    );
  }
  if (!next) {
    return (
      <Scene name="start" size="lg" role="alert">
        <>
          {day}
          <h1>Your next step could not be worked out</h1>
          <SceneText>
            Something on this device could not be read. Reload the page, or pick
            a step from the plan below.
          </SceneText>
        </>
      </Scene>
    );
  }

  const g = next.game;
  const secondary = SECONDARY[next.kind];
  return (
    <Scene name={scene(next)} size="lg" aria-label="Next up">
      <>
        {day}
        <h1>{next.title}</h1>
        <SceneText>{next.description}</SceneText>
        {g && (
          <SceneFacts>
            {g.outcome && <ResultBadge outcome={g.outcome} size={24} />}
            <span>
              {sourceLabel(g)}
              {g.moves > 0 ? `, ${g.moves} moves` : ""}
            </span>
          </SceneFacts>
        )}
        <SceneActions>
          <Button
            component={NextLink}
            href={next.href}
            variant="contained"
            color="wood"
            size="hero"
            aria-keyshortcuts="N"
            endIcon={
              <span className="hint">
                <KeyHint keys={["N"]} tone="onAccent" />
              </span>
            }
          >
            {next.label}
          </Button>
          {secondary && (
            <TextLink href={secondary.href}>{secondary.label}</TextLink>
          )}
        </SceneActions>
      </>
    </Scene>
  );
}

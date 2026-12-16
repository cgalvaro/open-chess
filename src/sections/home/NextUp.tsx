import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  KeyHint,
  MiniBoard,
  Panel,
  ResultTile,
  TextLink,
  useKeyboardShortcut,
} from "@/components/ui";
import { sourceLabel } from "@/lib/home/recentGames";
import { BlockState, NextAction } from "./hooks";

const Lead = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "center",
  gap: "var(--space-xl)",
  "@media (max-width: 719px)": {
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "var(--space-lg)",
  },
});

const Words = styled("div")({
  minWidth: 0,
  "& h2": {
    margin: 0,
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-xl)",
    lineHeight: 1.25,
    fontWeight: 600,
    letterSpacing: "var(--tracking-display)",
    color: "var(--color-ink)",
    textWrap: "pretty",
  },
  "& p": {
    margin: "var(--space-xs) 0 0",
    maxWidth: "52ch",
    fontSize: "var(--text-md)",
    lineHeight: 1.55,
    color: "var(--color-ink-2)",
    textWrap: "pretty",
  },
});

const Facts = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-xs)",
  marginTop: "var(--space-md)",
  fontSize: "var(--text-sm)",
  color: "var(--color-ink-2)",
});

const Actions = styled("div")({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "var(--space-md)",
  marginTop: "var(--space-lg)",
  "@media (hover: none)": { "& .hint": { display: "none" } },
});

const Diagram = styled("div")({
  width: 208,
  "@media (max-width: 599px)": { display: "none" },
});

const Ghost = styled("div")({
  minHeight: 196,
  "& i": {
    display: "block",
    height: 20,
    width: "46%",
    borderRadius: 6,
    background: "var(--color-paper-3)",
    marginBottom: "var(--space-sm)",
  },
  "& i + i": { width: "70%", height: 14 },
});

const SECONDARY: Partial<
  Record<NextAction["kind"], { label: string; href: string }>
> = {
  "review-game": { label: "All games", href: "/games" },
};

/**
 * The one thing to do now: a soft green panel with the primary action of the
 * screen. Which thing is decided by chooseNext (src/lib/home/nextAction.ts).
 */
export function NextUp({ state }: { state: BlockState<NextAction> }) {
  const router = useRouter();
  const next = state.status === "ready" ? state.data : undefined;
  useKeyboardShortcut("n", () => {
    if (next) router.push(next.href);
  });

  if (state.status === "loading") {
    return (
      <Panel tone="tint" aria-busy aria-label="Next up">
        <Ghost aria-hidden>
          <i />
          <i />
        </Ghost>
      </Panel>
    );
  }
  if (!next) {
    return (
      <Panel tone="tint" role="alert">
        <Words>
          <h2>Your next step could not be worked out</h2>
          <p>
            Something on this device could not be read. Reload the page, or pick
            a step from the plan below.
          </p>
        </Words>
      </Panel>
    );
  }

  const g = next.game;
  const secondary = SECONDARY[next.kind];
  return (
    <Panel as="section" tone="tint" aria-label="Next up">
      <Lead>
        <Words>
          <h2>{next.title}</h2>
          <p>{next.description}</p>
          {g && (
            <Facts>
              {g.outcome && <ResultTile outcome={g.outcome} />}
              <span>
                {sourceLabel(g)}
                {g.moves > 0 ? `, ${g.moves} moves` : ""}
              </span>
            </Facts>
          )}
          <Actions>
            <Button
              component={NextLink}
              href={next.href}
              variant="contained"
              size="large"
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
          </Actions>
        </Words>
        <Diagram>
          <MiniBoard
            fen={next.fen}
            size="100%"
            orientation={next.orientation}
            label="Position for this step"
          />
        </Diagram>
      </Lead>
    </Panel>
  );
}

import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Card,
  Illustration,
  IllustrationName,
  KeyHint,
  ResultBadge,
  TextLink,
  useKeyboardShortcut,
} from "@/components/ui";
import { sourceLabel } from "@/lib/home/recentGames";
import { BlockState, NextAction } from "./hooks";

/* Phone: the picture sits beside the title, the copy runs the full width.
   Desktop: the picture stands at the left of the copy, close to it. */
const Layout = styled("div")({
  display: "grid",
  gridTemplateAreas: '"title art" "body body"',
  gridTemplateColumns: "minmax(0, 1fr) auto",
  columnGap: "var(--space-md)",
  alignItems: "center",
  "& .title": { gridArea: "title", minWidth: 0 },
  "& .art": { gridArea: "art", display: "grid", placeItems: "center" },
  "& .art .big": { display: "none" },
  "& .body": { gridArea: "body", minWidth: 0 },
  "@media (min-width: 720px)": {
    gridTemplateAreas: '"art title" "art body"',
    gridTemplateColumns: "auto minmax(0, 1fr)",
    columnGap: "var(--space-xl)",
    alignItems: "start",
    "& .art": { alignSelf: "center", gridRow: "1 / span 2" },
    "& .art .small": { display: "none" },
    "& .art .big": { display: "block" },
  },
});

const Words = styled("div")({
  minWidth: 0,
  "& h2": {
    margin: 0,
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-xl)",
    lineHeight: 1.2,
    fontWeight: "var(--title-weight)",
    letterSpacing: "var(--tracking-display)",
    color: "var(--color-ink)",
    textWrap: "balance",
  },
  "& p": {
    margin: 0,
    maxWidth: "56ch",
    fontSize: "var(--text-md)",
    lineHeight: 1.5,
    color: "var(--color-accent-soft-ink)",
    textWrap: "pretty",
    "@media (max-width: 719px)": {
      marginTop: "var(--space-sm)",
      fontSize: "var(--text-sm)",
      display: "-webkit-box",
      WebkitLineClamp: 3,
      WebkitBoxOrient: "vertical",
      overflow: "hidden",
    },
  },
});

const Facts = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-xs)",
  marginTop: "var(--space-sm)",
  fontSize: "var(--text-sm)",
  fontWeight: 600,
  color: "var(--color-accent-soft-ink)",
});

const Actions = styled("div")({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "var(--space-md)",
  marginTop: "var(--space-md)",
  "& > .MuiButton-root": { marginBottom: "var(--edge-button)" },
  "@media (hover: none)": { "& .hint": { display: "none" } },
  "@media (max-width: 599px)": {
    "& > .MuiButton-root": { flex: "1 1 100%" },
  },
});

const Ghost = styled("div")({
  minHeight: 168,
  "& i": {
    display: "block",
    height: 22,
    width: "52%",
    borderRadius: 6,
    background: "var(--color-accent-soft-edge)",
    opacity: 0.25,
    marginBottom: "var(--space-sm)",
  },
  "& i + i": { width: "74%", height: 14 },
});

const SECONDARY: Partial<
  Record<NextAction["kind"], { label: string; href: string }>
> = {
  "review-game": { label: "All games", href: "/games" },
};

const SCENE: Record<NextAction["kind"], IllustrationName> = {
  "review-game": "review",
  "review-puzzles": "puzzles",
  "review-lessons": "learn",
  lesson: "learn",
  puzzles: "puzzles",
  ladder: "play",
  play: "play",
};

const scene = (n: NextAction): IllustrationName =>
  n.doneForToday ? "allDone" : (SCENE[n.kind] ?? "play");

/**
 * The one thing to do now: the green hero card with one hero button. Which
 * thing is decided by chooseNext (src/lib/home/nextAction.ts).
 */
export function NextUp({ state }: { state: BlockState<NextAction> }) {
  const router = useRouter();
  const next = state.status === "ready" ? state.data : undefined;
  useKeyboardShortcut("n", () => {
    if (next) router.push(next.href);
  });

  if (state.status === "loading") {
    return (
      <Card as="section" tone="tint" aria-busy aria-label="Next up">
        <Ghost aria-hidden>
          <i />
          <i />
        </Ghost>
      </Card>
    );
  }
  if (!next) {
    return (
      <Card
        as="section"
        tone="tint"
        role="alert"
        illustration={<Illustration name="offline" size={104} />}
      >
        <Words>
          <h2>Your next step could not be worked out</h2>
          <p style={{ marginTop: "var(--space-sm)" }}>
            Something on this device could not be read. Reload the page, or pick
            a step from the plan below.
          </p>
        </Words>
      </Card>
    );
  }

  const g = next.game;
  const secondary = SECONDARY[next.kind];
  return (
    <Card as="section" tone="tint" aria-label="Next up">
      <Layout>
        <Words className="title">
          <h2>{next.title}</h2>
        </Words>
        <div className="art" aria-hidden>
          <span className="small">
            <Illustration name={scene(next)} size={80} />
          </span>
          <span className="big">
            <Illustration name={scene(next)} size={144} />
          </span>
        </div>
        <Words className="body">
          <p>{next.description}</p>
          {g && (
            <Facts>
              {g.outcome && <ResultBadge outcome={g.outcome} size={24} />}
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
          </Actions>
        </Words>
      </Layout>
    </Card>
  );
}

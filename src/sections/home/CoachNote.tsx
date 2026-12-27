import { styled } from "@mui/material/styles";
import { useMemo } from "react";
import {
  MiniBoard,
  moveNumberLabel,
  MoveText,
  Section,
  TextLink,
} from "@/components/ui";
import { buildProfile } from "@/lib/insights";
import { useCoachData, useLatest } from "@/sections/coach/data";
import { ReasonText } from "@/sections/coach/ReasonText";
import { habitFacts, HABITS, percent, plural } from "@/sections/coach/words";

const Layout = styled("div")({
  containerType: "inline-size",
  "& > div": {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) 220px",
    alignItems: "start",
    gap: "var(--space-xl)",
  },
  "& .habit": {
    margin: 0,
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-xl)",
    lineHeight: 1.2,
    letterSpacing: "var(--tracking-head)",
    color: "var(--color-ink)",
    textWrap: "balance",
  },
  "& .facts, & .reason": {
    margin: "var(--space-sm) 0 0",
    fontSize: "var(--text-md)",
    lineHeight: 1.55,
    color: "var(--color-ink-2)",
    textWrap: "pretty",
  },
  "@container (max-width: 519px)": {
    "& > div": { gridTemplateColumns: "minmax(0, 1fr)" },
    "& .board": { maxWidth: 320 },
  },
});

/** The last fifty reviewed games, as in the coach's own page. */
const GAMES = 50;

/** The habit that costs the most, with its latest proof. Silent until there is one. */
export function CoachNote() {
  const state = useCoachData();
  const facts = state.status === "ready" ? state.data.facts : undefined;
  const latest = useLatest(facts, GAMES);
  const profile = useMemo(() => buildProfile(latest), [latest]);
  const habit = profile.focus[0];
  const waiting = state.status === "ready" ? state.data.waiting : 0;

  if (!habit) {
    if (!waiting) return null;
    return (
      <Section
        title="Coach"
        note={<TextLink href="/coach">Open the coach</TextLink>}
      >
        <Layout>
          <p className="habit">
            {plural(waiting, "game")} of yours {waiting === 1 ? "is" : "are"}{" "}
            waiting for a review
          </p>
          <p className="facts">
            The coach reads them on this device and shows the errors you repeat.
          </p>
        </Layout>
      </Section>
    );
  }
  const proof = habit.examples[0];
  return (
    <Section
      title="Coach"
      note={<TextLink href="/coach">Open the coach</TextLink>}
    >
      <Layout>
        <div>
          <div>
            <p className="habit">{HABITS[habit.id].headline}</p>
            <p className="facts">
              {habitFacts(habit)}, {percent(habit.share)} of the winning chances
              you lose.
            </p>
            <p className="reason">
              <strong>
                {moveNumberLabel(proof.ply, true)}
                <MoveText san={proof.san} side={proof.side} />
              </strong>{" "}
              against {proof.opponent}. <ReasonText reason={proof.reason} />
            </p>
          </div>
          <div className="board">
            <MiniBoard
              fen={proof.fenBefore}
              size="100%"
              orientation={proof.side === "w" ? "white" : "black"}
              lastMove={[proof.from, proof.to]}
              arrows={[
                { from: proof.from, to: proof.to, color: "var(--q-mistake)" },
              ]}
              label={`Your move ${proof.san} against ${proof.opponent}`}
            />
          </div>
        </div>
      </Layout>
    </Section>
  );
}

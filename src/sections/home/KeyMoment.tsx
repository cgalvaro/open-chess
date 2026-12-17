import { styled } from "@mui/material/styles";
import {
  EmptyState,
  MiniBoard,
  MoveText,
  QualityBadge,
  qualityFromClassification,
  Section,
  TextLink,
} from "@/components/ui";
import { analysisHref } from "@/sections/games/GamesTable";
import { HomeData } from "./hooks";
import { Block, RowsSkeleton } from "./parts";

const Layout = styled("div")({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-start",
  gap: "var(--space-lg)",
  "& .words": { flex: "1 1 240px", minWidth: 0 },
});

const BoardWrap = styled("figure")({
  position: "relative",
  margin: 0,
  flex: "0 0 220px",
  width: 220,
  "@media (max-width: 599px)": {
    flex: "1 1 100%",
    width: "100%",
    maxWidth: 320,
  },
  "& .badge": { position: "absolute", top: -9, right: -9 },
});

const Sentence = styled("p")({
  margin: 0,
  fontSize: "var(--text-lg)",
  lineHeight: 1.4,
  color: "var(--color-ink)",
  textWrap: "pretty",
  "& .num": { fontWeight: 600 },
  "& .move": { fontWeight: 600 },
  "& .move.warn": { color: "var(--q-text-mistake)" },
});

const Track = styled("div")({
  position: "relative",
  height: 8,
  borderRadius: 4,
  background: "var(--color-paper-3)",
  overflow: "hidden",
  "& i": { position: "absolute", top: 0, bottom: 0, left: 0 },
});

const Chances = styled("div")({
  marginTop: "var(--space-md)",
  display: "grid",
  gap: "var(--space-xs)",
  "& .lbl": {
    display: "flex",
    justifyContent: "space-between",
    gap: "var(--space-sm)",
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
    fontVariantNumeric: "tabular-nums",
  },
  "& b": { fontWeight: 600, color: "var(--color-ink)" },
});

const Foot = styled("p")({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "baseline",
  gap: "var(--space-sm)",
  flexWrap: "wrap",
  margin: "var(--space-md) 0 0",
  fontSize: "var(--text-sm)",
  color: "var(--color-muted)",
});

const pct = (n: number) => `${Math.round(n)}%`;

/** The one move that cost the most in the latest reviewed game, in plain words. */
export function KeyMoment({ state }: { state: HomeData["keyMoment"] }) {
  // Nothing to say yet: the review illustration and action live elsewhere.
  if (state.status === "ready" && !state.data) return null;
  return (
    <Section title="Key moment" tone="sunken">
      <Block
        state={state}
        skeleton={<RowsSkeleton rows={2} />}
        what="Your review"
      >
        {(block) => {
          if (!block) {
            return (
              <EmptyState
                size="inline"
                icon="target"
                title="No reviewed game of yours yet"
                description="Review a game and the move that cost you most is named here in plain words, with the better move on the board."
              />
            );
          }
          const { game, moment } = block;
          const quality = moment?.classification
            ? qualityFromClassification(moment.classification)
            : undefined;
          return (
            <div>
              {moment ? (
                <Layout>
                  <BoardWrap>
                    <MiniBoard
                      fen={moment.fenBefore}
                      size="100%"
                      coordinates
                      orientation={moment.side === "b" ? "black" : "white"}
                      highlights={[moment.from, moment.to]}
                      arrows={
                        moment.bestFrom && moment.bestTo
                          ? [{ from: moment.bestFrom, to: moment.bestTo }]
                          : undefined
                      }
                      label={`Position before ${moment.moveLabel}${moment.san}${moment.bestSan ? `, the arrow shows the better move ${moment.bestSan}` : ""}`}
                    />
                    {quality && (
                      <span className="badge">
                        <QualityBadge quality={quality} size={24} ring />
                      </span>
                    )}
                  </BoardWrap>
                  <div className="words">
                    <Sentence>
                      <span className="move warn">
                        <span className="num">{moment.moveLabel}</span>
                        <MoveText san={moment.san} side={moment.side} />
                      </span>{" "}
                      {moment.phrase}.
                      {moment.bestSan && (
                        <>
                          {" "}
                          Better was{" "}
                          <span className="move">
                            <MoveText san={moment.bestSan} side={moment.side} />
                          </span>
                          .
                        </>
                      )}
                    </Sentence>
                    <Chances>
                      <div className="lbl">
                        <span>Winning chances</span>
                        <span>
                          <b>{pct(moment.before)}</b> before,{" "}
                          <b>{pct(moment.after)}</b> after
                        </span>
                      </div>
                      <Track
                        role="img"
                        aria-label={`Winning chances went from ${pct(moment.before)} to ${pct(moment.after)}`}
                      >
                        <i
                          style={{
                            width: pct(moment.before),
                            background: "var(--q-mistake)",
                          }}
                        />
                        <i
                          style={{
                            width: pct(moment.after),
                            background: "var(--color-accent)",
                          }}
                        />
                      </Track>
                    </Chances>
                  </div>
                </Layout>
              ) : (
                <p style={{ margin: 0, color: "var(--color-ink-2)" }}>
                  No move lost serious ground in your last reviewed game.
                  {game.accuracy !== undefined &&
                    ` Accuracy ${Math.round(game.accuracy)}.`}
                </p>
              )}
              <Foot>
                <span>
                  Against {game.title},{" "}
                  {game.dateLabel.toLowerCase() === "today" ||
                  game.dateLabel.toLowerCase() === "yesterday"
                    ? game.dateLabel.toLowerCase()
                    : game.dateLabel}
                </span>
                <TextLink href={analysisHref(game.id)}>
                  Open in analysis
                </TextLink>
              </Foot>
            </div>
          );
        }}
      </Block>
    </Section>
  );
}

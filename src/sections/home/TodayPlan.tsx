import { styled } from "@mui/material/styles";
import { Card, RowItem, RowList, Section, UiIcon } from "@/components/ui";
import { BotMark } from "@/sections/ladder/BotMark";
import { Block, IconStep, RowsSkeleton } from "./parts";
import { BlockState, PlanRow } from "./hooks";

/* Words on a clear fill, readable in both modes, then a chevron: the row opens. */
const Trail = styled("span")({
  display: "inline-flex",
  alignItems: "center",
  gap: "var(--space-xs)",
  color: "var(--color-muted)",
  "& .chip": {
    display: "inline-flex",
    alignItems: "center",
    height: 26,
    padding: "0 10px",
    borderRadius: "var(--radius-sm)",
    fontSize: "var(--text-xs)",
    fontWeight: 700,
    whiteSpace: "nowrap",
    background: "var(--color-paper-3)",
    color: "var(--color-ink)",
  },
  "& .chip[data-s='done']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
  },
  "& .chip[data-s='due'], & .chip[data-s='going']": {
    background: "var(--color-accent)",
    color: "var(--color-accent-ink)",
  },
});

/** Today's plan: puzzles, the lesson and the ladder, each with its real state. */
export function TodayPlan({ state }: { state: BlockState<PlanRow[]> }) {
  return (
    <Section title="Today's plan" aria-label="Today's plan">
      <Block state={state} skeleton={<RowsSkeleton />} what="Your plan">
        {(rows) => (
          <Card padding="sm">
            <RowList aria-label="Today's plan" bleed={false}>
              {rows.map((r) => (
                <div
                  key={r.kind}
                  data-state={r.state}
                  style={{ display: "contents" }}
                >
                  <RowItem
                    href={r.href}
                    leading={
                      r.botId && r.state !== "done" ? (
                        <BotMark botId={r.botId} size={40} />
                      ) : (
                        <IconStep>
                          <UiIcon
                            name={r.state === "done" ? "check" : r.icon}
                            size={20}
                            strokeWidth={r.state === "done" ? 2.6 : undefined}
                          />
                        </IconStep>
                      )
                    }
                    title={r.title}
                    meta={r.meta}
                    trailing={
                      <Trail>
                        <span className="chip" data-s={r.state}>
                          {r.chip}
                        </span>
                        <UiIcon name="chevronRight" size={18} />
                      </Trail>
                    }
                  />
                </div>
              ))}
            </RowList>
          </Card>
        )}
      </Block>
    </Section>
  );
}

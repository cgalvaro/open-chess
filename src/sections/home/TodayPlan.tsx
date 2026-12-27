import { styled } from "@mui/material/styles";
import { RowItem, RowList, Section, UiIcon } from "@/components/ui";
import { BotMark } from "@/sections/ladder/BotMark";
import { Block, IconStep, RowsSkeleton } from "./parts";
import { BlockState, PlanRow } from "./hooks";

/* The state in a plain word, then a chevron: the row opens. */
const Trail = styled("span")({
  display: "inline-flex",
  alignItems: "center",
  gap: "var(--space-xs)",
  color: "var(--color-muted)",
  "& .chip": {
    fontSize: "var(--text-sm)",
    whiteSpace: "nowrap",
    color: "var(--color-muted)",
  },
  "& .chip[data-s='done'], & .chip[data-s='due'], & .chip[data-s='going']": {
    fontWeight: 600,
    color: "var(--color-accent)",
  },
});

/** Today's plan: puzzles, the lesson and the ladder, each with its real state. */
export function TodayPlan({ state }: { state: BlockState<PlanRow[]> }) {
  return (
    <Section title="Today's plan" aria-label="Today's plan">
      <Block state={state} skeleton={<RowsSkeleton />} what="Your plan">
        {(rows) => (
          <RowList aria-label="Today's plan">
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
        )}
      </Block>
    </Section>
  );
}

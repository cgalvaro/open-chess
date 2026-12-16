import { RowItem, RowList, Section, StatusChip, UiIcon } from "@/components/ui";
import { Block, IconStep, RowsSkeleton } from "./parts";
import { BlockState, PlanRow, PlanState } from "./hooks";

const VARIANT: Record<PlanState, "neutral" | "ok" | "accent"> = {
  todo: "neutral",
  done: "ok",
  due: "accent",
  going: "accent",
};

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
                    <IconStep>
                      <UiIcon
                        name={r.state === "done" ? "check" : r.icon}
                        size={20}
                      />
                    </IconStep>
                  }
                  title={r.title}
                  meta={r.meta}
                  trailing={
                    <StatusChip
                      label={r.chip}
                      variant={VARIANT[r.state]}
                      size="sm"
                    />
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

import { styled } from "@mui/material/styles";
import { UiIcon } from "./UiIcon";

export type WeekDayState = "done" | "today" | "todayDone" | "missed" | "future";

export interface WeekDay {
  /** One-letter label, e.g. "M". */
  label: string;
  state: WeekDayState;
  /** Full name for assistive tech, e.g. "Monday, trained". */
  description?: string;
}

const Row = styled("ol")({
  display: "grid",
  gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
  gap: 4,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

/* One small square per day: green when trained, a green outline for today, a paper step otherwise. */
const Day = styled("li", {
  shouldForwardProp: (p) => p !== "state",
})<{ state: WeekDayState }>(({ state }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 6,
  fontSize: "var(--text-xs)",
  fontWeight: state === "today" || state === "todayDone" ? 600 : 400,
  lineHeight: 1,
  color:
    state === "today" || state === "todayDone"
      ? "var(--color-ink)"
      : "var(--color-muted)",
  "& i": {
    display: "grid",
    placeItems: "center",
    color: "var(--color-accent-ink)",
    width: "100%",
    height: 28,
    borderRadius: "var(--radius-sm)",
    boxSizing: "border-box",
    background: "var(--color-paper-2)",
    ...((state === "done" || state === "todayDone") && {
      background: "var(--color-accent)",
    }),
    ...(state === "today" && {
      boxShadow: "inset 0 0 0 1.5px var(--color-accent)",
    }),
    ...(state === "missed" && {
      background: "var(--color-paper-3)",
      boxShadow: "none",
    }),
  },
}));

export interface WeekStripProps {
  days: WeekDay[];
  label?: string;
}

/** Compact Monday to Sunday strip of training days for the streak. */
export function WeekStrip({ days, label = "This week" }: WeekStripProps) {
  return (
    <Row aria-label={label}>
      {days.map((d, i) => (
        <Day key={i} state={d.state} aria-label={d.description}>
          <span aria-hidden>{d.label}</span>
          <i aria-hidden>
            {(d.state === "done" || d.state === "todayDone") && (
              <UiIcon name="check" size={14} strokeWidth={2.4} />
            )}
          </i>
        </Day>
      ))}
    </Row>
  );
}

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

/**
 * Builds the current week (Monday first) from a set of ISO dates with
 * activity ("YYYY-MM-DD", local time). `words` names the states for
 * assistive tech.
 */
export const buildWeek = (
  today: Date,
  trained: Set<string> = new Set(),
  words: { done: string; none: string; today: string } = {
    done: "trained",
    none: "no training",
    today: "today, not trained yet",
  }
) => {
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  const todayIso = iso(today);
  return LETTERS.map((label, i): WeekDay => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = iso(d);
    const did = trained.has(key);
    const state: WeekDayState =
      key === todayIso
        ? did
          ? "todayDone"
          : "today"
        : key < todayIso
          ? did
            ? "done"
            : "missed"
          : "future";
    const status =
      state === "future"
        ? "upcoming"
        : did
          ? words.done
          : key === todayIso
            ? words.today
            : words.none;
    return { label, state, description: `${NAMES[i]}, ${status}` };
  });
};

import { DataTable, Section, type DataColumn } from "@/components/ui";
import type { OpeningRow, Profile } from "@/lib/insights";

const COLUMNS: DataColumn<OpeningRow>[] = [
  {
    id: "name",
    header: "Opening",
    width: "minmax(0, 1fr)",
    render: (r) => (
      <span style={{ display: "block", color: "var(--color-ink)" }}>
        {r.name}
      </span>
    ),
  },
  {
    id: "side",
    header: "You",
    width: "56px",
    hideBelow: 440,
    render: (r) => (r.side === "w" ? "White" : "Black"),
  },
  {
    id: "games",
    header: "Games",
    width: "56px",
    numeric: true,
    render: (r) => r.games,
  },
  {
    id: "score",
    header: "Score",
    width: "56px",
    numeric: true,
    render: (r) =>
      r.score === undefined ? "–" : `${Math.round(r.score * 100)}%`,
  },
  {
    id: "accuracy",
    header: "Accuracy",
    width: "72px",
    numeric: true,
    hideBelow: 360,
    render: (r) => `${Math.round(r.accuracy)}%`,
  },
];

/** Openings met twice or more, the most played first. */
export function Openings({ profile }: { profile: Profile }) {
  if (!profile.openings.length) return null;
  return (
    <Section title="Openings you meet">
      <DataTable
        label="Your score and accuracy by opening"
        columns={COLUMNS}
        rows={profile.openings.slice(0, 8)}
        getKey={(r) => `${r.side}|${r.name}`}
      />
    </Section>
  );
}

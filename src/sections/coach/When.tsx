import { styled } from "@mui/material/styles";
import { ProgressBar, Section } from "@/components/ui";
import {
  CLOCK_BANDS,
  PHASES,
  type ClockBand,
  type Phase,
  type Profile,
  type Tally,
} from "@/lib/insights";
import { errorRate, standsOut } from "./words";

const PHASE_NAME: Record<Phase, string> = {
  opening: "Opening",
  middlegame: "Middlegame",
  endgame: "Endgame",
};

const BAND_NAME: Record<ClockBand, string> = {
  plenty: "Over half your time",
  some: "Under half",
  low: "Under a tenth",
};

const Table = styled("table")({
  width: "100%",
  borderCollapse: "collapse",
  "& caption": {
    captionSide: "top",
    textAlign: "left",
    paddingBottom: "var(--space-xs)",
    fontSize: "var(--text-md)",
    lineHeight: 1.5,
    color: "var(--color-ink-2)",
    textWrap: "pretty",
  },
  "& th": {
    padding: "var(--space-xs) 0",
    fontSize: "var(--text-md)",
    fontWeight: 400,
    textAlign: "left",
    whiteSpace: "nowrap",
    color: "var(--color-ink)",
  },
  "& td": { padding: "var(--space-xs) 0 var(--space-xs) var(--space-md)" },
  "& .bar": { width: "42%" },
  "& .n": {
    width: "4ch",
    textAlign: "right",
    fontVariantNumeric: "tabular-nums",
    color: "var(--color-ink)",
  },
  "& + &": { marginTop: "var(--space-lg)" },
});

function Rates<K extends string>({
  keys,
  names,
  tallies,
  caption,
}: {
  keys: readonly K[];
  names: Record<K, string>;
  tallies: Record<K, Tally>;
  caption: string;
}) {
  const rows = keys.map((key) => ({ key, rate: errorRate(tallies[key]) }));
  const most = Math.max(1, ...rows.map((r) => r.rate ?? 0));
  return (
    <Table>
      <caption>{caption}</caption>
      <tbody>
        {rows.map(({ key, rate }) => (
          <tr
            key={key}
            title={`${tallies[key].errors} errors in ${tallies[key].moves} moves`}
          >
            <th scope="row">{names[key]}</th>
            <td className="bar">
              {rate !== undefined && (
                <ProgressBar
                  value={(rate / most) * 100}
                  color="var(--q-mistake)"
                />
              )}
            </td>
            <td className="n">
              {rate === undefined ? (
                <span title="Too few moves to say">–</span>
              ) : (
                rate.toFixed(rate < 10 ? 1 : 0)
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

/** Errors per hundred moves, by part of the game and by time left. */
export function When({ profile }: { profile: Profile }) {
  const { phases, clock } = profile;
  const phase = standsOut(
    PHASES.map((key) => ({ key, rate: errorRate(phases[key]) }))
  );
  const band =
    clock &&
    standsOut(CLOCK_BANDS.map((key) => ({ key, rate: errorRate(clock[key]) })));
  return (
    <Section title="When it happens" note="Errors per 100 moves">
      <Rates
        keys={PHASES}
        names={PHASE_NAME}
        tallies={phases}
        caption={
          phase
            ? `Your ${phase} is where most goes wrong.`
            : "No part of the game stands out."
        }
      />
      {clock && (
        <Rates
          keys={CLOCK_BANDS}
          names={BAND_NAME}
          tallies={clock}
          caption={
            band === "low"
              ? "Most errors come when your clock runs down. Spend less time early."
              : band === "plenty"
                ? "You err most with plenty of time left. Slow down."
                : "By the time left on your clock."
          }
        />
      )}
    </Section>
  );
}

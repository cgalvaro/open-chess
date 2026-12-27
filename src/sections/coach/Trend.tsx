import { styled } from "@mui/material/styles";
import { useEffect, useRef, useState } from "react";
import { Section } from "@/components/ui";
import type { Profile } from "@/lib/insights";

const HEIGHT = 180;
const PAD = { top: 12, right: 44, bottom: 8, left: 2 };
const WINDOW = 5;

const Plot = styled("div")({
  position: "relative",
  "& svg": { display: "block", overflow: "visible", touchAction: "pan-y" },
  "& .grid": { stroke: "var(--color-rule-2)", strokeWidth: 1 },
  "& .axis": { fill: "var(--color-muted)", fontSize: 13 },
  "& .game": { fill: "var(--color-muted)", opacity: 0.55 },
  "& .line": {
    fill: "none",
    stroke: "var(--color-accent)",
    strokeWidth: 2,
    strokeLinejoin: "round",
    strokeLinecap: "round",
  },
  "& .end": {
    fill: "var(--color-accent)",
    stroke: "var(--color-paper)",
    strokeWidth: 2,
  },
  "& .cross": { stroke: "var(--color-rule)", strokeWidth: 1 },
});

const Said = styled("p")({
  margin: "var(--space-xs) 0 0",
  fontSize: "var(--text-md)",
  lineHeight: 1.5,
  color: "var(--color-ink-2)",
  fontVariantNumeric: "tabular-nums",
});

/** Average of the last few games up to each one. */
export const runningAverage = (values: number[], size = WINDOW): number[] =>
  values.map((_, i) => {
    const part = values.slice(Math.max(0, i - size + 1), i + 1);
    return part.reduce((a, b) => a + b, 0) / part.length;
  });

/** "Up from 71 to 78": the first and the last games compared, when both exist. */
const compare = (values: number[]) => {
  if (values.length < WINDOW * 2) return undefined;
  const mean = (list: number[]) =>
    list.reduce((a, b) => a + b, 0) / list.length;
  const from = Math.round(mean(values.slice(0, WINDOW)));
  const to = Math.round(mean(values.slice(-WINDOW)));
  if (Math.abs(to - from) < 2) return `Steady around ${to}%.`;
  return `${to > from ? "Up" : "Down"} from ${from}% to ${to}%.`;
};

/** Accuracy game by game (dots) and the average of five (line). */
export function Trend({ trend }: { trend: Profile["trend"] }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [over, setOver] = useState<number>();

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.round(entry.contentRect.width))
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (trend.length < WINDOW) return null;
  const values = trend.map((t) => t.accuracy);
  const average = runningAverage(values);
  const low = Math.max(0, Math.floor((Math.min(...values) - 4) / 10) * 10);
  const inner = Math.max(0, width - PAD.left - PAD.right);
  const x = (i: number) => PAD.left + (inner * i) / (values.length - 1);
  const y = (v: number) =>
    PAD.top + (HEIGHT - PAD.top - PAD.bottom) * (1 - (v - low) / (100 - low));
  const ticks = [low, Math.round((low + 100) / 2), 100];
  const last = values.length - 1;
  const at = over ?? last;

  return (
    <Section title="Accuracy" note={`${trend.length} games, oldest first`}>
      <Plot ref={box}>
        <svg
          width={width || "100%"}
          height={HEIGHT}
          role="img"
          aria-label={`Accuracy over ${trend.length} games. ${compare(values) ?? ""}`}
          onPointerMove={(e) => {
            const left = e.currentTarget.getBoundingClientRect().left;
            const i = Math.round(
              ((e.clientX - left - PAD.left) / Math.max(1, inner)) * last
            );
            setOver(Math.max(0, Math.min(last, i)));
          }}
          onPointerLeave={() => setOver(undefined)}
        >
          {width > 0 && (
            <>
              {ticks.map((t) => (
                <g key={t}>
                  <line
                    className="grid"
                    x1={PAD.left}
                    x2={width - PAD.right}
                    y1={y(t)}
                    y2={y(t)}
                  />
                  <text
                    className="axis"
                    x={width}
                    y={y(t) + 4}
                    textAnchor="end"
                  >
                    {t}%
                  </text>
                </g>
              ))}
              {over !== undefined && (
                <line
                  className="cross"
                  x1={x(at)}
                  x2={x(at)}
                  y1={PAD.top}
                  y2={HEIGHT - PAD.bottom}
                />
              )}
              {values.map((v, i) => (
                <circle
                  key={trend[i].id}
                  className="game"
                  cx={x(i)}
                  cy={y(v)}
                  r={values.length > 60 ? 2.5 : 4}
                />
              ))}
              <path
                className="line oc-draw"
                pathLength={1}
                d={average
                  .map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`)
                  .join("")}
              />
              <circle className="end" cx={x(at)} cy={y(average[at])} r={5} />
            </>
          )}
        </svg>
      </Plot>
      <Said>
        {over !== undefined
          ? `Game ${over + 1}: ${values[over].toFixed(0)}%. Average of five up to it: ${average[over].toFixed(0)}%.`
          : `${compare(values) ?? "Each dot is a game."} The line is the average of the last five games.`}
      </Said>
    </Section>
  );
}

import { Box } from "@mui/material";
import { useAtomValue } from "jotai";
import LinearProgressBar from "@/components/LinearProgressBar";
import { Meta } from "@/components/ui";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { usePlayersData } from "@/hooks/usePlayersData";
import {
  evaluationProgressAtom,
  gameAtom,
  gameLoadedAtom,
  treeAtom,
} from "../states";
import { countMoves } from "@/lib/tree";
import AnalyzeButton from "./analyzeButton";
import LoadGame from "./loadGame";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const formatResult = (result?: string) => {
  if (!result || result === "*" || result === "?") return undefined;
  return result.replace(/1\/2/g, "½");
};

/** "1858.11.02" to "2 Nov 1858"; a partial date keeps what it has. */
const formatDate = (date?: string) => {
  if (!date || date === "?") return undefined;
  const [y, m, d] = date.split(/[.\-/]/);
  if (!y || y.includes("?")) return undefined;
  const month = Number(m);
  if (!m || m.includes("?") || !(month >= 1 && month <= 12)) return y;
  const monthName = MONTHS[month - 1];
  if (!d || d.includes("?")) return `${monthName} ${y}`;
  return `${Number(d)} ${monthName} ${y}`;
};

const formatSite = (site?: string) => {
  if (!site || site === "?") return undefined;
  return site.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
};

/**
 * Panel header: what is on the board (players, result, where and when), and
 * the load and analyse actions. Before a game it says what the screen is for
 * and offers the one action that fills it.
 * Mount it once: AnalyzeButton owns the analysis engine.
 */
export default function PanelHeader() {
  const evaluationProgress = useAtomValue(evaluationProgressAtom);
  const game = useAtomValue(gameAtom);
  const tree = useAtomValue(treeAtom);
  const gameLoaded = useAtomValue(gameLoadedAtom);
  const { gameFromUrl } = useGameDatabase();
  const { white, black } = usePlayersData(gameAtom);
  const headers = game.getHeaders();

  const hasPlayers =
    gameFromUrl !== undefined || (!!headers.White && headers.White !== "?");
  const hasGame = hasPlayers || gameLoaded;
  const freePlay = !hasGame && countMoves(tree) > 0;

  const result = formatResult(gameFromUrl?.result || headers.Result);
  const termination = gameFromUrl?.termination || headers.Termination;
  const facts = [
    [result, termination && termination !== "?" ? termination : undefined]
      .filter(Boolean)
      .join(" "),
    formatSite(gameFromUrl?.site || headers.Site),
    formatDate(gameFromUrl?.date || headers.Date),
  ].filter(Boolean);

  const title = hasPlayers
    ? `${white.name} vs ${black.name}`
    : hasGame
      ? "Game"
      : freePlay
        ? "Your analysis"
        : "Analysis";

  return (
    <Box
      component="header"
      sx={{
        display: "grid",
        gap: "var(--space-sm)",
        paddingBottom: "var(--space-lg)",
        minWidth: 0,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Box
          component="h1"
          title={title}
          sx={{
            margin: 0,
            fontFamily: "var(--font-display)",
            fontWeight: "var(--display-weight)",
            fontSize: "var(--text-xl)",
            lineHeight: 1.2,
            letterSpacing: "var(--tracking-display)",
            color: "var(--color-ink)",
            minWidth: 0,
            overflowWrap: "break-word",
            // Long names keep to two lines; the strips show them in full.
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            "@container review-panel (max-width: 399px)": {
              fontSize: "var(--text-lg)",
            },
          }}
        >
          {title}
        </Box>
        {facts.length > 0 ? (
          <Meta style={{ marginTop: 4 }}>{facts.join(", ")}</Meta>
        ) : !hasGame && !freePlay ? (
          <Meta style={{ marginTop: 6, maxWidth: "48ch" }}>
            Load a game and the engine marks every move, then says in plain
            words where it turned. It runs on this device; nothing is uploaded.
          </Meta>
        ) : null}
      </Box>

      {/* Always mounted: AnalyzeButton owns the engine. Both hide while a review runs. */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-2xs)",
          flexWrap: "wrap",
          marginLeft: "calc(-1 * var(--space-2xs))",
          "&:empty": { display: "none" },
          // 40 px buttons with a 44 px hit area.
          "& .MuiButton-root::after": {
            content: '""',
            position: "absolute",
            inset: "-2px 0",
          },
        }}
      >
        <LoadGame />
        <AnalyzeButton />
      </Box>
      <LinearProgressBar
        value={evaluationProgress}
        label="Reviewing the game"
      />
    </Box>
  );
}

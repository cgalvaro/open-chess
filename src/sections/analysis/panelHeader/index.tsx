import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useAtomValue } from "jotai";
import LinearProgressBar from "@/components/LinearProgressBar";
import {
  Card,
  GameOutcome,
  Illustration,
  Meta,
  ResultBadge,
  UiIcon,
  VisuallyHidden,
} from "@/components/ui";
import { pieceSetAtom } from "@/components/board/states";
import { assetPath } from "@/lib/assetPath";
import { isMyName } from "@/sections/settings/accountsStore";
import { ownerSide } from "../orientation";
import RecentShortcuts from "./recentShortcuts";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { usePlayersData } from "@/hooks/usePlayersData";
import {
  currentPositionAtom,
  evaluationProgressAtom,
  gameAtom,
  gameEvalAtom,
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

const headingSx = (size: string) => ({
  margin: 0,
  fontFamily: "var(--font-display)",
  fontWeight: "var(--display-weight)",
  fontSize: size,
  lineHeight: 1.2,
  letterSpacing: "var(--tracking-display)",
  color: "var(--color-ink)",
  minWidth: 0,
  overflowWrap: "break-word" as const,
});

const ResultChip = styled("span")({
  flex: "none",
  display: "inline-grid",
  placeItems: "center",
  minWidth: 44,
  height: 44,
  padding: "0 10px",
  borderRadius: "var(--radius-sm)",
  background: "var(--color-paper-3)",
  fontFamily: "var(--font-mono)",
  fontSize: "var(--text-sm)",
  fontWeight: 600,
  color: "var(--color-ink)",
});

/** The result from the owner's point of view, when the owner is in the game. */
const ownerOutcome = (
  result: string | undefined,
  side: "white" | "black" | undefined
): GameOutcome | undefined => {
  if (!result || !side) return undefined;
  if (result === "½-½") return "draw";
  if (result === "1-0") return side === "white" ? "win" : "loss";
  if (result === "0-1") return side === "black" ? "win" : "loss";
  return undefined;
};

/** One player: the side's king on a tile, the name, the rating. */
function PlayerLine({
  side,
  player,
}: {
  side: "w" | "b";
  player: { name: string; rating?: number };
}) {
  const pieceSet = useAtomValue(pieceSetAtom);
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: "var(--space-xs)",
        minWidth: 0,
      }}
    >
      <Box
        aria-hidden
        sx={{
          width: 28,
          height: 28,
          flex: "none",
          borderRadius: "var(--radius-sm)",
          backgroundColor: "var(--sq-light)",
          backgroundImage: `url(${assetPath(`/piece/${pieceSet}/${side}K.svg`)})`,
          backgroundSize: "78%",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      />
      <Box
        title={player.name}
        sx={{
          minWidth: 0,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          fontWeight: 600,
          color: "var(--color-ink)",
        }}
      >
        {player.name}
      </Box>
      {player.rating ? (
        <Box
          sx={{
            flex: "none",
            fontSize: "var(--text-sm)",
            color: "var(--color-muted)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {player.rating}
        </Box>
      ) : null}
    </Box>
  );
}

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
  const position = useAtomValue(currentPositionAtom);
  const reviewed = !!useAtomValue(gameEvalAtom);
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

  const outcome = ownerOutcome(
    result,
    ownerSide(white.name, black.name, isMyName)
  );
  const opening = position?.eval?.opening || position?.opening;

  const empty = !hasGame && !freePlay;

  // One stable tree: LoadGame and AnalyzeButton own effects (loading from the
  // address, the engine) and must not remount when a game arrives.
  return (
    <Box
      component="header"
      sx={{ display: "grid", gap: "var(--space-sm)", minWidth: 0 }}
    >
      <Card
        padding={empty ? "lg" : reviewed ? "sm" : "md"}
        style={{ display: "grid", gap: "var(--space-sm)" }}
      >
        <Box
          data-reviewed={reviewed ? "" : undefined}
          sx={{
            display: "grid",
            gap: "var(--space-sm)",
            minWidth: 0,
            // Wide panel after a review: the summary below already names both
            // players (and the board their ratings), so the header keeps only
            // the result beside the actions, giving its row to the moves.
            "@container review-panel (min-width: 1px)": {
              "&[data-reviewed]": {
                gridTemplateColumns: "minmax(0, 1fr) auto",
                alignItems: "center",
                "& .header-players": { display: "none" },
                "& .header-who": { gridColumn: 2, gridRow: 1 },
                "& .header-actions": {
                  gridColumn: 1,
                  gridRow: 1,
                  // One row: the two actions never stack.
                  flexWrap: "nowrap",
                  "& .MuiButton-root": { whiteSpace: "nowrap", flex: "none" },
                },
              },
            },
          }}
        >
          {empty && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: "var(--space-md)",
                minWidth: 0,
              }}
            >
              <Box
                aria-hidden
                sx={{
                  flex: "none",
                  lineHeight: 0,
                  "& svg": { display: "block" },
                }}
              >
                <Illustration name="review" size={92} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Box component="h1" sx={headingSx("var(--text-xl)")}>
                  {title}
                </Box>
                <Meta style={{ marginTop: 4 }}>
                  Load a game and the engine marks every move, then says in
                  plain words where it turned. It runs on this device; nothing
                  is uploaded.
                </Meta>
              </Box>
            </Box>
          )}
          {hasPlayers && (
            <>
              <VisuallyHidden as="h1">{title}</VisuallyHidden>
              <Box
                className="header-who"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: "var(--space-sm)",
                  minWidth: 0,
                }}
              >
                <Box
                  className="header-players"
                  sx={{ flex: 1, minWidth: 0, display: "grid", gap: "4px" }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "wrap",
                      columnGap: "var(--space-md)",
                      rowGap: "6px",
                      minWidth: 0,
                      "& > *": { flex: "0 1 auto" },
                    }}
                  >
                    <PlayerLine side="w" player={white} />
                    <PlayerLine side="b" player={black} />
                  </Box>
                  {facts.length > 0 && (
                    <Meta
                      sx={{
                        // Wraps rather than cutting the termination or site.
                        overflowWrap: "anywhere",
                        // The wide panel keeps the header to the players.
                        "@container review-panel (min-width: 1px)": {
                          display: "none",
                        },
                      }}
                    >
                      {facts.join(", ")}
                    </Meta>
                  )}
                </Box>
                {outcome ? (
                  <ResultBadge outcome={outcome} size={reviewed ? 36 : 44} />
                ) : result ? (
                  <ResultChip
                    title="Result"
                    style={reviewed ? { height: 36 } : undefined}
                  >
                    {result}
                  </ResultChip>
                ) : null}
              </Box>
            </>
          )}
          {!hasPlayers && !empty && (
            <Box component="h1" sx={headingSx("var(--text-lg)")} title={title}>
              {title}
            </Box>
          )}
          {!hasPlayers && facts.length > 0 && <Meta>{facts.join(", ")}</Meta>}
          {opening && hasPlayers && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: "var(--space-xs)",
                minWidth: 0,
                fontSize: "var(--text-sm)",
                color: "var(--color-ink-2)",
                // Wide panels already show the opening above the moves.
                "@container review-panel (min-width: 1px)": { display: "none" },
              }}
              title={opening}
            >
              <UiIcon name="book" size={16} />
              <span>{opening}</span>
            </Box>
          )}
          <Box
            className="header-actions"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-xs)",
              flexWrap: "wrap",
              "&:empty": { display: "none" },
              "@container review-panel (min-width: 1px)": {
                "& .MuiButton-root": { height: 40 },
              },
              ...(empty && {
                "& > *": { flex: "1 1 100%" },
                "& .MuiButton-root": { width: "100%" },
              }),
            }}
          >
            <LoadGame hero={empty} />
            <AnalyzeButton />
          </Box>
        </Box>
      </Card>
      {empty && <RecentShortcuts />}
      <LinearProgressBar
        value={evaluationProgress}
        label="Reviewing the game"
      />
    </Box>
  );
}

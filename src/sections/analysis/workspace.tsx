import { Box, Tab, Tabs, useMediaQuery } from "@mui/material";
import { useAtom, useAtomValue } from "jotai";
import { ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Panel } from "@/components/ui";
import { shell } from "@/theme/tokens";
import Board from "./board";
import PanelHeader from "./panelHeader";
import PanelToolBar from "./panelToolbar";
import { ReviewSummary, ReviewVerdict } from "./review";
import PreviewBar from "./review/previewBar";
import { bestLinePreviewAtom } from "./review/previewState";
import EngineLines from "./panelBody/analysisTab/engineLines";
import GraphTab from "./panelBody/graphTab";
import ClassificationTab from "./panelBody/classificationTab";
import { cursorAtom, gameEvalAtom, treeAtom } from "./states";
import ReviewDoneCard from "./review/doneCard";
import { countMoves, getMainLineMoves, ROOT_ID } from "@/lib/tree";
import ExplorerSection, { AnalysisExplorer } from "./explorerSection";
import { useLinkedPosition } from "./hooks/useLinkedPosition";

/**
 * The stage fills the screen inside the shell: the board workspace pads by
 * --space-lg from 1200 px and by --space-md below.
 */
export const stageHeight = {
  height: "calc(100dvh - 2 * var(--space-lg))",
  [`@media (max-width: ${shell.railMax}px)`]: {
    height: "calc(100dvh - 2 * var(--space-md))",
  },
};

/** Two columns from the shell's desktop width; one column with tabs below. */
export const WIDE_QUERY = `(min-width: ${shell.mobileMax + 1}px)`;

type TabId = "review" | "engine" | "moves" | "explorer";

/** Below this viewport height the moves list keeps seven rows. */
const SHORT_SCREEN = 940;
/** Below this one, rows and gaps tighten so eight moves and an engine line fit. */
const COMPACT_SCREEN = 820;
/**
 * The moves list keeps room for its heading and a number of full moves: six
 * on tall screens (the engine lines below stay whole), seven under 940 px of
 * height and eight under 820.
 */
const MOVES_MIN_HEIGHT =
  "calc(80px + var(--moves-min-rows) * var(--move-row-h))";

function TabPanel({
  id,
  active,
  children,
}: {
  id: TabId;
  active: boolean;
  children: ReactNode;
}) {
  // Panels stay mounted: the header owns the analysis engine.
  return (
    <Box
      role="tabpanel"
      id={`analysis-tabpanel-${id}`}
      aria-labelledby={`analysis-tab-${id}`}
      hidden={!active}
      sx={{
        display: active ? "block" : "none",
        // Tall enough that a tab switch never shortens the page under the
        // reader (see the tab bar anchoring above).
        minHeight: "100dvh",
      }}
    >
      {children}
    </Box>
  );
}

/**
 * Analysis workspace. Wide: the stage (board, then the evaluation graph once
 * a review exists) beside the panel (what is loaded, the review verdict, the
 * moves, the engine, the toolbar). Narrow: the board, the toolbar, then
 * Review, Engine and Moves tabs.
 */
export default function AnalysisWorkspace() {
  const wide = useMediaQuery(WIDE_QUERY, { noSsr: true });
  const gameEval = useAtomValue(gameEvalAtom);
  const cursor = useAtomValue(cursorAtom);
  const tree = useAtomValue(treeAtom);
  const hasMoves = countMoves(tree) > 0;
  // Full-move rows of the main line, for the moves list's minimum height.
  const moveRows = Math.ceil(getMainLineMoves(tree).length / 2);
  const [tab, setTab] = useState<TabId>("review");
  const [preview, setPreview] = useAtom(bestLinePreviewAtom);
  // The explorer mounts on first use and then stays, keeping its tab.
  const [explorerSeen, setExplorerSeen] = useState(false);
  useLinkedPosition();

  // Switching tabs swaps panels of different heights; the page keeps the tab
  // bar where it was under the finger instead of jumping under the app bar.
  const tabsRef = useRef<HTMLDivElement>(null);
  const tabsTopBefore = useRef<number | null>(null);
  useLayoutEffect(() => {
    const before = tabsTopBefore.current;
    tabsTopBefore.current = null;
    const el = tabsRef.current;
    if (before === null || !el) return;
    const delta = el.getBoundingClientRect().top - before;
    if (Math.abs(delta) > 0.5) {
      window.scrollTo({ top: window.scrollY + delta, behavior: "instant" });
    }
  }, [tab]);

  if (wide) {
    return (
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) clamp(340px, 36%, 520px)",
          columnGap: { md: "var(--space-lg)", lg: "var(--space-xl)" },
          ...stageHeight,
          minHeight: 560,
        }}
      >
        <Box sx={{ minWidth: 0, minHeight: 0 }}>
          <Board withGraph justify="end" />
        </Box>

        <Box
          component="aside"
          aria-label="Review panel"
          sx={{
            minWidth: 0,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            containerType: "inline-size",
            containerName: "review-panel",
            "--move-row-h": "32px",
            "--moves-min-rows": 8,
            // Short screens (1440 by 900): seven rows.
            [`@media (max-height: ${SHORT_SCREEN}px)`]: {
              "--moves-min-rows": 8,
              "--move-row-h": "30px",
            },
            [`@media (max-height: ${COMPACT_SCREEN}px)`]: {
              "--move-row-h": "30px",
              "--moves-min-rows": 8,
              "& > header": { paddingBottom: "var(--space-md)" },
            },
          }}
        >
          <PanelHeader />
          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              gap: "var(--space-sm)",
              overflowY: "auto",
              // Focus returning to an edge control must never scroll sideways.
              overflowX: "hidden",
              scrollbarWidth: "thin",
              // Room for focus rings at the edges of the scroll area, and
              // below the last engine line so it never ends under the
              // controls' edge.
              padding: "2px 2px var(--space-md)",
              margin: "-2px -2px 0",
              // The summary follows the verdict at every height, so the
              // accuracy of both players is in view without scrolling; the
              // engine lines below are the part that scrolls.
              [`@media (max-height: ${COMPACT_SCREEN}px)`]: {
                gap: "var(--space-md)",
              },
            }}
          >
            <Box sx={{ order: 0, "&:empty": { display: "none" } }}>
              <ReviewVerdict />
            </Box>
            <Box
              data-order="summary"
              sx={{ order: 1, "&:empty": { display: "none" } }}
            >
              <ReviewSummary />
            </Box>
            {/* The moves take their own height and give it up first when
                the panel is short (down to the minimum rows), so the engine
                block always follows the last move instead of sitting at the
                bottom under empty space. */}
            <Box
              sx={{
                flex: hasMoves ? "0 1 auto" : "none",
                minHeight: hasMoves
                  ? `min(${MOVES_MIN_HEIGHT}, calc(80px + ${moveRows} * var(--move-row-h)))`
                  : 0,
                display: "flex",
                order: 2,
              }}
            >
              <ClassificationTab />
            </Box>
            <Box sx={{ order: 3, flex: "none" }}>
              <EngineLines />
            </Box>
            <Box sx={{ order: 5, flex: "none" }}>
              <ExplorerSection />
            </Box>
          </Box>
          <Box
            sx={{
              paddingTop: "var(--space-sm)",
              [`@media (max-height: ${COMPACT_SCREEN}px)`]: {
                paddingTop: "var(--space-sm)",
              },
            }}
          >
            <PanelToolBar />
          </Box>
        </Box>
      </Box>
    );
  }

  return (
    <Box
      sx={{ display: "flex", flexDirection: "column", gap: "var(--space-sm)" }}
    >
      {/* Full width inside the page gutters, like the game board: the
          players and a horizontal evaluation bar share one row above it. */}
      <Board compact fit="width" />

      <Box ref={tabsRef} sx={{ position: "relative" }}>
        <Tabs
          value={tab}
          onChange={(_, value: TabId) => {
            tabsTopBefore.current =
              tabsRef.current?.getBoundingClientRect().top ?? null;
            // A preview belongs to the review: another tab ends it.
            setPreview(undefined);
            setTab(value);
            if (value === "explorer") setExplorerSeen(true);
          }}
          aria-label="Analysis panels"
          variant="fullWidth"
          sx={{
            minHeight: 40,
            "& .MuiTab-root": { minHeight: 40, padding: "6px 4px" },
          }}
        >
          <Tab
            value="review"
            label="Review"
            id="analysis-tab-review"
            aria-controls="analysis-tabpanel-review"
          />
          <Tab
            value="engine"
            label="Engine"
            id="analysis-tab-engine"
            aria-controls="analysis-tabpanel-engine"
          />
          <Tab
            value="moves"
            label="Moves"
            id="analysis-tab-moves"
            aria-controls="analysis-tabpanel-moves"
          />
          <Tab
            value="explorer"
            label="Explorer"
            id="analysis-tab-explorer"
            aria-controls="analysis-tabpanel-explorer"
          />
        </Tabs>
        {/* While a line is previewed, its banner covers the tabs: nothing
            below the board moves, and the way back sits under the thumb. */}
        {preview && (
          <Box
            sx={{
              position: "absolute",
              inset: "-4px 0",
              zIndex: 2,
            }}
          >
            <PreviewBar compact />
          </Box>
        )}
      </Box>

      {/* Mounted for good: it owns the N, B, S and W keys. */}
      {gameEval && tab === "review" && cursor === ROOT_ID && <ReviewDoneCard />}
      {gameEval && (
        <Box
          sx={{
            display: tab === "review" && cursor !== ROOT_ID ? "block" : "none",
          }}
        >
          <ReviewVerdict compact />
        </Box>
      )}

      <TabPanel id="review" active={tab === "review"}>
        {/* The review leads once it exists; order keeps PanelHeader mounted. */}
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--space-lg)",
            paddingTop: "var(--space-sm)",
          }}
        >
          <Box sx={{ order: gameEval ? 3 : 0 }}>
            <PanelHeader />
          </Box>
          {gameEval && (
            <>
              <Box sx={{ order: 1 }}>
                <Panel padding="md">
                  <GraphTab height={56} />
                </Panel>
              </Box>
              <Box sx={{ order: 2 }}>
                <ReviewSummary />
              </Box>
            </>
          )}
        </Box>
      </TabPanel>
      <TabPanel id="engine" active={tab === "engine"}>
        <Box sx={{ paddingTop: "var(--space-sm)" }}>
          <EngineLines />
        </Box>
      </TabPanel>
      <TabPanel id="moves" active={tab === "moves"}>
        <Box
          sx={{
            height: "50dvh",
            display: "flex",
            paddingTop: "var(--space-sm)",
          }}
        >
          <ClassificationTab />
        </Box>
      </TabPanel>
      <TabPanel id="explorer" active={tab === "explorer"}>
        <Box sx={{ paddingTop: "var(--space-sm)" }}>
          {explorerSeen && <AnalysisExplorer />}
        </Box>
      </TabPanel>
      {/* Keeps the last content clear of the docked navigation bar. */}
      {hasMoves && <Box aria-hidden sx={{ height: 64 }} />}
      {/* Docked over the tab bar; last in the column so it adds no gap and
          comes last in the tab order, where it sits on screen. */}
      <PanelToolBar compact />
    </Box>
  );
}

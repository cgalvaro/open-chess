import { Box, Button, useMediaQuery } from "@mui/material";
import NextLink from "next/link";
import { useRef } from "react";
import type { BoardHandle } from "@/components/board";
import { EmptyState, Meta, Panel } from "@/components/ui";
import { stageHeight, WIDE_QUERY } from "@/sections/analysis/workspace";
import Board from "./board";
import PlayPanel from "./panel";
import { usePlayController } from "./usePlayController";

/** A page-level message inside the workspace (loading, empty, error, conflict). */
function Notice({ children }: { children: React.ReactNode }) {
  return (
    <Box
      sx={{ maxWidth: 640, marginX: "auto", paddingTop: "var(--space-2xl)" }}
    >
      {children}
    </Box>
  );
}

/**
 * The game against a bot: the board beside the side panel, the same stage as
 * Analysis. Stacks under the shell's desktop width.
 */
export default function PlayWorkspace() {
  const wide = useMediaQuery(WIDE_QUERY, { noSsr: true });
  const boardRef = useRef<BoardHandle>(null);
  const controller = usePlayController(boardRef);
  const { phase, session } = controller;

  if (phase.kind === "loading") {
    return (
      <Notice>
        <Meta role="status" style={{ margin: 0 }}>
          Setting up the board
        </Meta>
      </Notice>
    );
  }
  if (phase.kind === "error") {
    return (
      <Notice>
        <EmptyState
          icon="info"
          title="This game could not start"
          description={phase.message}
          actions={
            <Button variant="contained" component={NextLink} href="/play">
              Back to ladder
            </Button>
          }
          size="card"
          align="start"
        />
      </Notice>
    );
  }
  if (phase.kind === "empty") {
    return (
      <Notice>
        <EmptyState
          icon="ladder"
          title="No game in progress"
          description="Pick your next opponent on the ladder, or start a custom game there."
          actions={
            <Button variant="contained" component={NextLink} href="/play">
              Go to the ladder
            </Button>
          }
          size="card"
          align="start"
        />
      </Notice>
    );
  }
  if (phase.kind === "conflict") {
    return (
      <Notice>
        <Panel as="section" aria-labelledby="conflict-title">
          <Box sx={{ display: "grid", gap: "var(--space-md)" }}>
            <Box
              component="h1"
              id="conflict-title"
              sx={{
                margin: 0,
                fontFamily: "var(--font-display)",
                fontWeight: "var(--display-weight)",
                fontSize: "var(--text-xl)",
                letterSpacing: "var(--tracking-display)",
                color: "var(--color-ink)",
              }}
            >
              You have a game in progress
            </Box>
            <Meta style={{ margin: 0 }}>
              Your game against {phase.stored.opponentName} is waiting,{" "}
              {phase.stored.moves.length} moves in. Finish it first, or resign
              it to start the new one.{" "}
              {phase.stored.mode === "custom"
                ? "It is saved as a loss."
                : "A resigned game counts as a loss."}
            </Meta>
            <Box
              sx={{ display: "flex", gap: "var(--space-xs)", flexWrap: "wrap" }}
            >
              <Button variant="contained" onClick={controller.resumeStored}>
                Resume that game
              </Button>
              <Button variant="outlined" onClick={controller.replaceStored}>
                Resign it and start
              </Button>
            </Box>
          </Box>
        </Panel>
      </Notice>
    );
  }
  if (!session) return null;

  if (!wide) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-sm)",
        }}
      >
        <Box
          sx={{
            width: "100%",
            // Capped so status, moves and Resign fit on a tablet in portrait.
            maxWidth: "max(300px, min(calc(74dvh - 40px), 560px))",
            marginX: "auto",
          }}
        >
          <Board
            ref={boardRef}
            session={session}
            thinking={controller.thinking}
            compact
            fit="width"
          />
        </Box>
        {/* Board first, then the panel, before and after the end: the
            result opens the panel, right under the final position. */}
        <Box sx={{ paddingX: "var(--space-xs)" }}>
          <PlayPanel session={session} controller={controller} compact />
        </Box>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) clamp(320px, 32%, 440px)",
        columnGap: { md: "var(--space-lg)", lg: "var(--space-xl)" },
        ...stageHeight,
        minHeight: 520,
      }}
    >
      <Box sx={{ minWidth: 0, minHeight: 0 }}>
        <Board
          ref={boardRef}
          session={session}
          thinking={controller.thinking}
          justify="end"
        />
      </Box>
      <Box
        component="aside"
        aria-label="Game panel"
        sx={{
          minWidth: 0,
          minHeight: 0,
          overflowY: "auto",
          scrollbarWidth: "thin",
        }}
      >
        <PlayPanel session={session} controller={controller} />
      </Box>
    </Box>
  );
}

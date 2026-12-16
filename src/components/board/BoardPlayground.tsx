import { Box, Button, FormControlLabel, Switch } from "@mui/material";
import { Chess, Move } from "chess.js";
import { atom, useAtomValue, useSetAtom } from "jotai";
import { useRef, useState } from "react";
import { Meta, PageHeader, Section } from "@/components/ui";
import { Color } from "@/types/enums";
import Board, { BoardHandle } from "./index";

/**
 * Developer playground for the Board props that puzzles, lessons, the
 * explorer and bots rely on. Rendered at /dev/board; not linked in the app.
 */

// A short tactic: White to play Qxf7#.
const PUZZLE_FEN =
  "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";
const SOLUTION = "h5f7";

const puzzleAtom = atom(new Chess(PUZZLE_FEN));

// A pawn one step from promotion, for the picker.
const PROMOTION_FEN = "4k3/1P6/8/8/8/8/6PP/6K1 w - - 0 1";
const promotionAtom = atom(new Chess(PROMOTION_FEN));

export default function BoardPlayground() {
  const setGame = useSetAtom(puzzleAtom);
  const setPromotionGame = useSetAtom(promotionAtom);
  const game = useAtomValue(puzzleAtom);
  const ref = useRef<BoardHandle>(null);
  const [feedback, setFeedback] = useState("White to move and mate in one.");
  const [interactive, setInteractive] = useState(true);
  const [compact, setCompact] = useState(false);
  const [hidePlayers, setHidePlayers] = useState(true);

  const onMoveAttempt = (move: Move) => {
    const uci = `${move.from}${move.to}${move.promotion ?? ""}`;
    if (uci !== SOLUTION) {
      setFeedback(`${move.san} is not it. Look at f7.`);
      return false;
    }
    setFeedback(`${move.san} is mate.`);
    return true;
  };

  return (
    <Box sx={{ display: "grid", gap: "var(--space-xl)", maxWidth: 1100 }}>
      <PageHeader
        title="Board playground"
        description="The Board props that puzzles, lessons, the explorer and bots use."
      />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            md: "minmax(0,1fr) 320px",
          },
          gap: "var(--space-xl)",
        }}
      >
        <Box sx={{ height: { xs: 440, md: 560 } }}>
          <Board
            ref={ref}
            id="playground"
            gameAtom={puzzleAtom}
            canPlay={Color.White}
            fit="contain"
            interactive={interactive}
            compact={compact}
            hidePlayers={hidePlayers}
            onMoveAttempt={onMoveAttempt}
            arrows={[
              { from: "c4", to: "f7", kind: "idea" },
              { from: "f6", to: "h5", kind: "bad" },
              { from: "d2", to: "d4", kind: "alternative" },
            ]}
            squareMarks={[
              { square: "f7", ring: true },
              { square: "h5", highlight: "hint", badge: "best" },
              { square: "e2", ghost: "wQ" },
              { square: "c6", badge: "blunder", highlight: "bad" },
            ]}
            playerExtras={{
              black: { subtitle: "Puzzle opponent", clock: "5:00" },
              white: { subtitle: "You", clock: "4:12", clockRunning: true },
            }}
          />
        </Box>

        <Box
          sx={{
            display: "grid",
            gap: "var(--space-sm)",
            alignContent: "start",
          }}
        >
          <Box
            role="status"
            data-testid="playground-feedback"
            sx={{ fontWeight: 600, color: "var(--color-ink)" }}
          >
            {feedback}
          </Box>
          <Meta
            data-testid="playground-fen"
            style={{
              fontFamily: "var(--font-outlier)",
              fontSize: "var(--text-xs)",
              overflowWrap: "anywhere",
            }}
          >
            {game.fen()}
          </Meta>
          <FormControlLabel
            control={
              <Switch
                checked={interactive}
                onChange={(e) => setInteractive(e.target.checked)}
              />
            }
            label="Interactive"
          />
          <FormControlLabel
            control={
              <Switch
                checked={compact}
                onChange={(e) => setCompact(e.target.checked)}
              />
            }
            label="Compact"
          />
          <FormControlLabel
            control={
              <Switch
                checked={hidePlayers}
                onChange={(e) => setHidePlayers(e.target.checked)}
              />
            }
            label="Hide players"
          />
          <Button
            variant="outlined"
            onClick={() => ref.current?.animateMove("Nf3")}
          >
            Animate Nf3 from code
          </Button>
          <Button
            variant="text"
            onClick={() => {
              setGame(new Chess(PUZZLE_FEN));
              setFeedback("White to move and mate in one.");
            }}
          >
            Reset
          </Button>
        </Box>
      </Box>

      <Section
        title="Promotion"
        note="Move the pawn to b8, by drag or by click"
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              md: "minmax(0, 360px) auto",
            },
            gap: "var(--space-xl)",
            alignItems: "start",
          }}
        >
          <Board
            id="playground-promotion"
            gameAtom={promotionAtom}
            canPlay={Color.White}
            hidePlayers
          />
          <Button
            variant="text"
            onClick={() => setPromotionGame(new Chess(PROMOTION_FEN))}
          >
            Reset promotion
          </Button>
        </Box>
      </Section>
    </Box>
  );
}

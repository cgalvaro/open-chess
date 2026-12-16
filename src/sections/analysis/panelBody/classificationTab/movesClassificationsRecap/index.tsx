import { Box } from "@mui/material";
import { useAtomValue } from "jotai";
import { usePlayersData } from "@/hooks/usePlayersData";
import { MoveClassification } from "@/types/enums";
import { gameAtom, gameEvalAtom } from "../../../states";
import ClassificationRow, { RECAP_COLUMNS } from "./classificationRow";

/** Move types in the order the table lists them (forced is never listed). */
export const sortedMoveClassfications: MoveClassification[] = [
  MoveClassification.Splendid,
  MoveClassification.Perfect,
  MoveClassification.Best,
  MoveClassification.Excellent,
  MoveClassification.Okay,
  MoveClassification.Opening,
  MoveClassification.Inaccuracy,
  MoveClassification.Mistake,
  MoveClassification.Blunder,
];

const headCell = {
  fontSize: "var(--text-sm)",
  fontWeight: 500,
  color: "var(--color-muted)",
} as const;

const nameCell = {
  ...headCell,
  textAlign: "right",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
} as const;

/** How many moves of each type each player made, once a game is reviewed. */
export default function MovesClassificationsRecap() {
  const gameEval = useAtomValue(gameEvalAtom);
  const { white, black } = usePlayersData(gameAtom);

  if (!gameEval || gameEval.positions.length === 0) return null;

  return (
    <Box
      role="table"
      aria-label="Move types per player"
      sx={{
        marginTop: "var(--space-xs)",
        marginInline: "calc(-1 * var(--row-pad-x))",
      }}
    >
      <Box
        role="row"
        sx={{
          display: "grid",
          gridTemplateColumns: RECAP_COLUMNS,
          alignItems: "center",
          minHeight: 32,
          padding: "0 var(--row-pad-x)",
        }}
      >
        <Box role="columnheader" sx={headCell}>
          Move type
        </Box>
        <Box role="columnheader" sx={nameCell} title={white.name}>
          {white.name}
        </Box>
        <Box role="columnheader" sx={nameCell} title={black.name}>
          {black.name}
        </Box>
      </Box>
      {sortedMoveClassfications.map((classification) => (
        <ClassificationRow
          key={classification}
          classification={classification}
        />
      ))}
    </Box>
  );
}

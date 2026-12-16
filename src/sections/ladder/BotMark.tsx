import { Box } from "@mui/material";
import { useAtomValue } from "jotai";
import { pieceSetAtom } from "@/components/board/states";
import { assetPath } from "@/lib/assetPath";
import { botMarkPiece } from "./labels";

export interface BotMarkProps {
  botId: string;
  /** Tile size in px. Default 40. */
  size?: number;
  /** Locked bots fade back. */
  locked?: boolean;
}

/**
 * A bot's mark: its own piece on a light board square, so every rung of the
 * ladder is easy to tell apart. Decorative; the name always sits beside it.
 */
export function BotMark({ botId, size = 40, locked = false }: BotMarkProps) {
  const pieceSet = useAtomValue(pieceSetAtom);
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        display: "inline-block",
        flex: "none",
        width: size,
        height: size,
        borderRadius:
          size >= 48 ? "var(--radius-card)" : "var(--radius-control)",
        backgroundColor: locked ? "var(--color-paper-3)" : "var(--sq-light)",
        backgroundImage: `url(${assetPath(`/piece/${pieceSet}/${botMarkPiece(botId)}.svg`)})`,
        backgroundSize: "74%",
        backgroundPosition: "center 60%",
        backgroundRepeat: "no-repeat",
        opacity: locked ? 0.55 : 1,
        filter: locked ? "grayscale(1)" : "none",
      }}
    />
  );
}

/** The side's king on a small light square: "You play White". */
export function SideTile({
  side,
  size = 26,
}: {
  side: "white" | "black";
  size?: number;
}) {
  const pieceSet = useAtomValue(pieceSetAtom);
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        display: "inline-block",
        width: size,
        height: size,
        flex: "none",
        borderRadius: "var(--radius-sm)",
        backgroundColor: "var(--sq-light)",
        backgroundSize: "80%",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundImage: `url(${assetPath(`/piece/${pieceSet}/${side === "white" ? "w" : "b"}K.svg`)})`,
      }}
    />
  );
}

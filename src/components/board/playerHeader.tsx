import { Box } from "@mui/material";
import { UiIcon, VisuallyHidden } from "@/components/ui";
import { atom, useAtomValue, type Atom, type PrimitiveAtom } from "jotai";
import type { Chess } from "chess.js";
import { useMemo } from "react";
import { assetPath } from "@/lib/assetPath";
import { getMaterialDifference } from "@/lib/chess";
import { getPaddedNumber } from "@/lib/helpers";
import { Color } from "@/types/enums";
import type { Player } from "@/types/game";
import CapturedPieces from "./capturedPieces";
import { pieceSetAtom } from "./states";
import { clockFor } from "./clock";
import type { PlayerStripExtras } from "./types";
export interface Props {
  player: Player;
  color: Color;
  gameAtom: PrimitiveAtom<Chess>;
  extras?: PlayerStripExtras;
  compact?: boolean;
  /** Mark the side to move (the clock turns ink). Default true. */
  showTurn?: boolean;
}
/** Height of one strip in px, shared with the board's size maths. */
export const STRIP_HEIGHT = { regular: 44, compact: 34 } as const;

/**
 * Player strip: the side's king on a soft tile (or the avatar), name and
 * rating, pieces taken with the material lead, and the clock on the right
 * when the PGN carries [%clk] comments or the caller passes one. The name
 * gives way first on a narrow strip. The running clock is ink-filled and
 * carries a clock glyph; the other sits on paper.
 */
export default function PlayerHeader({
  color,
  player,
  gameAtom,
  extras,
  compact = false,
  showTurn = true,
}: Props) {
  const game = useAtomValue(gameAtom);
  const pieceSet = useAtomValue(pieceSetAtom);
  const gameFen = game.fen();
  const isWhite = color === Color.White;
  const toMove = showTurn && game.turn() === color && !game.isGameOver();
  const captured = useMemo(() => {
    const opponent = isWhite ? "b" : "w";
    return game
      .history({ verbose: true })
      .filter((m) => m.color === color && m.captured)
      .map((m) => `${opponent}${(m.captured as string).toUpperCase()}`);
  }, [game, color, isWhite]);

  const pgnClock = useMemo(() => clockFor(game, color), [game, color]);
  const clock =
    extras?.clock ??
    (pgnClock
      ? `${pgnClock.hours ? `${pgnClock.hours}:` : ""}${getPaddedNumber(
          pgnClock.minutes
        )}:${getPaddedNumber(pgnClock.seconds)}${
          pgnClock.hours || pgnClock.minutes || pgnClock.seconds > 20
            ? ""
            : `.${pgnClock.tenths}`
        }`
      : undefined);
  const clockRunning = extras?.clockRunning ?? (toMove && !extras?.clock);

  const mark = compact ? 26 : 32;
  const sideLabel = isWhite ? "White" : "Black";

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: compact ? "var(--space-xs)" : "var(--space-sm)",
        height: compact ? STRIP_HEIGHT.compact : STRIP_HEIGHT.regular,
        minWidth: 0,
      }}
    >
      {player.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={player.avatarUrl}
          alt=""
          width={mark}
          height={mark}
          style={{
            flex: "none",
            objectFit: "cover",
            borderRadius: "var(--radius-control)",
          }}
        />
      ) : (
        // The side's king on a tile: who sits on this side.
        <Box
          aria-hidden
          sx={{
            width: mark,
            height: mark,
            flex: "none",
            borderRadius: compact
              ? "var(--radius-sm)"
              : "var(--radius-control)",
            // A light square of the board: both kings read on it, in both modes.
            backgroundColor: "var(--sq-light)",
            backgroundImage: `url(${assetPath(
              `/piece/${pieceSet}/${extras?.markPiece ?? (isWhite ? "wK" : "bK")}.svg`
            )})`,
            backgroundSize: "78%",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          }}
        />
      )}

      <Box sx={{ minWidth: 0, flex: "0 1 auto", lineHeight: 1.25 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "baseline",
            gap: "var(--space-xs)",
            minWidth: 0,
            whiteSpace: "nowrap",
          }}
        >
          <Box
            component="span"
            title={player.name}
            sx={{
              minWidth: 0,
              fontWeight: 600,
              fontSize: compact ? "var(--text-sm)" : "var(--text-md)",
              color: "var(--color-ink)",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {player.title && (
              <Box
                component="span"
                sx={{
                  marginRight: "0.35em",
                  color: "var(--color-accent)",
                }}
              >
                {player.title}
              </Box>
            )}
            {player.name}
          </Box>
          {!!player.rating && (
            <Box
              component="span"
              sx={{
                flex: "none",
                fontSize: compact ? "var(--text-xs)" : "var(--text-sm)",
                fontVariantNumeric: "tabular-nums",
                color: "var(--color-muted)",
              }}
            >
              {player.rating}
            </Box>
          )}
          <VisuallyHidden>
            {`, ${sideLabel}${toMove ? ", to move" : ""}`}
          </VisuallyHidden>
        </Box>
        {extras?.subtitle && !compact && (
          <Box
            component="span"
            sx={{
              display: "block",
              fontSize: "var(--text-xs)",
              color: "var(--color-muted)",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {extras.subtitle}
          </Box>
        )}
      </Box>

      {/* Captures sit right after the name and never squeeze it off the strip. */}
      <Box sx={{ flex: "none", minWidth: 0, maxWidth: "45%" }}>
        <CapturedPieces
          fen={gameFen}
          color={color}
          captured={captured}
          size={compact ? 15 : 19}
        />
      </Box>

      {clock !== undefined && (
        <Box
          role="timer"
          aria-label={`${sideLabel} clock ${typeof clock === "string" ? clock : ""}${clockRunning ? ", running" : ""}`}
          sx={{
            marginLeft: "auto",
            flex: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            fontFamily: "var(--font-outlier)",
            fontVariantNumeric: "tabular-nums",
            fontSize: compact ? "var(--text-sm)" : "var(--text-lg)",
            fontWeight: 500,
            lineHeight: 1,
            minWidth: compact ? 64 : 88,
            justifyContent: "flex-end",
            padding: compact ? "6px 8px" : "8px 12px",
            borderRadius: "var(--radius-control)",
            background: "var(--color-paper-2)",
            color: "var(--color-ink-2)",
            transition:
              "background-color var(--dur-micro) var(--ease-out), color var(--dur-micro) var(--ease-out)",
            ...(clockRunning && {
              background: "var(--color-ink)",
              color: "var(--color-paper)",
            }),
          }}
        >
          {clockRunning && (
            // The running clock carries a glyph, not only the fill.
            <Box
              component="span"
              aria-hidden
              sx={{ display: "inline-flex", opacity: 0.8 }}
            >
              <UiIcon name="clock" size={compact ? 13 : 15} />
            </Box>
          )}
          {clock}
        </Box>
      )}
    </Box>
  );
}

/** Height of the phone row that carries both players and the bar. */
export const PLAYERS_ROW_HEIGHT = 24;

/**
 * One player in the phone row above the board: the side's king on a small
 * tile and the name, which gives way first. `align` puts the tile on the
 * outer edge of the row.
 */
const NO_GAME: Atom<number> = atom(0);
const leadCache = new WeakMap<PrimitiveAtom<Chess>, Atom<number>>();
/** Derived material difference (white minus black) for a game atom. */
function leadAtom(gameAtom?: PrimitiveAtom<Chess>): Atom<number> {
  if (!gameAtom) return NO_GAME;
  const a = leadCache.get(gameAtom);
  if (!a) {
    const derived: Atom<number> = atom((get) =>
      getMaterialDifference(get(gameAtom).fen())
    );
    leadCache.set(gameAtom, derived);
    return derived;
  }
  return a;
}

export function PlayerTag({
  player,
  color,
  align = "start",
  gameAtom,
}: {
  player: Player;
  color: Color;
  align?: "start" | "end";
  /** When given, the material lead shows as "+2" after the name. */
  gameAtom?: PrimitiveAtom<Chess>;
}) {
  const pieceSet = useAtomValue(pieceSetAtom);
  const isWhite = color === Color.White;
  const lead = useAtomValue(leadAtom(gameAtom)) * (isWhite ? 1 : -1);
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: align === "end" ? "row-reverse" : "row",
        position: "relative",
        alignItems: "center",
        gap: "6px",
        minWidth: 0,
        flex: "0 1 auto",
        maxWidth: "40%",
      }}
    >
      <Box
        aria-hidden
        sx={{
          width: 20,
          height: 20,
          flex: "none",
          borderRadius: "var(--radius-sm)",
          backgroundColor: "var(--sq-light)",
          backgroundImage: `url(${assetPath(
            `/piece/${pieceSet}/${isWhite ? "w" : "b"}K.svg`
          )})`,
          backgroundSize: "78%",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      />
      <Box
        component="span"
        title={player.name}
        sx={{
          minWidth: 0,
          fontSize: "var(--text-sm)",
          fontWeight: 600,
          lineHeight: 1.2,
          color: "var(--color-ink)",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {player.name}
      </Box>
      {lead > 0 && (
        <Box
          component="span"
          aria-label={`up ${lead}`}
          sx={{
            flex: "none",
            fontFamily: "var(--font-outlier)",
            fontSize: "var(--text-xs)",
            fontVariantNumeric: "tabular-nums",
            color: "var(--color-muted)",
          }}
        >
          +{lead}
        </Box>
      )}
      {/* Outside the clipped name: a hidden node at the end of a long name
          would sit past the screen's edge and widen the page. */}
      <VisuallyHidden>{`, ${isWhite ? "White" : "Black"}${
        player.rating ? `, rated ${player.rating}` : ""
      }`}</VisuallyHidden>
    </Box>
  );
}

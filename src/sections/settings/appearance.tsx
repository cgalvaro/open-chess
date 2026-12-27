import { Button, NoSsr, Slider } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useAtom, useSetAtom } from "jotai";
import {
  CSSProperties,
  KeyboardEvent,
  ReactNode,
  useEffect,
  useState,
} from "react";
import { boardHueAtom, pieceSetAtom } from "@/components/board/states";
import { MiniBoard, MoveSequence, UiIcon } from "@/components/ui";
import { PIECE_SETS } from "@/constants";
import { assetPath } from "@/lib/assetPath";
import { play, soundVolumeAtom } from "@/lib/sounds";
import type { SoundName } from "@/lib/soundSynth";
import {
  BOARD_COLOR_PRESETS,
  boardColorsAtom,
  BoardColorPresetId,
  getBoardColorPreset,
  NOTATION_LABELS,
  NotationStyle,
  notationStyleAtom,
  THEME_PREFERENCE_LABELS,
  ThemeMode,
  ThemePreference,
  useThemeMode,
} from "@/theme";
import { SettingsCard } from "./parts";
import { scheduleSettingsPush } from "./syncedSettings";

type PieceSet = (typeof PIECE_SETS)[number];

/** 3.Bb5 a6 4.Ba4 Nf6 5.O-O: pieces, a pawn move and castling. */
const NOTATION_SAMPLE = ["Bb5", "a6", "Ba4", "Nf6", "O-O"];

const PREVIEW_FEN =
  "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R b KQkq - 0 4";

/** Sets shown before "Show all". The house set first. */
const FEATURED: PieceSet[] = ["chessnut", "celtic", "fantasy", "firi"];

/* ---------- shared option tile ---------- */

const Options = styled("div")({
  display: "grid",
  gap: "var(--space-sm)",
});

const Option = styled("button")({
  position: "relative",
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  gap: "var(--space-xs)",
  minHeight: 44,
  padding: "var(--space-xs)",
  border: "none",
  borderRadius: "var(--radius-card)",
  background: "var(--color-paper-2)",
  color: "var(--color-ink-2)",
  font: "inherit",
  fontSize: "var(--text-sm)",
  textAlign: "left",
  cursor: "pointer",
  transition:
    "box-shadow var(--dur-micro) var(--ease-out), background-color var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover": { background: "var(--color-paper-3)" },
  },
  "&:active": { background: "var(--color-rule)" },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: 2,
  },
  // Chosen: the green ring, the soft tint, and a check beside the name.
  "& .check": { display: "none", color: "var(--color-accent)" },
  "&[aria-checked='true']": {
    background: "var(--color-accent-soft)",
    boxShadow: "inset 0 0 0 2px var(--color-accent)",
    color: "var(--color-accent-soft-ink)",
    fontWeight: 600,
    "& .check": { display: "block" },
  },
});

const OptionLabel = styled("span")({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 6,
  minHeight: 24,
  padding: "0 4px 2px",
});

function TileLabel({ children }: { children: ReactNode }) {
  return (
    <OptionLabel>
      <span>{children}</span>
      <span className="check" aria-hidden>
        <UiIcon name="check" size={16} strokeWidth={2.2} />
      </span>
    </OptionLabel>
  );
}

/** Arrow-key navigation inside a radiogroup of buttons. */
const onRadioKeys = (e: KeyboardEvent<HTMLDivElement>) => {
  const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
  if (!keys.includes(e.key)) return;
  const items = Array.from(
    e.currentTarget.querySelectorAll<HTMLButtonElement>("[role='radio']")
  );
  const i = items.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  e.preventDefault();
  const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
  const next = items[(i + step + items.length) % items.length];
  next.focus();
  next.click();
};

/* ---------- theme ---------- */

const ThemeSwatch = styled("span")({
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  height: 60,
  borderRadius: "var(--radius-sm)",
  overflow: "hidden",
});

const SwatchHalf = styled("span")({
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  gap: 5,
  padding: "0 10px",
  fontFamily: "var(--font-display)",
  fontWeight: 600,
  fontSize: "var(--text-md)",
  lineHeight: 1,
  "& i": { display: "block", height: 3, borderRadius: 2 },
});

/** A nested data-theme switches the token block, so the preview shows either mode. */
function ModeHalf({ mode }: { mode: ThemeMode }) {
  return (
    <SwatchHalf
      data-theme={mode}
      style={{ background: "var(--color-paper)", color: "var(--color-ink)" }}
    >
      Aa
      <i style={{ width: "70%", background: "var(--color-rule)" }} />
      <i style={{ width: "40%", background: "var(--color-accent)" }} />
    </SwatchHalf>
  );
}

function ThemePreview({ preference }: { preference: ThemePreference }) {
  return (
    <ThemeSwatch aria-hidden>
      {preference === "system" ? (
        <>
          <ModeHalf mode="light" />
          <ModeHalf mode="dark" />
        </>
      ) : (
        <span style={{ gridColumn: "1 / -1", display: "grid" }}>
          <ModeHalf mode={preference} />
        </span>
      )}
    </ThemeSwatch>
  );
}

/* ---------- pieces ---------- */

const PieceRow = styled("span")({
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  borderRadius: 4,
  overflow: "hidden",
  "& span": { aspectRatio: "1 / 1", display: "grid", placeItems: "center" },
  "& img": { width: "92%", height: "92%" },
});

const PieceImg = styled("img")({ width: "92%", height: "92%" });

function PiecePreview({ set }: { set: PieceSet }) {
  return (
    <PieceRow aria-hidden>
      <span style={{ background: "var(--sq-light)" }}>
        <PieceImg
          src={assetPath(`/piece/${set}/wN.svg`)}
          alt=""
          loading="lazy"
        />
      </span>
      <span style={{ background: "var(--sq-dark)" }}>
        <PieceImg
          src={assetPath(`/piece/${set}/bQ.svg`)}
          alt=""
          loading="lazy"
        />
      </span>
    </PieceRow>
  );
}

const PreviewWrap = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 232px",
  gap: "var(--space-xl)",
  alignItems: "start",
  "& > figure": { position: "sticky", top: 24 },
  "@media (max-width: 799px)": {
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "var(--space-md)",
    "& > figure": {
      order: -1,
      position: "static",
      maxWidth: 200,
      width: "100%",
    },
  },
});

const Pad = styled("div")({
  padding: "var(--space-xs) 0 var(--space-lg)",
});

const Caption = styled("figcaption")({
  marginTop: "var(--space-xs)",
  fontSize: "var(--text-sm)",
  color: "var(--color-muted)",
});

const GroupTitle = styled("div")({
  margin: "0 0 var(--space-md)",
  fontSize: "var(--text-md)",
  fontWeight: 600,
  color: "var(--color-ink)",
  "& span": {
    display: "block",
    marginTop: 2,
    fontSize: "var(--text-sm)",
    fontWeight: 400,
    color: "var(--color-muted)",
  },
});

/* Groups are parted by space alone. */
const Block = styled("div")({
  paddingBottom: "var(--space-xl)",
  "&:last-of-type": { paddingBottom: 0 },
});

const NotationSample = styled("span")({
  display: "block",
  padding: "var(--space-sm) var(--space-sm) var(--space-xs)",
  borderRadius: "var(--radius-sm)",
  background: "var(--color-paper)",
  color: "var(--color-ink-2)",
  fontWeight: 400,
});

const SOUNDS: { name: SoundName; label: string }[] = [
  { name: "move", label: "Move" },
  { name: "capture", label: "Capture" },
  { name: "castle", label: "Castling" },
  { name: "check", label: "Check" },
  { name: "gameEnd", label: "Game over" },
];

/** How loud the pieces land, with each sound to hear before choosing. */
function SoundBlock() {
  const [volume, setVolume] = useAtom(soundVolumeAtom);
  return (
    <Block>
      <GroupTitle id="sound-label">
        Sounds
        <span>
          Short and dry, like a piece tapped on the board. Slide to zero to play
          in silence.
        </span>
      </GroupTitle>
      <VolumeRow>
        <NoSsr>
          <Slider
            aria-labelledby="sound-label"
            min={0}
            max={100}
            step={10}
            value={volume}
            valueLabelDisplay="auto"
            valueLabelFormat={(v) => (v === 0 ? "Silent" : `${v}%`)}
            onChange={(_, v) => setVolume(v as number)}
            onChangeCommitted={() => {
              void play("move");
              scheduleSettingsPush();
            }}
          />
        </NoSsr>
      </VolumeRow>
      <Listen>
        {SOUNDS.map((s) => (
          <Button
            key={s.name}
            variant="outlined"
            size="small"
            onClick={() => void play(s.name)}
            aria-label={`Hear ${s.label.toLowerCase()}`}
          >
            {s.label}
          </Button>
        ))}
      </Listen>
    </Block>
  );
}

const VolumeRow = styled("div")({
  maxWidth: 320,
  paddingInline: 10,
  minHeight: 44,
  display: "grid",
  alignItems: "center",
});

const Listen = styled("div")({
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--space-xs)",
});

export default function AppearanceSettings() {
  const { preference, setPreference } = useThemeMode();
  const [boardColors, setBoardColors] = useAtom(boardColorsAtom);
  const [pieceSet, setPieceSet] = useAtom(pieceSetAtom);
  const [notation, setNotation] = useAtom(notationStyleAtom);
  // A preset that no longer exists (an old choice) shows as the house board.
  const currentColors = getBoardColorPreset(boardColors).id;
  const setBoardHue = useSetAtom(boardHueAtom);
  const [showAllSets, setShowAllSets] = useState(false);

  // Mirror the choices into the settings record (backup and sync).
  useEffect(() => {
    scheduleSettingsPush();
  }, [preference, boardColors, pieceSet, notation]);

  const sets: PieceSet[] = showAllSets
    ? [...FEATURED, ...PIECE_SETS.filter((s) => !FEATURED.includes(s))]
    : FEATURED.includes(pieceSet)
      ? FEATURED
      : [...FEATURED.slice(0, -1), pieceSet];

  const chooseColors = (id: BoardColorPresetId) => {
    setBoardColors(id);
    // The old hue shift would tint the new colours; presets replace it.
    setBoardHue(0);
  };

  return (
    <>
      <SettingsCard
        id="appearance"
        title="Appearance"
        description="How the app looks. Included in backups and sync."
      >
        <Pad>
          <Block>
            <GroupTitle id="theme-label">
              Mode
              {preference === "system" && (
                <span>
                  Match the device follows the light or dark setting of this
                  computer or phone.
                </span>
              )}
            </GroupTitle>
            <Options
              role="radiogroup"
              aria-labelledby="theme-label"
              onKeyDown={onRadioKeys}
              style={{ gridTemplateColumns: "repeat(3, minmax(0, 168px))" }}
            >
              {(["system", "light", "dark"] as ThemePreference[]).map((m) => (
                <Option
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={preference === m}
                  tabIndex={preference === m ? 0 : -1}
                  onClick={() => setPreference(m)}
                >
                  <ThemePreview preference={m} />
                  <TileLabel>{THEME_PREFERENCE_LABELS[m]}</TileLabel>
                </Option>
              ))}
            </Options>
          </Block>

          <Block>
            <GroupTitle id="notation-label">
              Move notation
              <span>
                Figurines draw the piece that moves; letters keep plain SAN.
                Copying a move always gives the letters.
              </span>
            </GroupTitle>
            <Options
              role="radiogroup"
              aria-labelledby="notation-label"
              onKeyDown={onRadioKeys}
              style={{ gridTemplateColumns: "repeat(2, minmax(0, 252px))" }}
            >
              {(["figurine", "letters"] as NotationStyle[]).map((n) => (
                <Option
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={notation === n}
                  tabIndex={notation === n ? 0 : -1}
                  onClick={() => setNotation(n)}
                >
                  <NotationSample aria-hidden>
                    <MoveSequence
                      moves={NOTATION_SAMPLE}
                      startPly={4}
                      notation={n}
                      emphasizeFirst={false}
                      wrap
                    />
                  </NotationSample>
                  <TileLabel>{NOTATION_LABELS[n]}</TileLabel>
                </Option>
              ))}
            </Options>
          </Block>
        </Pad>
      </SettingsCard>

      <SettingsCard
        id="board"
        title="Board and pieces"
        description="Pick a board and a piece set. The preview shows both, and the choice applies to every board in the app."
      >
        <Pad>
          <PreviewWrap>
            <div>
              <Block>
                <GroupTitle id="board-colours-label">
                  Board colours
                  <span>
                    Green is the house board. The choice applies to every board
                    in the app.
                  </span>
                </GroupTitle>
                <Options
                  role="radiogroup"
                  aria-labelledby="board-colours-label"
                  onKeyDown={onRadioKeys}
                  style={{
                    // Six across at most, three on a phone: never one tile alone on a row.
                    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  }}
                >
                  {BOARD_COLOR_PRESETS.map((p) => (
                    <Option
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={currentColors === p.id}
                      tabIndex={currentColors === p.id ? 0 : -1}
                      onClick={() => chooseColors(p.id)}
                      title={p.note}
                    >
                      <span
                        className="sq-scope"
                        style={
                          {
                            "--sq-light-base": p.light,
                            "--sq-dark-base": p.dark,
                            display: "block",
                          } as CSSProperties
                        }
                      >
                        <MiniBoard
                          fen="8/8/8/8/8/8/8/8 w - - 0 1"
                          size="100%"
                          shadow={false}
                        />
                      </span>
                      <TileLabel>{p.label}</TileLabel>
                    </Option>
                  ))}
                </Options>
              </Block>

              <Block>
                <GroupTitle id="piece-set-label">
                  Pieces
                  <span>
                    Chessnut is the house set: flat, and clear at small sizes on
                    the green board.
                  </span>
                </GroupTitle>
                <Options
                  role="radiogroup"
                  aria-labelledby="piece-set-label"
                  onKeyDown={onRadioKeys}
                  style={{
                    // Four across at most, so the eight featured sets fill two rows.
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(max(86px, (100% - 3 * var(--space-sm)) / 4), 1fr))",
                  }}
                >
                  {sets.map((s) => (
                    <Option
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={pieceSet === s}
                      tabIndex={pieceSet === s ? 0 : -1}
                      onClick={() => setPieceSet(s)}
                    >
                      <PiecePreview set={s} />
                      <TileLabel>
                        <span style={{ textTransform: "capitalize" }}>
                          {s.replace("-", " ")}
                        </span>
                      </TileLabel>
                    </Option>
                  ))}
                </Options>
                <Button
                  variant="text"
                  size="small"
                  onClick={() => setShowAllSets((v) => !v)}
                  sx={{ mt: 1, ml: -1.25, minHeight: 44 }}
                  aria-expanded={showAllSets}
                >
                  {showAllSets
                    ? "Show fewer sets"
                    : `Show all ${PIECE_SETS.length} sets`}
                </Button>
              </Block>

              <SoundBlock />
            </div>
            <figure style={{ margin: 0, paddingTop: "var(--space-xs)" }}>
              <MiniBoard
                fen={PREVIEW_FEN}
                size="100%"
                pieceSet={pieceSet}
                coordinates
                label="Preview of the board with the chosen colours and pieces"
              />
              <Caption>Preview with your board and pieces</Caption>
            </figure>
          </PreviewWrap>
        </Pad>
      </SettingsCard>
    </>
  );
}

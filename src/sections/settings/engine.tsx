import {
  Box,
  MenuItem,
  NoSsr,
  Select,
  Slider as MuiSlider,
  Switch,
} from "@mui/material";
import { useAtom } from "jotai";
import { useEffect } from "react";
import {
  DEFAULT_ENGINE,
  ENGINE_LABELS,
  normalizeEngineName,
} from "@/constants";
import { useAtomLocalStorage } from "@/hooks/useAtomLocalStorage";
import { fetchChessComAvatarsAtom } from "@/lib/chesscom";
import { useLichessCloudEvalAtom } from "@/lib/lichess";
import { isEngineSupported } from "@/lib/uci";
import { EngineName } from "@/types/enums";
import {
  engineDepthAtom,
  engineMultiPvAtom,
  engineNameAtom,
  engineWorkersNbAtom,
} from "../analysis/states";
import {
  CHESSCOM_AVATARS,
  ENGINE_LINES,
  ENGINE_WORKERS,
  LICHESS_CLOUD,
  SEARCH_DEPTH,
  workersHelp,
} from "../engineSettings/texts";
import { OnOff, SettingRow, SettingsCard } from "./parts";

interface NumberSettingProps {
  label: string;
  value: number;
  setValue: (value: number) => void;
  min: number;
  max: number;
}

/**
 * A slider with marks, a value label on drag and the number beside it. Drawn
 * in the browser only: the stored value and the number of cores live there.
 */
function NumberSetting({
  label,
  value,
  setValue,
  min,
  max,
}: NumberSettingProps) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: "var(--space-sm)",
        minHeight: 44,
        width: { xs: "100%", sm: 260 },
      }}
    >
      <NoSsr>
        <MuiSlider
          aria-label={label}
          min={min}
          max={max}
          step={1}
          value={value}
          marks
          valueLabelDisplay="auto"
          onChange={(_, v) => setValue(v as number)}
        />
        <Box
          component="span"
          sx={{
            minWidth: "2ch",
            textAlign: "right",
            fontFamily: "var(--font-outlier)",
            fontVariantNumeric: "tabular-nums",
            fontSize: "var(--text-sm)",
            color: "var(--color-ink)",
          }}
        >
          {value}
        </Box>
      </NoSsr>
    </Box>
  );
}

/** The Engine section of Settings: the same keys and atoms as the dialog. */
export default function EngineSettings() {
  const [engineName, setEngineName] = useAtomLocalStorage(
    "engine-name",
    engineNameAtom
  );
  const [depth, setDepth] = useAtomLocalStorage(
    "engine-depth",
    engineDepthAtom
  );
  const [multiPv, setMultiPv] = useAtomLocalStorage(
    "engine-multi-pv",
    engineMultiPvAtom
  );
  const [workers, setWorkers] = useAtom(engineWorkersNbAtom);
  const [cloudEval, setCloudEval] = useAtom(useLichessCloudEvalAtom);
  const [avatars, setAvatars] = useAtom(fetchChessComAvatarsAtom);

  // A stored name that no longer exists is replaced, and the key repaired.
  const normalized = normalizeEngineName(engineName);
  useEffect(() => {
    if (normalized !== engineName) setEngineName(DEFAULT_ENGINE);
  }, [normalized, engineName, setEngineName]);

  const engine = ENGINE_LABELS[DEFAULT_ENGINE];

  return (
    <SettingsCard
      id="engine"
      collapsible
      title="Engine"
      description="The engine that checks your games and plays the Stockfish bot. It runs on this device."
    >
      <SettingRow
        label="Analysis engine"
        description={`${engine.small} is the engine for reviews, analysis and the Stockfish bot. It is stored on this device (about ${engine.sizeMb} MB) and works offline.`}
        control={
          <Select
            size="small"
            value={normalized}
            onChange={(e) => setEngineName(e.target.value as EngineName)}
            inputProps={{ "aria-label": "Analysis engine" }}
            sx={{ width: { xs: "100%", sm: 260 } }}
          >
            {Object.values(EngineName).map((name) => (
              <MenuItem
                key={name}
                value={name}
                disabled={!isEngineSupported(name)}
              >
                {ENGINE_LABELS[name].full}
              </MenuItem>
            ))}
          </Select>
        }
      />
      <SettingRow
        label={SEARCH_DEPTH.label}
        description={SEARCH_DEPTH.help}
        control={
          <NumberSetting
            label={SEARCH_DEPTH.label}
            value={depth}
            setValue={setDepth}
            min={SEARCH_DEPTH.min}
            max={SEARCH_DEPTH.max}
          />
        }
      />
      <SettingRow
        label={ENGINE_LINES.label}
        description={ENGINE_LINES.help}
        control={
          <NumberSetting
            label={ENGINE_LINES.label}
            value={multiPv}
            setValue={setMultiPv}
            min={ENGINE_LINES.min}
            max={ENGINE_LINES.max}
          />
        }
      />
      <SettingRow
        label={ENGINE_WORKERS.label}
        // The number of cores is only known in the browser.
        description={<NoSsr>{workersHelp()}</NoSsr>}
        control={
          <NumberSetting
            label={ENGINE_WORKERS.label}
            value={workers}
            setValue={setWorkers}
            min={ENGINE_WORKERS.min}
            max={ENGINE_WORKERS.max}
          />
        }
      />
      <SettingRow
        asLabel
        label={LICHESS_CLOUD.label}
        description={LICHESS_CLOUD.help}
        control={
          <>
            <OnOff on={cloudEval} />
            <Switch
              checked={cloudEval}
              onChange={(_, checked) => setCloudEval(checked)}
              slotProps={{ input: { "aria-label": LICHESS_CLOUD.label } }}
            />
          </>
        }
      />
      <SettingRow
        asLabel
        label={CHESSCOM_AVATARS.label}
        description={CHESSCOM_AVATARS.help}
        control={
          <>
            <OnOff on={avatars} />
            <Switch
              checked={avatars}
              onChange={(_, checked) => setAvatars(checked)}
              slotProps={{ input: { "aria-label": CHESSCOM_AVATARS.label } }}
            />
          </>
        }
      />
    </SettingsCard>
  );
}

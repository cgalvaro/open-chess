import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Switch,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useAtom } from "jotai";
import { ReactNode, useEffect } from "react";
import Slider from "@/components/slider";
import { Meta, TextLink, UiIcon, UiIconName } from "@/components/ui";
import {
  DEFAULT_ENGINE,
  ENGINE_LABELS,
  normalizeEngineName,
} from "@/constants";
import { useAtomLocalStorage } from "@/hooks/useAtomLocalStorage";
import { useLichessCloudEvalAtom } from "@/lib/lichess";
import { isEngineSupported } from "@/lib/uci";
import { EngineName } from "@/types/enums";
import {
  engineDepthAtom,
  engineMultiPvAtom,
  engineNameAtom,
  engineWorkersNbAtom,
} from "../analysis/states";
import ArrowOptions from "./arrowOptions";
import {
  ENGINE_LINES,
  ENGINE_WORKERS,
  LICHESS_CLOUD,
  SEARCH_DEPTH,
  workersHelp,
} from "./texts";

interface Props {
  open: boolean;
  onClose: () => void;
}

/** A titled group of the dialog: a fieldset with an icon and a plain heading. */
function Group({
  icon,
  title,
  children,
}: {
  icon: UiIconName;
  title: string;
  children: ReactNode;
}) {
  return (
    <Box
      component="fieldset"
      sx={{
        border: "none",
        margin: 0,
        padding: 0,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-sm)",
      }}
    >
      <Box
        component="legend"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-xs)",
          padding: 0,
          marginBottom: "var(--space-sm)",
          fontFamily: "var(--font-display)",
          fontWeight: "var(--display-weight)",
          fontSize: "var(--text-md)",
          color: "var(--color-ink)",
          "& svg": { color: "var(--color-muted)" },
        }}
      >
        <UiIcon name={icon} size={17} />
        {title}
      </Box>
      {children}
    </Box>
  );
}

/** Engine, search and board options. Changes apply at once. */
export default function EngineSettingsDialog({ open, onClose }: Props) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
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

  // A stored name that no longer exists is replaced, and the key repaired.
  useEffect(() => {
    if (normalizeEngineName(engineName) !== engineName) {
      setEngineName(DEFAULT_ENGINE);
    }
  }, [engineName, setEngineName]);

  const bundled = ENGINE_LABELS[DEFAULT_ENGINE];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      fullScreen={fullScreen}
      aria-labelledby="engine-settings-title"
    >
      <DialogTitle
        id="engine-settings-title"
        sx={{
          fontFamily: "var(--font-display)",
          fontWeight: "var(--display-weight)",
        }}
      >
        Engine settings
      </DialogTitle>
      <DialogContent>
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--space-xl)",
            paddingTop: "var(--space-2xs)",
          }}
        >
          <Box>
            <FormControl size="small" fullWidth>
              <InputLabel id="engine-select-label">Engine</InputLabel>
              <Select
                labelId="engine-select-label"
                label="Engine"
                value={normalizeEngineName(engineName)}
                onChange={(e) => setEngineName(e.target.value as EngineName)}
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
            </FormControl>
            <Meta style={{ marginTop: "var(--space-xs)" }}>
              {`${bundled.small} is the bundled engine. It is stored on this device (${bundled.sizeMb} MB) and works offline.`}
            </Meta>
          </Box>

          <Group icon="search" title="Search">
            <Slider
              label={SEARCH_DEPTH.label}
              value={depth}
              setValue={setDepth}
              min={SEARCH_DEPTH.min}
              max={SEARCH_DEPTH.max}
              infoContent={SEARCH_DEPTH.help}
            />
            <Slider
              label={ENGINE_LINES.label}
              value={multiPv}
              setValue={setMultiPv}
              min={ENGINE_LINES.min}
              max={ENGINE_LINES.max}
              infoContent={ENGINE_LINES.help}
            />
            <Slider
              label={ENGINE_WORKERS.label}
              value={workers}
              setValue={setWorkers}
              min={ENGINE_WORKERS.min}
              max={ENGINE_WORKERS.max}
              infoContent={workersHelp()}
            />
          </Group>

          <Group icon="palette" title="On the board">
            <ArrowOptions />
            <Meta>
              Board colours and the piece set are in{" "}
              <TextLink href="/settings">Settings</TextLink>.
            </Meta>
          </Group>

          <Group icon="sync" title="Online">
            <FormControlLabel
              control={
                <Switch
                  checked={cloudEval}
                  onChange={(_, checked) => setCloudEval(checked)}
                />
              }
              label={LICHESS_CLOUD.label}
            />
            <Meta>{LICHESS_CLOUD.help}</Meta>
          </Group>
        </Box>
      </DialogContent>
      <DialogActions sx={{ padding: "var(--space-sm) var(--space-lg)" }}>
        <Button variant="contained" onClick={onClose} sx={{ minHeight: 44 }}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}

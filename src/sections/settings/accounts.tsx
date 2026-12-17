import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useAtomValue } from "jotai";
import { useEffect, useId, useState } from "react";
import { UiIcon } from "@/components/ui";
import {
  addedWords,
  ChessComPhase,
} from "@/sections/appServices/chessComPolicy";
import {
  cancelChessComImport,
  importFullChessComHistory,
  isAutoImportEnabled,
  isFullImportRunning,
  refreshChessComStatus,
  setAutoImportEnabled,
  syncChessComNow,
} from "@/sections/appServices/chessComSync";
import { appStatusAtom, formatAgo } from "@/sections/appServices/states";
import {
  AccountSite,
  getAccountUsername,
  setAccountUsername,
} from "./accountsStore";
import { reconcileSettings } from "./syncedSettings";
import {
  Chip,
  Feedback,
  OnOff,
  SETTINGS_PAD,
  SettingRow,
  SettingsCard,
} from "./parts";

function UsernameRow({
  site,
  label,
  description,
  example,
  onSaved,
}: {
  site: AccountSite;
  label: string;
  description: string;
  example: string;
  onSaved?: (username: string | undefined) => void;
}) {
  const id = useId();
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState("");
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    const current = getAccountUsername(site) ?? "";
    setValue(current);
    setSaved(current);
  }, [site]);

  const dirty = value.trim() !== saved;
  const save = () => {
    setAccountUsername(site, value);
    void reconcileSettings();
    const current = getAccountUsername(site) ?? "";
    setSaved(current);
    setValue(current);
    setJustSaved(true);
    onSaved?.(current || undefined);
  };

  return (
    <SettingRow
      label={
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "var(--space-xs)",
            flexWrap: "wrap",
          }}
        >
          <label htmlFor={id}>{label}</label>
          {saved && !dirty && <Chip label="Linked" variant="ok" icon="check" />}
        </span>
      }
      description={description}
      control={
        <Box
          data-wide=""
          sx={{
            display: "flex",
            gap: "var(--space-xs)",
            width: "100%",
            alignItems: "flex-start",
          }}
        >
          <TextField
            id={id}
            value={value}
            placeholder={example}
            helperText={
              dirty
                ? "Press Save to keep it. A profile link works too."
                : justSaved && saved
                  ? `Saved as ${saved}.`
                  : justSaved
                    ? "Removed."
                    : undefined
            }
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              setValue(e.target.value);
              setJustSaved(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && dirty) save();
            }}
            sx={{ flex: 1, minWidth: 0 }}
          />
          <Button
            variant="contained"
            onClick={save}
            disabled={!dirty}
            sx={{
              flex: "none",
              minWidth: 84,
              "&.Mui-disabled": {
                boxShadow: "inset 0 0 0 1px var(--color-rule)",
                color: "var(--color-ink-2)",
              },
            }}
          >
            Save
          </Button>
        </Box>
      }
    />
  );
}

const CHIP: Record<
  ChessComPhase,
  { label: string; variant: "ok" | "warn" | "danger" | "neutral" | "accent" }
> = {
  off: { label: "Off", variant: "neutral" },
  idle: { label: "Waiting", variant: "neutral" },
  syncing: { label: "Importing", variant: "accent" },
  ok: { label: "Up to date", variant: "ok" },
  error: { label: "Problem", variant: "danger" },
  offline: { label: "Offline", variant: "warn" },
};

const CLASS_ORDER = ["rapid", "blitz", "bullet", "daily"] as const;

/** The automatic chess.com import: its state, the account's ratings and Sync now. */
function ChessComImport({ username }: { username: string }) {
  const { chessCom } = useAtomValue(appStatusAtom);
  const [auto, setAuto] = useState(true);
  useEffect(() => setAuto(isAutoImportEnabled()), []);
  const [confirmFull, setConfirmFull] = useState(false);
  const busy = chessCom.phase === "syncing";
  const ratings = CLASS_ORDER.filter((c) => chessCom.ratings?.[c]);
  const result =
    chessCom.phase === "error"
      ? chessCom.message
      : chessCom.phase === "offline"
        ? "Offline. The import runs when you are back online."
        : chessCom.lastSyncAt
          ? `${addedWords(chessCom.lastAdded)}. Last import ${formatAgo(chessCom.lastSyncAt)}.`
          : busy
            ? "Importing your recent games."
            : "Not imported yet.";
  const chip = CIP_OF(auto, chessCom.phase);
  const offline = chessCom.phase === "offline";
  return (
    <>
      <SettingRow
        asLabel
        label="Import automatically"
        description={`Pulls ${username}'s recent games when the app starts and when you return to the tab.`}
        control={
          <>
            <OnOff on={auto} />
            <Switch
              checked={auto}
              onChange={(e) => {
                setAuto(e.target.checked);
                setAutoImportEnabled(e.target.checked);
              }}
              slotProps={{
                input: { "aria-label": "Import chess.com games automatically" },
              }}
            />
          </>
        }
      />
      <SettingRow
        label="Import status"
        control={
          <>
            <Chip
              label={chip.label}
              variant={chip.variant}
              icon={
                chessCom.phase === "error"
                  ? "close"
                  : chessCom.phase === "ok" && auto
                    ? "check"
                    : chessCom.phase === "offline"
                      ? "offline"
                      : null
              }
            />
            <Button
              variant="outlined"
              onClick={() => void syncChessComNow(true)}
              disabled={busy}
            >
              {busy ? "Importing" : "Sync now"}
            </Button>
          </>
        }
      >
        <Box
          role={chessCom.phase === "error" ? "alert" : "status"}
          sx={{
            display: "flex",
            alignItems: "flex-start",
            gap: "var(--space-xs)",
            mt: "var(--space-3xs)",
            fontSize: "var(--text-sm)",
            lineHeight: 1.5,
            fontWeight: chessCom.phase === "error" ? 600 : 400,
            color:
              chessCom.phase === "error"
                ? "var(--color-error)"
                : "var(--color-ink-2)",
          }}
        >
          {chessCom.phase === "error" && (
            <Box sx={{ pt: "2px" }}>
              <UiIcon name="close" size={14} strokeWidth={2.4} />
            </Box>
          )}
          <span>
            {chessCom.phase === "ok" && chessCom.message
              ? chessCom.message
              : result}
            {ratings.length > 0 &&
              ` On chess.com you are ${ratings
                .map((c) => `${chessCom.ratings?.[c]} ${c}`)
                .join(", ")}.`}
          </span>
        </Box>
      </SettingRow>
      <SettingRow
        label="Import full history"
        description={`Reads every month of ${username}'s games on api.chess.com, newest first, up to 1000 games. Games already saved or deleted are skipped. It can take a minute.`}
        control={
          busy && isFullImportRunning() ? (
            <Button variant="outlined" onClick={cancelChessComImport}>
              Cancel
            </Button>
          ) : (
            <Button
              variant="outlined"
              onClick={() => setConfirmFull(true)}
              disabled={offline || busy}
            >
              Import full history
            </Button>
          )
        }
      >
        {offline && (
          <Feedback>Offline. Try again when you are back online.</Feedback>
        )}
      </SettingRow>
      <Dialog
        open={confirmFull}
        onClose={() => setConfirmFull(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Import your full history?</DialogTitle>
        <DialogContent>
          <Typography
            sx={{ fontSize: "var(--text-sm)", color: "var(--color-ink-2)" }}
          >
            This reads every month of {username}&apos;s games from
            api.chess.com, up to 1000 games. It can take a minute. Games already
            saved or deleted are skipped.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setConfirmFull(false)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              setConfirmFull(false);
              void importFullChessComHistory();
            }}
          >
            Import games
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

const CIP_OF = (auto: boolean, phase: ChessComPhase) =>
  CHIP[auto ? phase : "off"];

/** chess.com and Lichess usernames, used for game import and to know which side is "me". */
export default function AccountsSettings() {
  const [chessComName, setChessComName] = useState<string | undefined>();
  useEffect(() => setChessComName(getAccountUsername("chesscom")), []);

  return (
    <SettingsCard
      id="accounts"
      icon="user"
      title="Accounts"
      description="Tells the app which side is you in imported games. Stays in this browser."
    >
      <UsernameRow
        site="chesscom"
        label="Chess.com username"
        description="Saving a name turns on automatic import from api.chess.com, a public service that needs no key. Clear the field and save to stop."
        example="Username or profile link"
        onSaved={(name) => {
          setChessComName(name);
          refreshChessComStatus();
          if (name) void syncChessComNow(true);
        }}
      />
      {chessComName && <ChessComImport username={chessComName} />}
      <UsernameRow
        site="lichess"
        label="Lichess username"
        description="Your games are fetched from lichess.org when you import."
        example="Username or profile link"
      />
      <Box
        component="details"
        sx={{
          px: SETTINGS_PAD,
          pb: "var(--space-xs)",
          "& summary": {
            display: "flex",
            alignItems: "center",
            minHeight: 44,
            cursor: "pointer",
            fontWeight: 600,
            color: "var(--color-accent)",
            borderRadius: "var(--radius-control)",
            "&:focus-visible": {
              outline: "2px solid var(--color-focus)",
              outlineOffset: 2,
            },
          },
        }}
      >
        <summary>Learn more about chess.com archiving</summary>
        <Typography
          sx={{
            fontSize: "var(--text-sm)",
            lineHeight: 1.55,
            color: "var(--color-muted)",
            maxWidth: 680,
          }}
        >
          The repository can also archive new chess.com games by itself on a
          schedule, using the GitHub workflow that ships with it. Those games
          reach the app through GitHub sync and merge with the ones imported
          here, so none appears twice. Setup is in{" "}
          <a
            href="https://github.com/cgalvaro/open-chess/blob/main/docs/CHESSCOM.md"
            target="_blank"
            rel="noreferrer"
            style={{ color: "var(--color-accent)", fontWeight: 600 }}
          >
            docs/CHESSCOM.md
          </a>
          .
        </Typography>
      </Box>
    </SettingsCard>
  );
}

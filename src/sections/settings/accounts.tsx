import { Button, Switch, TextField } from "@mui/material";
import { useAtomValue } from "jotai";
import { useEffect, useId, useState } from "react";
import { Section, StatusChip } from "@/components/ui";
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
import { Feedback, HelpText, SettingRow } from "./parts";

function UsernameRow({
  site,
  label,
  description,
  onSaved,
}: {
  site: AccountSite;
  label: string;
  description: string;
  onSaved?: (username: string | undefined) => void;
}) {
  const id = useId();
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState("");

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
    onSaved?.(current || undefined);
  };

  return (
    <SettingRow
      htmlFor={id}
      label={label}
      description={description}
      control={
        <>
          <TextField
            id={id}
            size="small"
            value={value}
            placeholder="Username or profile link"
            helperText="Username or profile link"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && dirty) save();
            }}
            sx={{ width: { xs: "100%", sm: 200 } }}
          />
          <Button variant="outlined" onClick={save} disabled={!dirty}>
            Save
          </Button>
        </>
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
        label="Import automatically"
        description={`Pulls ${username}'s recent games from api.chess.com when the app starts and when you come back to the tab. Turn it off to import only with Sync now.`}
        control={
          <>
            <StatusChip label={chip.label} variant={chip.variant} size="sm" />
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
        <Feedback tone={chessCom.phase === "error" ? "error" : "neutral"}>
          {chessCom.phase === "ok" && chessCom.message
            ? chessCom.message
            : result}
          {ratings.length > 0 &&
            ` On chess.com you are ${ratings
              .map((c) => `${chessCom.ratings?.[c]} ${c}`)
              .join(", ")}.`}
        </Feedback>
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
              onClick={() => void importFullChessComHistory()}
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
    <Section title="Accounts" id="accounts">
      <HelpText>
        Your usernames tell the app which side is you in imported games. Saving
        a chess.com username also turns on automatic import: the app asks
        api.chess.com, a public service that needs no key, for that player's
        recent games and ratings. That is the only request it makes, and only
        because you entered the name.
      </HelpText>
      <UsernameRow
        site="chesscom"
        label="Chess.com username"
        description="Games, time class and ratings come from api.chess.com. Clear the field and save to stop."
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
      />
      <HelpText>
        The repository can also archive new chess.com games by itself on a
        schedule, using the GitHub workflow that ships with it. Those games
        reach the app through the GitHub sync below and merge with the ones
        imported here, so none appears twice. Setup is in{" "}
        <a
          href="https://github.com/cgalvaro/open-chess/blob/main/docs/CHESSCOM.md"
          target="_blank"
          rel="noreferrer"
          style={{ color: "var(--color-accent)", fontWeight: 600 }}
        >
          docs/CHESSCOM.md
        </a>
        .
      </HelpText>
      <Feedback>Usernames stay in this browser and are not synced.</Feedback>
    </Section>
  );
}

import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { StatusChip } from "@/components/ui";
import {
  buildExport,
  describeImport,
  exportFileName,
  ImportError,
  importExport,
  parseExport,
  serialiseExport,
} from "@/lib/storage/exportImport";
import { reconcileSettings } from "./syncedSettings";
import { clearAllGames, listGames, subscribeGames } from "@/lib/storage/games";
import {
  formatBytes,
  getPersistenceStatus,
  getStorageUsage,
  PersistenceStatus,
  requestPersistentStorage,
  StorageUsage,
} from "@/lib/storage/persist";
import { clearAllRecords, listAllRecords } from "@/lib/storage/records";
import { subscribeRecords } from "@/lib/storage/events";
import { isSyncConfigured, loadSyncConfig } from "@/lib/sync/config";
import { CardNote, SettingRow, SettingsCard, SETTINGS_PAD } from "./parts";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const ERASE_WORD = "erase";

interface Counts {
  records: number;
  games: number;
}

const useDataSummary = () => {
  const [counts, setCounts] = useState<Counts | null>(null);
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  const [persistence, setPersistence] = useState<PersistenceStatus | null>(
    null
  );

  const refresh = useCallback(async () => {
    try {
      const [records, games] = await Promise.all([
        listAllRecords(),
        listGames(),
      ]);
      setCounts({
        records: records.filter((r) => !r.deleted).length,
        games: games.length,
      });
    } catch {
      setCounts(null);
    }
    setUsage(await getStorageUsage());
    setPersistence(await getPersistenceStatus());
  }, []);

  useEffect(() => {
    refresh();
    const a = subscribeRecords(() => refresh());
    const b = subscribeGames(() => refresh());
    return () => {
      a();
      b();
    };
  }, [refresh]);

  return { counts, usage, persistence, refresh, setPersistence };
};

const persistenceLabel: Record<PersistenceStatus, string> = {
  persisted: "Protected",
  "best-effort": "Not protected",
  unsupported: "Not supported",
};

export default function DataSettings() {
  const ids = useId();
  const { counts, usage, persistence, refresh, setPersistence } =
    useDataSummary();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"export" | "import" | "erase" | null>(null);
  const [message, setMessage] = useState<{
    tone: "ok" | "error" | "neutral";
    text: string;
  } | null>(null);
  const [eraseOpen, setEraseOpen] = useState(false);
  const [eraseText, setEraseText] = useState("");

  const onExport = async () => {
    setBusy("export");
    setMessage(null);
    try {
      // Carry the usernames and appearance choices in the file.
      await reconcileSettings();
      const file = await buildExport();
      const blob = new Blob([serialiseExport(file)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = exportFileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage({
        tone: "ok",
        text: `Exported ${file.records.length} records and ${file.games.length} games.`,
      });
    } catch (error) {
      setMessage({
        tone: "error",
        text: `Export failed: ${error instanceof Error ? error.message : "unknown error"}.`,
      });
    } finally {
      setBusy(null);
    }
  };

  const onImportFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy("import");
    setMessage(null);
    try {
      const summary = await importExport(parseExport(await file.text()));
      await reconcileSettings();
      setMessage({ tone: "ok", text: describeImport(summary) });
    } catch (error) {
      setMessage({
        tone: "error",
        text:
          error instanceof ImportError
            ? error.message
            : "Import failed. Nothing was changed.",
      });
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = "";
      refresh();
    }
  };

  const onErase = async () => {
    setBusy("erase");
    try {
      await clearAllRecords();
      await clearAllGames();
      setMessage({ tone: "ok", text: "All local data was erased." });
    } catch {
      setMessage({ tone: "error", text: "Could not erase local data." });
    } finally {
      setBusy(null);
      setEraseOpen(false);
      setEraseText("");
      refresh();
    }
  };

  const syncOn = isSyncConfigured(loadSyncConfig());

  return (
    <>
      <SettingsCard
        id="data"
        collapsible
        icon="database"
        title="Data"
        description={
          counts
            ? `Stored in this browser: ${plural(counts.records, "record")} and ${plural(counts.games, "saved game")}. Export a backup now and then, or set up GitHub sync.`
            : "Your progress and saved games are stored in this browser. Export a backup now and then, or set up GitHub sync."
        }
      >
        <SettingRow
          label="Export a backup"
          description="One JSON file with every record and saved game, including engine evaluations. It never contains your GitHub token."
          control={
            <Button
              variant="outlined"
              onClick={onExport}
              disabled={busy !== null}
            >
              {busy === "export" ? "Exporting…" : "Export"}
            </Button>
          }
        />
        <SettingRow
          htmlFor={`${ids}-import`}
          label="Import a backup"
          description="Merges the file into your data: newer changes win and nothing is deleted."
          control={
            <>
              <input
                id={`${ids}-import`}
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => onImportFile(e.target.files?.[0])}
              />
              <Button
                variant="outlined"
                onClick={() => fileInput.current?.click()}
                disabled={busy !== null}
              >
                {busy === "import" ? "Importing…" : "Import"}
              </Button>
            </>
          }
        />
        {message && <CardNote tone={message.tone}>{message.text}</CardNote>}
        <SettingRow
          label="Storage used"
          description={
            usage
              ? `${formatBytes(usage.usageBytes)} of about ${formatBytes(usage.quotaBytes)} available to this site, including the offline copy of the app and engines.`
              : "Your browser does not report storage use."
          }
        />
        <SettingRow
          label="Keep data when space runs low"
          description="Asks the browser not to clear this site's data automatically. Some browsers decide on their own."
          control={
            <>
              {persistence && (
                <StatusChip
                  label={persistenceLabel[persistence]}
                  variant={persistence === "persisted" ? "ok" : "neutral"}
                  icon={persistence === "persisted" ? "check" : null}
                />
              )}
              {persistence === "best-effort" && (
                <Button
                  variant="text"
                  onClick={async () =>
                    setPersistence(await requestPersistentStorage(true))
                  }
                >
                  Ask again
                </Button>
              )}
            </>
          }
        />
      </SettingsCard>

      <SettingsCard
        id="erase"
        icon="trash"
        danger
        title="Erase local data"
        description={
          syncOn
            ? "Deletes all progress and saved games from this browser. GitHub sync is on, so the next sync downloads your data again; disconnect sync first to start fresh."
            : "Deletes all progress and saved games from this browser. It cannot be undone, so export a backup first if you may want them back."
        }
      >
        <Box sx={{ px: SETTINGS_PAD, py: "var(--space-xs)" }}>
          <Button
            variant="outlined"
            color="error"
            size="large"
            onClick={() => setEraseOpen(true)}
            disabled={busy !== null}
            sx={{ width: { xs: "100%", sm: "auto" } }}
          >
            Erase local data…
          </Button>
        </Box>
      </SettingsCard>

      <Dialog
        open={eraseOpen}
        onClose={() => setEraseOpen(false)}
        aria-labelledby={`${ids}-erase-title`}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id={`${ids}-erase-title`}>Erase local data?</DialogTitle>
        <DialogContent>
          <Typography
            sx={{
              fontSize: "var(--text-sm)",
              color: "var(--color-ink-2)",
              mb: 2,
            }}
          >
            This removes{" "}
            {counts
              ? `${counts.records} records and ${counts.games} saved games`
              : "all records and saved games"}{" "}
            from this browser. It cannot be undone. Type{" "}
            <Box component="strong" sx={{ fontFamily: "var(--font-outlier)" }}>
              {ERASE_WORD}
            </Box>{" "}
            to confirm.
          </Typography>
          <TextField
            autoFocus
            fullWidth
            size="small"
            value={eraseText}
            onChange={(e) => setEraseText(e.target.value)}
            slotProps={{
              htmlInput: { "aria-label": `Type ${ERASE_WORD} to confirm` },
            }}
            autoComplete="off"
          />
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setEraseOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={
              eraseText.trim().toLowerCase() !== ERASE_WORD || busy !== null
            }
            onClick={onErase}
          >
            Erase everything
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Link,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useAtomValue } from "jotai";
import { ReactNode, useEffect, useId, useState } from "react";
import { Card, Illustration, UiIcon, UiIconName } from "@/components/ui";
import {
  DEFAULT_SYNC_CONFIG,
  isSyncConfigured,
  loadSyncConfig,
  saveSyncConfig,
  SyncConfig,
} from "@/lib/sync/config";
import { describeSyncError } from "@/lib/sync/remote";
import {
  disconnectSync,
  refreshSyncStatus,
  SyncPhase,
  syncNow,
  testSyncConnection,
} from "@/lib/sync/service";
import { appStatusAtom, formatAgo } from "@/sections/appServices/states";
import {
  Chip,
  CardNote,
  Feedback,
  OnOff,
  SettingRow,
  SettingsCard,
  SETTINGS_PAD,
} from "./parts";

function Steps() {
  return (
    <Box
      component="details"
      sx={{
        px: SETTINGS_PAD,
        py: "var(--space-xs)",
        "& summary": {
          display: "flex",
          alignItems: "center",
          minHeight: 44,
          cursor: "pointer",
          fontWeight: 600,
          fontSize: "var(--text-md)",
          color: "var(--color-accent)",
          borderRadius: "var(--radius-control)",
          "&:focus-visible": {
            outline: "2px solid var(--color-focus)",
            outlineOffset: 2,
          },
        },
      }}
    >
      <summary>How to get a token (5 steps)</summary>
      <Box
        component="ol"
        sx={{
          m: 0,
          mt: 1,
          mb: 1,
          pl: 2.5,
          maxWidth: 680,
          fontSize: "var(--text-sm)",
          lineHeight: 1.6,
          color: "var(--color-ink-2)",
          "& li": { mb: 0.75 },
          "& strong": { color: "var(--color-ink)", fontWeight: 600 },
        }}
      >
        <li>
          Create a <strong>new private repository</strong> on GitHub just for
          this data, for example <code>chess-progress</code>. Keeping it
          separate from code keeps the token’s reach small.
        </li>
        <li>
          Open{" "}
          <Link
            href="https://github.com/settings/personal-access-tokens/new"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub, Settings, Developer settings, Fine-grained tokens
          </Link>{" "}
          and generate a new token.
        </li>
        <li>
          Under <strong>Repository access</strong> choose{" "}
          <strong>Only select repositories</strong> and pick that repository.
        </li>
        <li>
          Under <strong>Permissions</strong>, set <strong>Contents</strong> to{" "}
          <strong>Read and write</strong>. Leave everything else as is.
        </li>
        <li>
          Pick an expiry date, generate the token and paste it below with the
          owner and repository name. Test the connection, then connect.
        </li>
      </Box>
    </Box>
  );
}

const Value = ({ children }: { children: ReactNode }) => (
  <Typography
    sx={{
      fontSize: "var(--text-sm)",
      fontWeight: 600,
      color: "var(--color-ink-2)",
      overflowWrap: "anywhere",
      textAlign: "right",
    }}
  >
    {children}
  </Typography>
);

const STATUS_GLYPH: Record<SyncPhase, UiIconName> = {
  off: "lock",
  idle: "sync",
  syncing: "sync",
  ok: "check",
  error: "close",
  offline: "offline",
};

export default function SyncSettings() {
  const ids = useId();
  const status = useAtomValue(appStatusAtom).sync;
  const [config, setConfig] = useState<SyncConfig>(DEFAULT_SYNC_CONFIG);
  const [loaded, setLoaded] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState<"test" | "connect" | "sync" | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error" | "neutral";
    text: string;
  } | null>(null);

  useEffect(() => {
    setConfig(loadSyncConfig());
    setLoaded(true);
  }, []);

  const connected = loaded && isSyncConfigured(config);
  const update = (patch: Partial<SyncConfig>) =>
    setConfig((c) => ({ ...c, ...patch }));
  const complete = !!(
    config.owner.trim() &&
    config.repo.trim() &&
    config.token.trim()
  );

  const onTest = async () => {
    setBusy("test");
    setFeedback(null);
    try {
      setFeedback({ tone: "ok", text: await testSyncConnection(config) });
    } catch (error) {
      setFeedback({ tone: "error", text: describeSyncError(error) });
    } finally {
      setBusy(null);
    }
  };

  const onConnect = async () => {
    setBusy("connect");
    setFeedback(null);
    try {
      await testSyncConnection(config);
      const next = {
        ...config,
        owner: config.owner.trim(),
        repo: config.repo.trim(),
        branch: config.branch.trim() || "main",
        folder: config.folder.trim().replace(/^\/+|\/+$/g, ""),
        token: config.token.trim(),
        enabled: true,
      };
      saveSyncConfig(next);
      setConfig(next);
      refreshSyncStatus();
      const s = await syncNow();
      setFeedback({
        tone: s.phase === "error" ? "error" : "ok",
        text:
          s.phase === "ok"
            ? "Connected. Your data is synced."
            : (s.message ?? "Connected."),
      });
    } catch (error) {
      setFeedback({ tone: "error", text: describeSyncError(error) });
    } finally {
      setBusy(null);
    }
  };

  const onSyncNow = async () => {
    setBusy("sync");
    setFeedback(null);
    const s = await syncNow();
    setBusy(null);
    if (s.phase === "ok") {
      setFeedback({
        tone: "ok",
        text: `Synced. ${s.pulled ?? 0} changes received, ${s.pushed ?? 0} files sent.`,
      });
    }
  };

  const onEvalsChange = (includeEvals: boolean) => {
    const next = { ...config, includeEvals };
    setConfig(next);
    if (connected) {
      saveSyncConfig(next);
      void syncNow();
    }
  };

  const onDisconnect = async () => {
    setConfirmOpen(false);
    await disconnectSync();
    setConfig(loadSyncConfig());
    setShowToken(false);
    setFeedback({
      tone: "neutral",
      text: "Disconnected. The token was removed from this browser. Your local data and the repository are unchanged.",
    });
  };

  const phase: SyncPhase = connected ? status.phase : "off";
  const syncing = busy === "sync" || status.phase === "syncing";
  const ago = status.lastSyncAt ? formatAgo(status.lastSyncAt) : null;
  const statusLine = !connected
    ? "Not connected"
    : phase === "error"
      ? `Problem: ${status.message ?? "sync failed."}`
      : phase === "offline"
        ? "Offline, will sync when you are back online"
        : phase === "syncing"
          ? "Syncing now"
          : ago
            ? `Connected, last synced ${ago}`
            : "Connected, not synced yet";
  const tone = connected && phase === "ok" ? "tint" : "raised";
  const art =
    !connected || phase === "offline" ? (
      <Illustration name="offline" size={96} />
    ) : phase === "ok" ? (
      <Illustration name="allDone" size={96} />
    ) : undefined;

  return (
    <>
      <Card
        as="section"
        id="sync"
        tone={tone}
        padding="lg"
        style={{ scrollMarginTop: 120 }}
      >
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: { xs: "stretch", sm: "center" },
            gap: "var(--space-md)",
          }}
        >
          {art && (
            <Box
              aria-hidden
              sx={{
                display: { xs: "flex", sm: "none" },
                justifyContent: "center",
              }}
            >
              {art}
            </Box>
          )}
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              sx={{
                fontSize: "var(--text-sm)",
                fontWeight: 600,
                color: "var(--color-muted)",
              }}
            >
              Sync with GitHub
            </Typography>
            <Box
              role={phase === "error" ? "alert" : "status"}
              sx={{
                display: "flex",
                alignItems: "flex-start",
                gap: "var(--space-xs)",
                mt: "var(--space-3xs)",
                fontFamily: "var(--font-display)",
                fontSize: "var(--text-lg)",
                fontWeight: 700,
                lineHeight: 1.3,
                color:
                  phase === "error" ? "var(--color-error)" : "var(--color-ink)",
              }}
            >
              <Box sx={{ pt: "4px" }}>
                <UiIcon
                  name={STATUS_GLYPH[phase]}
                  size={20}
                  strokeWidth={2.2}
                />
              </Box>
              <span>{statusLine}</span>
            </Box>
            <Typography
              sx={{
                mt: "var(--space-xs)",
                fontSize: "var(--text-sm)",
                lineHeight: 1.55,
                color: "var(--color-ink-2)",
                overflowWrap: "anywhere",
                textWrap: "pretty",
              }}
            >
              {connected
                ? `${config.owner}/${config.repo}, branch ${config.branch || "main"}.`
                : "Optional and off by default. Your progress and saved games are copied to a private GitHub repository you own and merged on every device."}
            </Typography>
            {connected && (
              <Button
                variant="contained"
                size="large"
                onClick={onSyncNow}
                disabled={busy !== null || status.phase === "syncing"}
                sx={{
                  mt: "var(--space-md)",
                  width: { xs: "100%", sm: "auto" },
                }}
              >
                {syncing ? "Syncing…" : "Sync now"}
              </Button>
            )}
            {connected && feedback && (
              <Feedback tone={feedback.tone}>{feedback.text}</Feedback>
            )}
          </Box>
          {art && (
            <Box
              aria-hidden
              sx={{ display: { xs: "none", sm: "block" }, flex: "none" }}
            >
              {art}
            </Box>
          )}
        </Box>
      </Card>

      <SettingsCard
        id="sync-setup"
        icon="lock"
        title={connected ? "Connection" : "Connect a repository"}
        description={
          connected
            ? "Where your data goes. Disconnect to change it."
            : "Use a private repository made for this data and a fine-grained token that can only reach it."
        }
      >
        {!connected && <Steps />}
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!connected && complete) void onConnect();
          }}
        >
          {connected ? (
            <>
              <SettingRow
                label="Branch and folder"
                control={
                  <Value>
                    {config.branch || "main"} / {config.folder || "open-chess"}
                  </Value>
                }
              />
              <SettingRow
                label="Access token"
                description="Stored only in this browser. Never exported or synced."
                control={<Chip label="Saved" variant="ok" icon="check" />}
              />
            </>
          ) : (
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                gap: "var(--space-md)",
                px: SETTINGS_PAD,
                py: "var(--space-sm)",
              }}
            >
              <TextField
                id={`${ids}-owner`}
                label="GitHub username"
                value={config.owner}
                onChange={(e) => update({ owner: e.target.value })}
                disabled={connected}
                autoComplete="off"
                spellCheck={false}
                helperText="Owner of the repository"
              />
              <TextField
                id={`${ids}-repo`}
                label="Repository name"
                value={config.repo}
                onChange={(e) => update({ repo: e.target.value })}
                disabled={connected}
                autoComplete="off"
                spellCheck={false}
                helperText="A private repository is recommended"
              />
              <TextField
                id={`${ids}-branch`}
                label="Branch"
                value={config.branch}
                onChange={(e) => update({ branch: e.target.value })}
                disabled={connected}
                autoComplete="off"
                spellCheck={false}
                helperText="Created if missing"
              />
              <TextField
                id={`${ids}-folder`}
                label="Folder"
                value={config.folder}
                onChange={(e) => update({ folder: e.target.value })}
                disabled={connected}
                autoComplete="off"
                spellCheck={false}
                helperText="Default open-chess. Created on the first sync"
              />
              <TextField
                id={`${ids}-token`}
                label="Fine-grained access token"
                type={showToken ? "text" : "password"}
                value={connected && !showToken ? "••••••••••••" : config.token}
                onChange={(e) => update({ token: e.target.value })}
                disabled={connected}
                autoComplete="off"
                spellCheck={false}
                helperText="Stored only in this browser. Never exported or synced."
                sx={{ gridColumn: { sm: "1 / -1" } }}
                slotProps={{
                  input: {
                    endAdornment: !connected ? (
                      <InputAdornment position="end">
                        <IconButton
                          aria-label={showToken ? "Hide token" : "Show token"}
                          aria-pressed={showToken}
                          onClick={() => setShowToken((v) => !v)}
                          edge="end"
                          sx={{ width: 44, height: 44 }}
                        >
                          <UiIcon name="eye" size={18} />
                        </IconButton>
                      </InputAdornment>
                    ) : undefined,
                  },
                }}
              />
            </Box>
          )}
          <SettingRow
            asLabel
            label="Also sync engine evaluations"
            description="Evaluations are large and can be recomputed, so they stay on this device unless you turn this on."
            control={
              <>
                <OnOff on={config.includeEvals} />
                <Switch
                  checked={config.includeEvals}
                  onChange={(e) => onEvalsChange(e.target.checked)}
                  slotProps={{
                    input: { "aria-label": "Also sync engine evaluations" },
                  }}
                />
              </>
            }
          />
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: "var(--space-xs)",
              px: SETTINGS_PAD,
              py: "var(--space-sm)",
            }}
          >
            {!connected && (
              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={!complete || busy !== null}
                sx={{ flex: { xs: "1 1 100%", sm: "0 0 auto" } }}
              >
                {busy === "connect" ? "Connecting…" : "Connect and sync"}
              </Button>
            )}
            <Button
              variant="outlined"
              size="large"
              onClick={onTest}
              disabled={(!connected && !complete) || busy !== null}
              sx={{ flex: { xs: "1 1 100%", sm: "0 0 auto" } }}
            >
              {busy === "test" ? "Testing…" : "Test connection"}
            </Button>
          </Box>
        </Box>
        {!connected && feedback && (
          <CardNote tone={feedback.tone}>{feedback.text}</CardNote>
        )}
        {connected && (
          <SettingRow
            danger
            label="Disconnect"
            description="Removes the token from this browser and stops syncing. Your local data and the repository stay as they are."
            control={
              <Button
                variant="outlined"
                color="error"
                onClick={() => setConfirmOpen(true)}
                disabled={busy !== null}
                sx={{ borderColor: "var(--color-error)" }}
              >
                Disconnect
              </Button>
            }
          />
        )}
      </SettingsCard>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        aria-labelledby={`${ids}-disc-title`}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id={`${ids}-disc-title`}>
          Disconnect GitHub sync?
        </DialogTitle>
        <DialogContent>
          <Typography
            sx={{ fontSize: "var(--text-sm)", color: "var(--color-ink-2)" }}
          >
            The token is removed from this browser and syncing stops. Your local
            data and the repository stay as they are. You can connect again
            later with a token.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={onDisconnect}>
            Disconnect
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

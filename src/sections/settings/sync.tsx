import {
  Box,
  Button,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Link,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useAtomValue } from "jotai";
import { useEffect, useId, useState } from "react";
import { Section, StatusChip, UiIcon } from "@/components/ui";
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
import { Feedback, HelpText } from "./parts";

const phaseChip: Record<
  SyncPhase,
  { label: string; variant: "ok" | "warn" | "danger" | "neutral" | "accent" }
> = {
  off: { label: "Off", variant: "neutral" },
  idle: { label: "Waiting", variant: "neutral" },
  syncing: { label: "Syncing", variant: "accent" },
  ok: { label: "Up to date", variant: "ok" },
  error: { label: "Problem", variant: "danger" },
  offline: { label: "Offline", variant: "warn" },
};

function Steps() {
  return (
    <Box
      component="ol"
      sx={{
        m: 0,
        mb: 2,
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
        Create a <strong>new private repository</strong> on GitHub just for this
        data, for example <code>chess-progress</code>. Keeping it separate from
        code keeps the token’s reach small.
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
  );
}

export default function SyncSettings() {
  const ids = useId();
  const status = useAtomValue(appStatusAtom).sync;
  const [config, setConfig] = useState<SyncConfig>(DEFAULT_SYNC_CONFIG);
  const [loaded, setLoaded] = useState(false);
  const [showToken, setShowToken] = useState(false);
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
    await disconnectSync();
    setConfig(loadSyncConfig());
    setShowToken(false);
    setFeedback({
      tone: "neutral",
      text: "Disconnected. The token was removed from this browser. Your local data and the repository are unchanged.",
    });
  };

  const chip = phaseChip[status.phase];
  const statusLine =
    status.phase === "off"
      ? "Not set up."
      : [
          status.message,
          status.lastSyncAt
            ? `Last sync ${formatAgo(status.lastSyncAt)}.`
            : "Not synced yet.",
        ]
          .filter(Boolean)
          .join(" ");

  return (
    <Section
      title="Sync across devices with GitHub"
      id="sync"
      note={<StatusChip label={chip.label} variant={chip.variant} size="sm" />}
    >
      <HelpText>
        Optional and off by default. Your progress and saved games are copied as
        small JSON files to a GitHub repository you own, and merged on every
        device you connect. Nothing is ever overwritten: changes from both sides
        are merged, newest first.
      </HelpText>

      {!connected && <Steps />}

      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!connected && complete) void onConnect();
        }}
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
          gap: 2,
          maxWidth: 680,
        }}
      >
        <TextField
          id={`${ids}-owner`}
          label="Owner"
          size="small"
          value={config.owner}
          onChange={(e) => update({ owner: e.target.value })}
          disabled={connected}
          autoComplete="off"
          spellCheck={false}
          helperText="Your GitHub username"
        />
        <TextField
          id={`${ids}-repo`}
          label="Repository"
          size="small"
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
          size="small"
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
          size="small"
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
          size="small"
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
                    size="small"
                    aria-label={showToken ? "Hide token" : "Show token"}
                    onClick={() => setShowToken((v) => !v)}
                    edge="end"
                  >
                    <UiIcon name="eye" size={16} />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            },
          }}
        />
        <FormControlLabel
          sx={{ gridColumn: { sm: "1 / -1" }, ml: 0, gap: 1 }}
          control={
            <Switch
              checked={config.includeEvals}
              onChange={(e) => onEvalsChange(e.target.checked)}
            />
          }
          label={
            <Box>
              <Typography sx={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
                Also sync engine evaluations
              </Typography>
              <Typography
                sx={{ fontSize: "var(--text-sm)", color: "var(--color-muted)" }}
              >
                Evaluations are large and can be recomputed, so they stay on
                this device unless you turn this on.
              </Typography>
            </Box>
          }
        />
        <Box
          sx={{
            gridColumn: { sm: "1 / -1" },
            display: "flex",
            gap: 1,
            flexWrap: "wrap",
          }}
        >
          {connected ? (
            <>
              <Button
                variant="contained"
                onClick={onSyncNow}
                disabled={busy !== null || status.phase === "syncing"}
              >
                {busy === "sync" || status.phase === "syncing"
                  ? "Syncing…"
                  : "Sync now"}
              </Button>
              <Button
                variant="outlined"
                onClick={onTest}
                disabled={busy !== null}
              >
                {busy === "test" ? "Testing…" : "Test connection"}
              </Button>
              <Button variant="text" color="error" onClick={onDisconnect}>
                Disconnect and forget token
              </Button>
            </>
          ) : (
            <>
              <Button
                type="submit"
                variant="contained"
                disabled={!complete || busy !== null}
              >
                {busy === "connect" ? "Connecting…" : "Connect and sync"}
              </Button>
              <Button
                variant="outlined"
                onClick={onTest}
                disabled={!complete || busy !== null}
              >
                {busy === "test" ? "Testing…" : "Test connection"}
              </Button>
            </>
          )}
        </Box>
      </Box>

      {connected && (
        <Feedback tone={status.phase === "error" ? "error" : "neutral"}>
          {statusLine}
        </Feedback>
      )}
      {feedback && <Feedback tone={feedback.tone}>{feedback.text}</Feedback>}
    </Section>
  );
}

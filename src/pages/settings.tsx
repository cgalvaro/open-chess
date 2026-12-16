import { styled } from "@mui/material/styles";
import { PageTitle } from "@/components/pageTitle";
import { PageHeader, UiIcon, UiIconName } from "@/components/ui";
import AboutSettings from "@/sections/settings/about";
import AccountsSettings from "@/sections/settings/accounts";
import AppearanceSettings from "@/sections/settings/appearance";
import DataSettings from "@/sections/settings/data";
import EngineSettings from "@/sections/settings/engine";
import SyncSettings from "@/sections/settings/sync";

const SECTIONS: { id: string; label: string; icon: UiIconName }[] = [
  { id: "appearance", label: "Appearance", icon: "palette" },
  { id: "engine", label: "Engine", icon: "cpu" },
  { id: "accounts", label: "Accounts", icon: "user" },
  { id: "data", label: "Data", icon: "database" },
  { id: "sync", label: "Sync", icon: "sync" },
  { id: "about", label: "About", icon: "info" },
];

const Layout = styled("div")({
  display: "grid",
  gridTemplateColumns: "180px minmax(0, 820px)",
  gap: "var(--space-2xl)",
  alignItems: "start",
  "@media (max-width: 1099px)": { gridTemplateColumns: "minmax(0, 1fr)" },
});

const Index = styled("nav")({
  position: "sticky",
  top: "var(--space-xl)",
  display: "flex",
  flexDirection: "column",
  gap: 2,
  "& a": {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: 10,
    height: 40,
    padding: "0 var(--space-sm)",
    borderRadius: "var(--radius-control)",
    fontSize: "var(--text-sm)",
    fontWeight: 500,
    color: "var(--color-ink-2)",
    textDecoration: "none",
    transition: "background-color var(--dur-micro) var(--ease-out)",
  },
  "& a svg": { color: "var(--color-muted)" },
  "& a:hover": {
    background: "var(--color-paper-2)",
    color: "var(--color-ink)",
  },
  "& a:active": { background: "var(--color-paper-3)" },
  "@media (max-width: 1099px)": { display: "none" },
});

const Stack = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--region-gap)",
  minWidth: 0,
});

export default function SettingsPage() {
  return (
    <>
      <PageTitle title="Settings" />
      <PageHeader
        title="Settings"
        description="Everything stays in this browser unless you turn on sync."
      />
      <Layout>
        <Index aria-label="Settings sections">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`}>
              <UiIcon name={s.icon} size={18} />
              {s.label}
            </a>
          ))}
        </Index>
        <Stack>
          <AppearanceSettings />
          <EngineSettings />
          <AccountsSettings />
          <DataSettings />
          <SyncSettings />
          <AboutSettings />
        </Stack>
      </Layout>
    </>
  );
}

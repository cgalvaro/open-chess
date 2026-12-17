import { styled } from "@mui/material/styles";
import { useEffect, useRef, useState } from "react";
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
  { id: "board", label: "Board and pieces", icon: "puzzle" },
  { id: "accounts", label: "Accounts", icon: "user" },
  { id: "sync", label: "Sync", icon: "sync" },
  { id: "engine", label: "Engine", icon: "cpu" },
  { id: "data", label: "Data", icon: "database" },
  { id: "about", label: "About", icon: "info" },
];

const Layout = styled("div")({
  display: "grid",
  gridTemplateColumns: "200px minmax(0, 800px)",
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
    height: 44,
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
  "& a[aria-current='true']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
    fontWeight: 700,
    "& svg": { color: "inherit" },
  },
  "& a:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: 1,
  },
  "@media (max-width: 1099px)": { display: "none" },
});

/**
 * Phones and tablets: one scrolling row of jump links instead of the index.
 * The nav owns the opaque background; only the inner row is masked, so the
 * fade at the edge never lets the page content show through.
 */
const Chips = styled("nav")({
  display: "none",
  position: "sticky",
  top: 0,
  zIndex: 5,
  "@media (max-width: 959px)": { top: 52 },
  background: "var(--color-paper)",
  margin: "0 calc(-1 * var(--space-md)) var(--space-sm)",
  "& .row": {
    display: "flex",
    gap: "var(--space-xs)",
    overflowX: "auto",
    padding: "var(--space-xs) var(--space-md)",
    // Fade at the right edge says the row scrolls.
    maskImage:
      "linear-gradient(to right, black calc(100% - 36px), transparent)",
    scrollbarWidth: "none",
    "&::-webkit-scrollbar": { display: "none" },
  },
  "& a": {
    flex: "none",
    display: "inline-flex",
    alignItems: "center",
    height: 44,
    padding: "0 var(--space-sm)",
    borderRadius: "var(--radius-button)",
    background: "var(--color-surface)",
    boxShadow: "inset 0 0 0 1px var(--color-rule)",
    color: "var(--color-ink-2)",
    fontSize: "var(--text-sm)",
    fontWeight: 600,
    textDecoration: "none",
  },
  "& a:active": { background: "var(--color-paper-3)" },
  "& a[aria-current='true']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
    fontWeight: 700,
    boxShadow: "inset 0 0 0 2px var(--color-accent)",
  },
  "& a:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: 1,
  },
  "@media (max-width: 1099px)": { display: "block" },
});

const Stack = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-lg)",
  minWidth: 0,
});

export default function SettingsPage() {
  const [active, setActive] = useState(SECTIONS[0].id);
  const chipsRef = useRef<HTMLDivElement>(null);

  // Highlight the section under the top third of the screen.
  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (e): e is HTMLElement => !!e
    );
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const first = SECTIONS.find((s) => seen.get(s.id));
        if (first) setActive(first.id);
      },
      { rootMargin: "-25% 0px -60% 0px" }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);

  // Keep the active chip in view inside its row.
  useEffect(() => {
    const row = chipsRef.current;
    const chip = row?.querySelector<HTMLElement>("a[aria-current='true']");
    if (!row || !chip) return;
    row.scrollTo({
      left: chip.offsetLeft - row.clientWidth / 2 + chip.offsetWidth / 2,
      behavior: "smooth",
    });
  }, [active]);

  return (
    <>
      <PageTitle title="Settings" />
      <PageHeader
        title="Settings"
        description="Everything stays in this browser unless you turn on GitHub sync."
      />
      <Chips aria-label="Settings sections">
        <div className="row" ref={chipsRef}>
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              aria-current={active === s.id ? "true" : undefined}
            >
              {s.label}
            </a>
          ))}
        </div>
      </Chips>
      <Layout>
        <Index aria-label="Settings sections">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              aria-current={active === s.id ? "true" : undefined}
            >
              <UiIcon name={s.icon} size={18} />
              {s.label}
            </a>
          ))}
        </Index>
        <Stack>
          <AppearanceSettings />
          <AccountsSettings />
          <SyncSettings />
          <EngineSettings />
          <DataSettings />
          <AboutSettings />
        </Stack>
      </Layout>
    </>
  );
}

import { styled } from "@mui/material/styles";
import { useRouter } from "next/router";
import { useRef, type PropsWithChildren } from "react";
import { usePageEnter } from "@/lib/motion/enter";
import AppServices from "@/sections/appServices";
import CommandPalette from "@/sections/command";
import { AppThemeProvider } from "@/theme";
import { shell } from "@/theme/tokens";
import { MobileBottomBar, MobileTopBar } from "./MobileNav";
import { isWorkspaceRoute, sectionLabel, sectionOf } from "./navConfig";
import { SectionTabs } from "./SectionTabs";
import { SideNav } from "./SideNav";

const Shell = styled("div")({
  // The width the sidebar takes, so a photograph can run from edge to edge.
  "--nav-w": `${shell.sidebarWidth}px`,
  "&[data-workspace='true']": { "--nav-w": `${shell.railWidth}px` },
  [`@media (max-width: ${shell.railMax}px)`]: {
    "--nav-w": `${shell.railWidth}px`,
  },
  [`@media (max-width: ${shell.mobileMax}px)`]: {
    "&, &[data-workspace='true']": { "--nav-w": "0px" },
  },
  // What the section tabs take from a board that fills the screen.
  "--tabs-h": "0px",
  "&[data-tabs='true']": { "--tabs-h": `${shell.sectionTabsHeight}px` },
  display: "flex",
  minHeight: "100dvh",
  background: "var(--color-paper)",
});

const Column = styled("div")({
  flex: 1,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
});

const Main = styled("main")({
  flex: 1,
  minWidth: 0,
  // The space over the page, so a photograph can climb exactly that far.
  "--page-top": "var(--space-xl)",
  padding: "var(--page-top) var(--space-2xl) var(--space-2xl)",
  "&[data-workspace='true']": {
    "--page-top": "var(--space-lg)",
    padding: "var(--page-top) var(--space-xl)",
  },
  "&:focus-visible": { outline: "none" },

  [`@media (max-width: ${shell.railMax}px)`]: {
    padding: "var(--page-top) var(--space-xl) var(--space-2xl)",
    "&[data-workspace='true']": {
      "--page-top": "var(--space-md)",
      padding: "var(--page-top) var(--space-lg)",
    },
  },
  [`@media (max-width: ${shell.mobileMax}px)`]: {
    "--page-top": "var(--space-lg)",
    padding: `var(--page-top) var(--space-md) calc(${shell.mobileBarHeight}px + var(--space-xl) + env(safe-area-inset-bottom))`,
    "&[data-workspace='true']": {
      "--page-top": "var(--space-sm)",
      padding: `var(--page-top) var(--space-md) calc(${shell.mobileBarHeight}px + var(--space-md) + env(safe-area-inset-bottom))`,
    },
  },
});

/** The one container: reading pages cap at --container and centre; workspaces take the width. */
const Measure = styled("div")({
  width: "100%",
  maxWidth: "var(--container)",
  marginLeft: "auto",
  marginRight: "auto",
  "main[data-workspace='true'] > &": { maxWidth: "none" },
});

const SkipLink = styled("a")({
  position: "absolute",
  left: "var(--space-sm)",
  top: "var(--space-sm)",
  zIndex: "var(--z-tooltip)",
  display: "inline-flex",
  alignItems: "center",
  minHeight: 44,
  padding: "0 var(--space-md)",
  borderRadius: "var(--radius-control)",
  background: "var(--color-ink)",
  color: "var(--color-paper)",
  fontWeight: 600,
  textDecoration: "none",
  transform: "translateY(-200%)",
  "&:focus-visible": { transform: "none" },
});

export default function Layout({ children }: PropsWithChildren) {
  const { pathname } = useRouter();
  const workspace = isWorkspaceRoute(pathname);
  const section = sectionOf(pathname);
  const measure = useRef<HTMLDivElement>(null);
  usePageEnter(measure, pathname);

  return (
    <AppThemeProvider>
      <AppServices />
      <SkipLink href="#main">Skip to content</SkipLink>
      <Shell
        data-workspace={workspace ? "true" : "false"}
        data-tabs={section ? "true" : "false"}
      >
        <SideNav pathname={pathname} collapsed={workspace} />
        <Column>
          <MobileTopBar pathname={pathname} section={sectionLabel(pathname)} />
          {section?.tabs && (
            <SectionTabs
              label={section.label}
              tabs={section.tabs}
              pathname={pathname}
              workspace={workspace}
            />
          )}
          <Main
            id="main"
            key={pathname}
            tabIndex={-1}
            data-workspace={workspace ? "true" : "false"}
          >
            <Measure ref={measure}>{children}</Measure>
          </Main>
        </Column>
      </Shell>
      <MobileBottomBar pathname={pathname} />
      <CommandPalette />
    </AppThemeProvider>
  );
}

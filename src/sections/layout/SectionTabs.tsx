import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { shell } from "@/theme/tokens";
import type { NavTab } from "./navConfig";

const MOBILE = `@media (max-width: ${shell.mobileMax}px)`;

/* The padding of the page below, so the tabs share its left edge. */
const Strip = styled("nav")({
  height: shell.sectionTabsHeight,
  padding: "0 var(--space-2xl)",
  background: "var(--color-paper)",
  boxShadow: "inset 0 -1px 0 var(--color-rule-2)",
  "&[data-workspace='true']": { padding: "0 var(--space-xl)" },
  [`@media (max-width: ${shell.railMax}px)`]: {
    padding: "0 var(--space-xl)",
    "&[data-workspace='true']": { padding: "0 var(--space-lg)" },
  },
  [MOBILE]: {
    height: "auto",
    "&, &[data-workspace='true']": { padding: "4px var(--space-md)" },
  },
});

const Row = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-xs)",
  height: "100%",
  maxWidth: "var(--container)",
  marginInline: "auto",
  "[data-workspace='true'] > &": { maxWidth: "none" },
});

const Tab = styled(NextLink)({
  display: "flex",
  alignItems: "baseline",
  gap: 10,
  minHeight: 44,
  paddingInline: 14,
  lineHeight: "44px",
  borderRadius: "var(--radius-control)",
  color: "var(--color-ink-2)",
  fontSize: "var(--text-sm)",
  fontWeight: 600,
  whiteSpace: "nowrap",
  textDecoration: "none",
  transition: "background-color var(--dur-micro) var(--ease-out)",
  // The first word stands on the left edge of the page, not its patch.
  "&:first-of-type": { marginLeft: -14 },
  "& .hint": { color: "var(--color-muted)", fontWeight: 400 },
  "@media (hover: hover)": {
    "&:hover": { background: "var(--color-paper-2)" },
  },
  "&:active": { background: "var(--color-paper-3)" },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: -2,
  },
  "&[aria-current='page']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
    "& .hint": { color: "inherit" },
  },
  [MOBILE]: {
    flex: 1,
    justifyContent: "center",
    "&:first-of-type": { marginLeft: 0 },
    "& .hint": { display: "none" },
  },
});

/** The two halves of a place in the menu, each with what it is for. */
export function SectionTabs({
  label,
  tabs,
  pathname,
  workspace,
}: {
  label: string;
  tabs: NavTab[];
  pathname: string;
  workspace: boolean;
}) {
  return (
    <Strip aria-label={label} data-workspace={workspace ? "true" : "false"}>
      <Row>
        {tabs.map((tab) => (
          <Tab
            key={tab.href}
            href={tab.href}
            aria-current={tab.href === pathname ? "page" : undefined}
          >
            {tab.label}
            <span className="hint">{tab.hint}</span>
          </Tab>
        ))}
      </Row>
    </Strip>
  );
}

import { styled } from "@mui/material/styles";
import { ReactNode, createContext, useContext } from "react";
import {
  Card,
  Illustration,
  IllustrationName,
  StickyActionBar,
  UiIcon,
  UiIconName,
} from "@/components/ui";

export const Actions = styled("div")({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "var(--space-sm)",
});

/* On phones the main buttons dock above the tab bar, within thumb reach. */
export const PhoneCtx = createContext(false);
export const usePhone = () => useContext(PhoneCtx);

export function Dock({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  const phone = usePhone();
  return phone ? (
    <StickyActionBar label={label}>{children}</StickyActionBar>
  ) : (
    <Actions>{children}</Actions>
  );
}

export const btnSize = (phone: boolean) => (phone ? "hero" : "large");

const HeroGrid = styled("div")({
  display: "grid",
  gridTemplateAreas: '"title art" "body body"',
  gridTemplateColumns: "minmax(0, 1fr) auto",
  columnGap: "var(--space-md)",
  rowGap: "var(--space-sm)",
  alignItems: "center",
  "& .title": { gridArea: "title", minWidth: 0 },
  "& .title h2": {
    margin: 0,
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-lg)",
    fontWeight: "var(--title-weight)",
    lineHeight: 1.2,
    letterSpacing: "var(--tracking-head)",
    color: "var(--color-ink)",
    textWrap: "balance",
  },
  "& .art": { gridArea: "art", display: "grid", placeItems: "center" },
  "& .body": { gridArea: "body", minWidth: 0 },
});

/** The calm green card for a moment worth marking: a title beside a small picture, the words under both. */
export function HeroCard({
  title,
  scene,
  label,
  neutral = false,
  compact = false,
  children,
}: {
  /** A smaller picture, for phones where the card must fit above the dock. */
  compact?: boolean;
  title: ReactNode;
  scene: IllustrationName;
  label?: string;
  /** A raised neutral card instead of the green one, for results that are not a win. */
  neutral?: boolean;
  children: ReactNode;
}) {
  return (
    <Card
      as="section"
      tone={neutral ? "raised" : "tint"}
      padding="md"
      aria-label={label}
    >
      <HeroGrid>
        <div className="title">
          <h2>{title}</h2>
        </div>
        <div className="art" aria-hidden>
          <Illustration name={scene} size={compact ? 48 : 80} />
        </div>
        <div className="body">{children}</div>
      </HeroGrid>
    </Card>
  );
}

const NavRoot = styled("button")({
  flex: "none",
  display: "grid",
  placeItems: "center",
  width: 48,
  height: 48,
  padding: 0,
  borderRadius: "var(--radius-control)",
  border: "none",
  background: "var(--color-surface)",
  color: "var(--color-ink)",
  boxShadow: "0 0 0 1px var(--color-rule-2), 0 2px 0 0 var(--color-edge)",
  cursor: "pointer",
  transition: "transform var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover:not(:disabled)": { background: "var(--color-paper-2)" },
  },
  "&:active:not(:disabled)": {
    transform: "translateY(2px)",
    boxShadow: "0 0 0 1px var(--color-rule-2)",
  },
  "&:disabled": {
    cursor: "not-allowed",
    color: "var(--color-muted)",
    background: "transparent",
    boxShadow: "inset 0 0 0 1px var(--color-rule)",
    opacity: 0.55,
  },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: 2,
  },
  "@media (prefers-reduced-motion: reduce)": {
    transition: "none",
    "&:active:not(:disabled)": { transform: "none" },
  },
});

/** A 48 px move-navigation button: raised when it works, flat and faint when it does not. */
export function LessonNav({
  label,
  icon,
  onClick,
  disabled,
  shortcut,
}: {
  label: string;
  icon: UiIconName;
  onClick?: () => void;
  disabled?: boolean;
  shortcut?: string;
}) {
  return (
    <NavRoot
      type="button"
      aria-label={label}
      aria-keyshortcuts={shortcut}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      <UiIcon name={icon} size={20} strokeWidth={2.2} />
    </NavRoot>
  );
}

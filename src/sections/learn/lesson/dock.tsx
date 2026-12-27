import { styled } from "@mui/material/styles";
import { ReactNode, createContext, useContext } from "react";
import { Card, StickyActionBar, UiIcon, UiIconName } from "@/components/ui";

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

const HeroTitle = styled("h2")({
  margin: "0 0 var(--space-sm)",
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-xl)",
  fontWeight: "var(--title-weight)",
  lineHeight: 1.15,
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
  textWrap: "balance",
});

/** A moment worth marking: the dark ground for a clean result, the plain page for one with misses. */
export function HeroCard({
  title,
  label,
  neutral = false,
  children,
}: {
  title: ReactNode;
  label?: string;
  /** On the page instead of the dark ground, for results that are not a win. */
  neutral?: boolean;
  children: ReactNode;
}) {
  return (
    <Card
      as="section"
      className="oc-rise"
      tone={neutral ? "raised" : "tint"}
      aria-label={label}
    >
      <HeroTitle>{title}</HeroTitle>
      {children}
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
  boxShadow: "inset 0 0 0 1px var(--color-rule)",
  cursor: "pointer",
  transition: "transform var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover:not(:disabled)": { background: "var(--color-paper-2)" },
  },
  "&:active:not(:disabled)": {
    transform: "translateY(1px)",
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

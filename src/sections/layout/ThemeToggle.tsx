import { UiIcon } from "@/components/ui";
import { THEME_MODE_LABELS, useThemeMode } from "@/theme";
import { IconBtn, NavItemButton } from "./navItem";

/**
 * Switches between the light and dark modes. The label names the mode you
 * switch to. Both labels are rendered and CSS shows the right one, so the
 * label never flashes the wrong mode on load.
 */
export function ThemeToggle() {
  const { toggleMode } = useThemeMode();
  return (
    <NavItemButton
      type="button"
      onClick={toggleMode}
      data-label="Switch mode"
      aria-label="Switch between light and dark mode"
    >
      <span className="only-dark" style={{ display: "contents" }}>
        <UiIcon name="sun" size={18} />
      </span>
      <span className="only-light" style={{ display: "contents" }}>
        <UiIcon name="moon" size={18} />
      </span>
      <span className="only-dark nav-label">
        {THEME_MODE_LABELS.light}
        <span className="mode-word"> mode</span>
      </span>
      <span className="only-light nav-label">
        {THEME_MODE_LABELS.dark}
        <span className="mode-word"> mode</span>
      </span>
    </NavItemButton>
  );
}

/** Compact icon-only variant for the mobile top bar. */
export function ThemeToggleIcon() {
  const { toggleMode } = useThemeMode();
  return (
    <IconBtn
      type="button"
      onClick={toggleMode}
      aria-label="Switch between light and dark mode"
    >
      <span className="only-dark" style={{ display: "contents" }}>
        <UiIcon name="sun" size={20} />
      </span>
      <span className="only-light" style={{ display: "contents" }}>
        <UiIcon name="moon" size={20} />
      </span>
    </IconBtn>
  );
}

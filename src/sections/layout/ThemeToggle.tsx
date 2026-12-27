import { UiIcon } from "@/components/ui";
import { revealTheme } from "@/lib/motion/viewTransition";
import { THEME_MODE_LABELS, useThemeMode } from "@/theme";
import { NavItemButton } from "./navItem";

/** The middle of the control that was pressed: the new mode opens from there. */
export const centreOf = (el: Element) => {
  const box = el.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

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
      onClick={(e) => revealTheme(toggleMode, centreOf(e.currentTarget))}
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

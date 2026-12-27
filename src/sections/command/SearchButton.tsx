import { styled } from "@mui/material/styles";
import { useSetAtom } from "jotai";
import { KeyHint, UiIcon } from "@/components/ui";
import { IconBtn, NavItemButton, RAIL } from "@/sections/layout/navItem";
import { commandOpenAtom } from "./state";

const Keys = styled("span")({
  marginLeft: "auto",
  '[data-collapsed="true"] &': { display: "none" },
  [RAIL]: { "[data-shell-nav] &": { display: "none" } },
});

/** Opens the command palette, from the sidebar. */
export function SearchButton() {
  const setOpen = useSetAtom(commandOpenAtom);
  return (
    <NavItemButton
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Search the app"
      aria-keyshortcuts="Control+K Meta+K"
    >
      <UiIcon name="search" size={20} />
      <span className="nav-label">Search</span>
      <Keys>
        <KeyHint keys={["Ctrl", "K"]} tone="subtle" standalone />
      </Keys>
    </NavItemButton>
  );
}

/** Opens the command palette, from the phone's top bar. */
export function SearchIcon() {
  const setOpen = useSetAtom(commandOpenAtom);
  return (
    <IconBtn
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Search the app"
    >
      <UiIcon name="search" size={20} />
    </IconBtn>
  );
}

import {
  InputAdornment,
  ListItemIcon,
  Menu,
  MenuItem,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { ReactNode, useState } from "react";
import { UiIcon } from "@/components/ui";

const Row = styled("div")({
  display: "flex",
  gap: "var(--space-xs)",
  overflowX: "auto",
  scrollbarWidth: "none",
  "&::-webkit-scrollbar": { display: "none" },
  // Room for the focus ring, without moving the first chip in.
  margin: "0 -4px",
  padding: "4px",
  // A soft fade at the right edge says the row scrolls on.
  "@media (max-width: 599px)": {
    margin: "0 calc(-1 * var(--space-md))",
    padding: "4px var(--space-md)",
    maskImage: "linear-gradient(to right, #000 calc(100% - 40px), transparent)",
    WebkitMaskImage:
      "linear-gradient(to right, #000 calc(100% - 40px), transparent)",
  },
});

const Chip = styled("button", {
  shouldForwardProp: (p) => p !== "active",
})<{ active: boolean }>(({ active }) => ({
  position: "relative",
  flex: "none",
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  height: 40,
  padding: "0 14px",
  borderRadius: "var(--radius-control)",
  font: "inherit",
  fontSize: "var(--text-sm)",
  fontWeight: 600,
  cursor: "pointer",
  whiteSpace: "nowrap",
  border: "1px solid var(--color-rule)",
  background: active ? "var(--color-accent-soft)" : "var(--color-surface)",
  color: active ? "var(--color-accent-soft-ink)" : "var(--color-ink-2)",
  borderColor: active ? "var(--color-accent-soft-edge)" : "var(--color-rule)",
  transition: "transform var(--dur-micro) var(--ease-out)",
  // A 44px target around the 40px chip.
  "&::before": { content: '""', position: "absolute", inset: "-2px" },
  "@media (hover: hover)": {
    "&:hover": { background: active ? undefined : "var(--color-paper-2)" },
  },
  "&:active": { transform: "translateY(1px)" },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: 2,
  },
  "@media (prefers-reduced-motion: reduce)": {
    transition: "none",
    "&:active": { transform: "none" },
  },
}));

export interface Option<T extends string> {
  value: T;
  label: string;
  count: number;
  icon?: ReactNode;
}

interface MenuChipProps<T extends string> {
  /** What the chip filters, shown when nothing is chosen. */
  label: string;
  value?: T;
  options: Option<T>[];
  onChange: (value: T | undefined) => void;
}

/** One filter: a chip that opens a short menu; with a value it turns green and names it. */
export function MenuChip<T extends string>({
  label,
  value,
  options,
  onChange,
}: MenuChipProps<T>) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const current = options.find((o) => o.value === value);
  return (
    <>
      <Chip
        type="button"
        active={!!current}
        aria-haspopup="menu"
        aria-expanded={!!el}
        onClick={(e) => setEl(e.currentTarget)}
      >
        {current ? <UiIcon name="check" size={14} strokeWidth={2.4} /> : null}
        {current ? current.label : label}
        <UiIcon name="chevronDown" size={14} />
      </Chip>
      <Menu
        open={!!el}
        anchorEl={el}
        onClose={() => setEl(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      >
        <MenuItem
          sx={{ minHeight: 44 }}
          selected={!current}
          onClick={() => {
            onChange(undefined);
            setEl(null);
          }}
        >
          Any
        </MenuItem>
        {options.map((o) => (
          <MenuItem
            key={o.value}
            sx={{ minHeight: 44, gap: 1 }}
            selected={o.value === value}
            onClick={() => {
              onChange(o.value);
              setEl(null);
            }}
          >
            {o.icon && <ListItemIcon>{o.icon}</ListItemIcon>}
            {o.label}
            <span
              style={{
                marginLeft: "auto",
                paddingLeft: 16,
                color: "var(--color-muted)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {o.count}
            </span>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

export function ClearChip({ onClick }: { onClick: () => void }) {
  return (
    <Chip type="button" active={false} onClick={onClick}>
      <UiIcon name="close" size={14} strokeWidth={2.2} />
      Clear
    </Chip>
  );
}

export function ChipRow({
  children,
  label = "Filters",
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <Row role="group" aria-label={label}>
      {children}
    </Row>
  );
}

export function SearchField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <TextField
      fullWidth
      type="search"
      placeholder="Search player, opening or ECO"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      slotProps={{
        htmlInput: { "aria-label": "Search games" },
        input: {
          startAdornment: (
            <InputAdornment
              position="start"
              sx={{ color: "var(--color-muted)" }}
            >
              <UiIcon name="search" size={18} />
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

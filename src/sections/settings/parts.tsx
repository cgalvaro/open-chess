import { Box, ButtonBase, Typography } from "@mui/material";
import { ReactNode, useEffect, useId, useState } from "react";
import {
  Card,
  CardTitle,
  StatusChip,
  StatusChipVariant,
  UiIcon,
  UiIconName,
} from "@/components/ui";

/** Inline padding shared by a card's header and rows, so everything lines up. */
const PAD = { xs: "var(--space-md)", sm: "var(--space-lg)" };

interface SettingsCardProps {
  id?: string;
  icon: UiIconName;
  title: ReactNode;
  description?: ReactNode;
  /** A chip or short fact at the top right of the header. */
  status?: ReactNode;
  /** Red icon tile, for the destructive group. */
  danger?: boolean;
  /** Rarely used: folded away on phones until the header is tapped. */
  collapsible?: boolean;
  children: ReactNode;
}

/** One group of settings: a raised card with an icon, a heading, a short description and its rows. */
export function SettingsCard({
  id,
  icon,
  title,
  description,
  status,
  danger,
  collapsible = false,
  children,
}: SettingsCardProps) {
  // Folded on phones only, by CSS, so the server and client markup agree.
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  const foldable = collapsible;
  // A jump link (#engine) opens the group it points to.
  useEffect(() => {
    if (!collapsible || !id) return;
    const check = () => {
      if (window.location.hash === `#${id}`) setOpen(true);
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [collapsible, id]);
  return (
    <Card as="section" id={id} padding="none" style={{ scrollMarginTop: 120 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "flex-start",
          gap: "var(--space-sm)",
          px: PAD,
          pt: { xs: "var(--space-md)", sm: "var(--space-lg)" },
          pb: "var(--space-xs)",
        }}
      >
        <Box
          aria-hidden
          sx={{
            display: "grid",
            placeItems: "center",
            width: 40,
            height: 40,
            flex: "none",
            borderRadius: "var(--radius-control)",
            background: danger
              ? "var(--color-error-soft)"
              : "var(--color-accent-soft)",
            color: danger
              ? "var(--color-error-soft-ink)"
              : "var(--color-accent-soft-ink)",
          }}
        >
          <UiIcon name={icon} size={22} strokeWidth={1.8} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <CardTitle>{title}</CardTitle>
          {description && (
            <Typography
              sx={{
                mt: "var(--space-3xs)",
                fontSize: "var(--text-sm)",
                lineHeight: 1.5,
                color: "var(--color-muted)",
                textWrap: "pretty",
              }}
            >
              {description}
            </Typography>
          )}
        </Box>
        {status && <Box sx={{ flex: "none", pt: "6px" }}>{status}</Box>}
        {foldable && (
          <ButtonBase
            aria-expanded={open}
            aria-controls={bodyId}
            aria-label={`${typeof title === "string" ? title : "Section"}, ${open ? "hide" : "show"} settings`}
            onClick={() => setOpen(!open)}
            sx={{
              flex: "none",
              display: "none",
              "@media (max-width: 599.95px)": { display: "inline-flex" },
              width: 44,
              height: 44,
              margin: "-2px -8px -2px 0",
              borderRadius: "var(--radius-control)",
              color: "var(--color-ink-2)",
              "&:focus-visible": {
                outline: "2px solid var(--color-focus)",
                outlineOffset: 1,
              },
              "&:active": { background: "var(--color-paper-3)" },
              "& svg": {
                transition: "transform var(--dur-micro) var(--ease-out)",
                transform: open ? "rotate(180deg)" : "none",
              },
              "@media (prefers-reduced-motion: reduce)": {
                "& svg": { transition: "none" },
              },
            }}
          >
            <UiIcon name="chevronDown" size={20} />
          </ButtonBase>
        )}
      </Box>
      <Box
        id={bodyId}
        data-open={foldable ? String(open) : undefined}
        sx={{
          pb: "var(--space-xs)",
          "@media (max-width: 599.95px)": {
            "&[data-open='false']": { display: "none" },
          },
        }}
      >
        {children}
      </Box>
    </Card>
  );
}

interface SettingRowProps {
  label: ReactNode;
  description?: ReactNode;
  /** Control shown on the right on wide screens, below on phones when it is wide. */
  control?: ReactNode;
  children?: ReactNode;
  htmlFor?: string;
  /** Render the whole row as a label, so tapping anywhere toggles its switch. */
  asLabel?: boolean;
  /** Red heading and a warning tone, for the destructive row. */
  danger?: boolean;
}

/** One setting: label and help text on the left, the control on the right. At least 64 px tall. */
export function SettingRow({
  label,
  description,
  control,
  children,
  htmlFor,
  asLabel,
  danger,
}: SettingRowProps) {
  return (
    <Box
      component={asLabel ? "label" : "div"}
      data-row=""
      sx={{
        position: "relative",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: {
          xs: "var(--space-xs) var(--space-sm)",
          sm: "var(--space-xs) var(--space-lg)",
        },
        minHeight: "var(--row-h)",
        px: PAD,
        py: "var(--space-sm)",
        cursor: asLabel ? "pointer" : undefined,
        "[data-row] + &::before": {
          content: '""',
          position: "absolute",
          top: 0,
          insetInline: PAD,
          height: "1px",
          background: "var(--color-rule)",
        },
        ...(asLabel && {
          "@media (hover: hover)": {
            "&:hover": { background: "var(--color-paper-2)" },
          },
          "&:has(:focus-visible)": {
            outline: "2px solid var(--color-focus)",
            outlineOffset: -2,
          },
        }),
      }}
    >
      <Box sx={{ minWidth: 0, flex: "1 1 220px" }}>
        <Typography
          component={htmlFor ? "label" : "div"}
          htmlFor={htmlFor}
          sx={{
            fontWeight: 600,
            fontSize: "var(--text-md)",
            lineHeight: 1.35,
            color: danger ? "var(--color-error)" : "var(--color-ink)",
          }}
        >
          {label}
        </Typography>
        {description && (
          <Typography
            sx={{
              mt: "var(--space-3xs)",
              fontSize: "var(--text-sm)",
              lineHeight: 1.45,
              color: "var(--color-muted)",
              textWrap: "pretty",
            }}
          >
            {description}
          </Typography>
        )}
        {children}
      </Box>
      {control && (
        <Box
          sx={{
            flex: "0 1 auto",
            minWidth: 0,
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap",
            "@media (max-width: 599px)": {
              "&:has(.MuiTextField-root, .MuiSelect-root, .MuiSlider-root, [data-wide])":
                { flex: "1 1 100%", justifyContent: "flex-start" },
            },
          }}
        >
          {control}
        </Box>
      )}
    </Box>
  );
}

/** Small help paragraph inside a card, aligned with its rows. */
export function HelpText({ children }: { children: ReactNode }) {
  return (
    <Typography
      sx={{
        fontSize: "var(--text-sm)",
        lineHeight: 1.55,
        color: "var(--color-muted)",
        px: PAD,
        py: "var(--space-xs)",
        maxWidth: 680,
        textWrap: "pretty",
      }}
    >
      {children}
    </Typography>
  );
}

/** Feedback line below an action ("Exported 120 records."). */
export function Feedback({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "ok" | "error";
  children: ReactNode;
}) {
  return (
    <Typography
      role={tone === "error" ? "alert" : "status"}
      sx={{
        mt: 1,
        fontSize: "var(--text-sm)",
        lineHeight: 1.5,
        fontWeight: tone === "neutral" ? 400 : 600,
        color:
          tone === "error"
            ? "var(--color-error)"
            : tone === "ok"
              ? "var(--color-accent)"
              : "var(--color-ink-2)",
      }}
    >
      {children}
    </Typography>
  );
}

/** A feedback line that sits in a card's rail, padded like a row. */
export function CardNote({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "ok" | "error";
  children: ReactNode;
}) {
  return (
    <Box sx={{ px: PAD, pb: "var(--space-xs)" }}>
      <Feedback tone={tone}>{children}</Feedback>
    </Box>
  );
}

export const SETTINGS_PAD = PAD;

/** A state chip a step stronger than the kit default, with a ring so it reads in dark. */
export function Chip({
  label,
  variant,
  icon,
}: {
  label: ReactNode;
  variant: StatusChipVariant;
  icon?: UiIconName | null;
}) {
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        "& > span": {
          height: 26,
          fontSize: "var(--text-sm)",
          fontWeight: 700,
          boxShadow:
            "inset 0 0 0 1px color-mix(in oklch, currentColor 40%, transparent)",
        },
      }}
    >
      <StatusChip label={label} variant={variant} icon={icon} size="md" />
    </Box>
  );
}

/** The word beside a switch, so off reads as a choice, not as disabled. */
export function OnOff({ on }: { on: boolean }) {
  return (
    <Typography
      component="span"
      sx={{
        minWidth: "3ch",
        textAlign: "right",
        fontSize: "var(--text-sm)",
        fontWeight: 700,
        color: on ? "var(--color-accent)" : "var(--color-ink-2)",
      }}
    >
      {on ? "On" : "Off"}
    </Typography>
  );
}

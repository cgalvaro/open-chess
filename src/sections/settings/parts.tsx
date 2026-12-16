import { Box, Typography } from "@mui/material";
import { ReactNode } from "react";

interface SettingRowProps {
  label: ReactNode;
  description?: ReactNode;
  /** Control shown on the right on wide screens, below on phones. */
  control?: ReactNode;
  children?: ReactNode;
  htmlFor?: string;
}

/** One setting: label and help text on the left, the control on the right. */
export function SettingRow({
  label,
  description,
  control,
  children,
  htmlFor,
}: SettingRowProps) {
  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: { xs: "wrap", sm: "nowrap" },
        alignItems: { xs: "flex-start", sm: "center" },
        justifyContent: "space-between",
        gap: { xs: 1, sm: 3 },
        py: 2,
        borderTop: "1px solid var(--color-rule-2)",
        "&:first-of-type": { borderTop: "none", pt: 0.5 },
      }}
    >
      <Box sx={{ minWidth: 0, flex: "1 1 260px" }}>
        <Typography
          component={htmlFor ? "label" : "div"}
          htmlFor={htmlFor}
          sx={{
            fontWeight: 500,
            fontSize: "var(--text-md)",
            color: "var(--color-ink)",
          }}
        >
          {label}
        </Typography>
        {description && (
          <Typography
            sx={{
              mt: 0.25,
              fontSize: "var(--text-sm)",
              lineHeight: 1.45,
              color: "var(--color-muted)",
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
            flex: { xs: "1 1 100%", sm: "0 0 auto" },
            display: "flex",
            justifyContent: { xs: "flex-start", sm: "flex-end" },
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap",
          }}
        >
          {control}
        </Box>
      )}
    </Box>
  );
}

/** Small help paragraph inside a section. */
export function HelpText({ children }: { children: ReactNode }) {
  return (
    <Typography
      sx={{
        fontSize: "var(--text-sm)",
        lineHeight: 1.55,
        color: "var(--color-ink-2)",
        mb: 1.5,
        maxWidth: 680,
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
        color:
          tone === "error"
            ? "var(--color-error)"
            : tone === "ok"
              ? "var(--color-success)"
              : "var(--color-ink-2)",
      }}
    >
      {children}
    </Typography>
  );
}

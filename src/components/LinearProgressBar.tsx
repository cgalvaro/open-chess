import { Box, LinearProgress, LinearProgressProps } from "@mui/material";

export default function LinearProgressBar({
  value,
  label,
  ...rest
}: LinearProgressProps & { value: number; label: string }) {
  if (value === 0) return null;

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "auto 1fr auto",
        alignItems: "center",
        columnGap: "12px",
        width: "100%",
      }}
    >
      <Box
        component="span"
        sx={{ fontSize: "var(--text-sm)", color: "var(--color-ink-2)" }}
      >
        {label}
      </Box>
      <LinearProgress
        variant="determinate"
        value={value}
        aria-label={label}
        {...rest}
      />
      <Box
        component="span"
        sx={{
          fontFamily: "var(--font-outlier)",
          fontSize: "var(--text-xs)",
          color: "var(--color-muted)",
          minWidth: "3.5ch",
          textAlign: "right",
        }}
      >
        {`${Math.round(value)}%`}
      </Box>
    </Box>
  );
}

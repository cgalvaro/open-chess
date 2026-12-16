import { Icon } from "@iconify/react";
import {
  Box,
  Grid2 as Grid,
  IconButton,
  Popover,
  Slider as MuiSlider,
  TypographyProps,
} from "@mui/material";
import { useId, useState } from "react";

export interface Props {
  value: number;
  setValue: (value: number) => void;
  min: number;
  max: number;
  label: string;
  size?: number;
  marksFilter?: number;
  step?: number;
  infoContent?: TypographyProps["children"];
}

const POPOVER_ID = "mouse-over-popover";

export default function Slider({
  value,
  setValue,
  min,
  max,
  label,
  size = 11,
  marksFilter,
  step = 1,
  infoContent,
}: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const open = Boolean(anchor);
  // useId gives a token without spaces, so aria-labelledby names the slider.
  const labelId = `${useId()}-label`;

  // A mark on every marksFilter-th value, counting from min.
  const marks: { value: number; label: string }[] = [];
  if (marksFilter && marksFilter > 0) {
    for (let v = min; v <= max; v += marksFilter) {
      marks.push({ value: v, label: String(v) });
    }
  }

  const hideReadout = step === 1 && !!marksFilter;

  return (
    <Grid container justifyContent="center" alignItems="center" size={12}>
      <Grid size={size}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            width: "100%",
            gap: 1,
            mb: 0.5,
          }}
        >
          <Box
            component="span"
            id={labelId}
            sx={{
              fontSize: "var(--text-sm)",
              fontWeight: 600,
              color: "var(--color-ink-2)",
            }}
          >
            {label}
          </Box>

          {infoContent && (
            <>
              <IconButton
                size="small"
                aria-label={`About ${label}`}
                aria-haspopup="true"
                aria-owns={open ? POPOVER_ID : undefined}
                onMouseEnter={(e) => setAnchor(e.currentTarget)}
                onMouseLeave={() => setAnchor(null)}
                onClick={(e) => setAnchor(e.currentTarget)}
                sx={{
                  p: "2px",
                  color: "var(--color-muted)",
                  minWidth: "var(--hit)",
                  minHeight: "var(--hit)",
                  my: "-14px",
                }}
              >
                <Icon icon="mdi:info-outline" fontSize="1rem" />
              </IconButton>
              <Popover
                id={POPOVER_ID}
                open={open}
                anchorEl={anchor}
                onClose={() => setAnchor(null)}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
                transformOrigin={{ vertical: "top", horizontal: "center" }}
                disableRestoreFocus
                sx={{ pointerEvents: "none" }}
              >
                <Box
                  sx={{
                    p: "16px",
                    maxWidth: 420,
                    fontSize: "var(--text-sm)",
                    lineHeight: 1.5,
                    color: "var(--color-ink-2)",
                  }}
                >
                  {infoContent}
                </Box>
              </Popover>
            </>
          )}

          {!hideReadout && (
            <Box
              component="span"
              sx={{
                ml: "auto",
                fontFamily: "var(--font-outlier)",
                fontSize: "var(--text-sm)",
                fontWeight: 600,
                color: "var(--color-ink)",
              }}
            >
              {value}
            </Box>
          )}
        </Box>

        <MuiSlider
          aria-labelledby={labelId}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(_, v) => setValue(v as number)}
          marks={marks.length > 0 ? marks : false}
          valueLabelDisplay={marksFilter && step !== 1 ? "auto" : "off"}
          sx={{ mb: marksFilter ? 2.5 : 1 }}
        />
      </Grid>
    </Grid>
  );
}

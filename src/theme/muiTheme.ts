import { createTheme, CSSObject, Theme } from "@mui/material/styles";
import { CSSProperties } from "react";
import {
  ColorTokens,
  darkColors,
  fonts,
  lightColors,
  motion,
  oklchToHex,
  radius,
  typeScale,
} from "./tokens";

/*
 * MUI maps onto the token block. Palette values are the same tokens converted
 * to hex (MUI computes channels from them); every component override paints
 * with the CSS variables, so the token block stays the one source.
 */

declare module "@mui/material/styles" {
  interface TypographyVariants {
    stat: CSSProperties;
    notation: CSSProperties;
    label: CSSProperties;
  }
  interface TypographyVariantsOptions {
    stat?: CSSProperties;
    notation?: CSSProperties;
    label?: CSSProperties;
  }
}

declare module "@mui/material/Button" {
  interface ButtonPropsColorOverrides {
    wood: true;
  }
  interface ButtonPropsSizeOverrides {
    /** The main action of a screen: 56px (60 on touch), full weight. */
    hero: true;
  }
}

declare module "@mui/material/Typography" {
  interface TypographyPropsVariantOverrides {
    stat: true;
    notation: true;
    label: true;
  }
}

const v = (name: string) => `var(--${name})`;
const c = (role: string) => `var(--color-${role})`;
const rem = (key: keyof typeof typeScale) => `${typeScale[key]}rem`;

const palette = (t: ColorTokens, mode: "dark" | "light") => {
  const h = (value: string) => oklchToHex(value);
  return {
    mode,
    background: { default: h(t.paper), paper: h(t.surface) },
    text: { primary: h(t.ink), secondary: h(t.ink2), disabled: h(t.muted) },
    // MUI's "primary" is the chess green: the one filled action and the selection.
    primary: {
      main: h(t.accent),
      light: h(t.accentSoft),
      dark: h(t.accent),
      contrastText: h(t.accentInk),
    },
    // Older feature code paints panels with "secondary.main"; keep it a surface.
    secondary: {
      main: h(t.paper2),
      light: h(t.paper3),
      dark: h(t.paper2),
      contrastText: h(t.ink),
    },
    info: { main: h(t.accent), contrastText: h(t.accentInk) },
    success: { main: h(t.success), contrastText: h(t.paper) },
    warning: { main: h(t.warning), contrastText: h(t.paper) },
    error: { main: h(t.error), contrastText: h(t.paper) },
    divider: h(t.rule),
    action: {
      active: h(t.ink2),
      hover: h(t.paper2),
      selected: h(t.paper3),
      disabled: h(t.muted),
      disabledBackground: h(t.paper3),
      focus: h(t.paper3),
    },
  };
};

const focusRing: CSSObject = {
  outline: `2px solid ${c("focus")}`,
  outlineOffset: 2,
};

const transition = (props: string) =>
  props
    .split(",")
    .map((p) => `${p.trim()} ${v("dur-micro")} ${v("ease-out")}`)
    .join(", ");

type HeadStyle = {
  fontFamily: string;
  fontSize: string;
  fontWeight: number;
  lineHeight: number;
  letterSpacing: string;
  color: string;
};

const head = (size: keyof typeof typeScale, line: number): HeadStyle => ({
  fontFamily: size === "md" || size === "sm" ? fonts.body : fonts.display,
  fontSize: rem(size),
  fontWeight: size === "md" || size === "sm" ? 600 : 400,
  lineHeight: line,
  letterSpacing:
    size === "2xl" || size === "3xl"
      ? v("tracking-display")
      : v("tracking-head"),
  color: c("ink"),
});

/** Hover on the green fill: the accent a step toward the ink, from tokens only. */
const accentHover = `color-mix(in oklch, ${c("accent")} 86%, ${c("ink")})`;

/** Coarse pointers (phones, tablets) get the taller control heights. */
const TOUCH = "@media (pointer: coarse)";

/** A solid lower edge of `px` in the colour role `role`, plus optional rings. */
const edge = (role: string, px: string, ...rings: string[]) =>
  [...rings, `0 ${px} 0 0 ${c(role)}`].join(", ");

/** Pressed: the face drops by --edge-press and the edge shrinks by as much. */
const pressed = (role: string, rings: string[] = []): CSSObject => ({
  transform: "translateY(var(--edge-press))",
  boxShadow: edge(
    role,
    "calc(var(--edge-button) - var(--edge-press))",
    ...rings
  ),
});

const disabled: CSSObject = {
  opacity: 0.55,
  cursor: "not-allowed",
  pointerEvents: "auto",
};

export const createAppTheme = (): Theme =>
  createTheme({
    cssVariables: {
      colorSchemeSelector: "data-theme",
      cssVarPrefix: "mui",
    },
    defaultColorScheme: "light",
    colorSchemes: {
      light: { palette: palette(lightColors, "light") },
      dark: { palette: palette(darkColors, "dark") },
    },
    shape: { borderRadius: radius.control },
    typography: {
      fontFamily: fonts.body,
      htmlFontSize: 16,
      fontSize: 16,
      fontWeightLight: 400,
      fontWeightRegular: 400,
      fontWeightMedium: 600,
      fontWeightBold: 700,
      h1: head("2xl", 1.08),
      h2: head("xl", 1.15),
      h3: head("lg", 1.2),
      h4: head("md", 1.3),
      h5: head("md", 1.3),
      h6: head("sm", 1.35),
      subtitle1: { fontSize: rem("md"), fontWeight: 600, lineHeight: 1.4 },
      subtitle2: { fontSize: rem("sm"), fontWeight: 600, lineHeight: 1.4 },
      body1: { fontSize: rem("md"), lineHeight: 1.6 },
      body2: { fontSize: rem("sm"), lineHeight: 1.55 },
      caption: { fontSize: rem("xs"), lineHeight: 1.4 },
      button: {
        fontSize: rem("md"),
        fontWeight: 600,
        textTransform: "none",
        letterSpacing: 0,
        lineHeight: 1,
      },
      // No tracked capitals anywhere: the overline is a plain small label.
      overline: {
        fontSize: rem("xs"),
        fontWeight: 400,
        letterSpacing: 0,
        lineHeight: 1.4,
        textTransform: "none",
      },
      stat: {
        ...head("2xl", 1),
        fontVariantNumeric: "tabular-nums lining-nums",
      },
      notation: {
        fontFamily: fonts.outlier,
        fontSize: rem("sm"),
        fontWeight: 400,
        fontVariantNumeric: "tabular-nums",
      },
      label: { fontSize: rem("sm"), fontWeight: 400, color: c("muted") },
    },
    transitions: {
      easing: {
        easeInOut: motion.easings.inOut,
        easeOut: motion.easings.out,
        easeIn: motion.easings.in,
        sharp: motion.easings.out,
      },
      duration: {
        shortest: motion.durations.micro,
        shorter: motion.durations.micro,
        short: motion.durations.short,
        standard: motion.durations.short,
        complex: motion.durations.long,
        enteringScreen: motion.durations.short,
        leavingScreen: motion.durations.micro,
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: c("paper"),
            color: c("ink-2"),
            fontFamily: fonts.body,
            fontSize: rem("md"),
            lineHeight: 1.55,
          },
        },
      },
      MuiTypography: {
        defaultProps: {
          variantMapping: { stat: "div", notation: "span", label: "span" },
        },
      },
      MuiButtonBase: {
        defaultProps: { disableRipple: true, disableTouchRipple: true },
        styleOverrides: {
          root: { "&.Mui-focusVisible": focusRing },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true, disableRipple: true },
        styleOverrides: {
          root: {
            position: "relative",
            height: 44,
            padding: "0 20px",
            borderRadius: radius.button,
            border: "1px solid transparent",
            fontSize: rem("sm"),
            fontWeight: 600,
            whiteSpace: "nowrap",
            // Colour changes are instant state; only the press moves, by transform.
            transition: transition("transform"),
            [TOUCH]: { height: 48 },
            "&:active": { transform: "translateY(1px)" },
            "&.Mui-disabled": disabled,
            // 44px hit target without changing the look.
            "&::before": {
              content: '""',
              position: "absolute",
              inset: "-4px 0",
            },
            "@media (prefers-reduced-motion: reduce)": {
              transition: "none",
            },
          },
          sizeSmall: {
            height: 36,
            padding: "0 14px",
            fontSize: rem("sm"),
            borderRadius: radius.control,
            [TOUCH]: { height: 44 },
          },
          sizeLarge: {
            height: 52,
            padding: "0 24px",
            fontSize: rem("md"),
            [TOUCH]: { height: 54 },
          },
          startIcon: { marginRight: 8, marginLeft: -2 },
          endIcon: { marginLeft: 8, marginRight: -2 },
        },
        variants: [
          {
            props: { size: "hero" },
            style: {
              height: 56,
              padding: "0 28px",
              fontSize: rem("md"),
              borderRadius: radius.button,
              [TOUCH]: { height: 60 },
            },
          },
          {
            // Primary: the solid green.
            props: { variant: "contained" },
            style: {
              backgroundColor: c("accent"),
              borderColor: c("accent"),
              color: c("accent-ink"),
              boxShadow: edge("accent-edge", "var(--edge-button)"),
              marginBottom: "var(--edge-button)",
              "@media (hover: hover)": {
                "&:hover": {
                  backgroundColor: accentHover,
                  borderColor: accentHover,
                  boxShadow: edge("accent-edge", "var(--edge-button)"),
                },
              },
              "&:active": pressed("accent-edge"),
              "&.Mui-disabled": {
                opacity: 1,
                backgroundColor: c("paper-3"),
                borderColor: c("paper-3"),
                color: c("muted"),
                boxShadow: "none",
                transform: "none",
              },
            },
          },
          {
            // On a photograph: boxwood, like the pieces.
            props: { variant: "contained", color: "wood" },
            style: {
              backgroundColor: c("wood"),
              borderColor: c("wood"),
              color: c("wood-ink"),
              "@media (hover: hover)": {
                "&:hover": {
                  backgroundColor: `color-mix(in oklch, ${c("wood")} 86%, ${c("ink")})`,
                  borderColor: "transparent",
                },
              },
            },
          },
          {
            // Secondary: an ink outline on the page.
            props: { variant: "outlined" },
            style: {
              backgroundColor: "transparent",
              borderColor: `color-mix(in oklch, ${c("ink")} 45%, transparent)`,
              color: c("ink"),
              boxShadow: edge("edge", "var(--edge-button)"),
              marginBottom: "var(--edge-button)",
              "@media (hover: hover)": {
                "&:hover": {
                  backgroundColor: c("paper-2"),
                  borderColor: c("ink"),
                },
              },
              "&:active": {
                ...pressed("edge"),
                backgroundColor: c("paper-2"),
              },
              "&.Mui-disabled": {
                opacity: 1,
                backgroundColor: c("paper-2"),
                borderColor: c("rule-2"),
                color: c("muted"),
                boxShadow: "none",
                transform: "none",
              },
            },
          },
          {
            props: { variant: "outlined", color: "error" },
            style: {
              color: c("error"),
              "@media (hover: hover)": {
                "&:hover": { backgroundColor: c("error-soft") },
              },
            },
          },
          {
            props: { variant: "contained", color: "error" },
            style: {
              backgroundColor: c("error"),
              borderColor: c("error"),
              color: c("on-solid"),
              boxShadow: edge("error-edge", "var(--edge-button)"),
              "@media (hover: hover)": {
                "&:hover": {
                  backgroundColor: `color-mix(in oklch, ${c("error")} 88%, ${c("ink")})`,
                  borderColor: c("error"),
                  boxShadow: edge("error-edge", "var(--edge-button)"),
                },
              },
              "&:active": pressed("error-edge"),
            },
          },
          {
            props: { variant: "text" },
            style: {
              color: c("ink"),
              padding: "0 12px",
              "@media (hover: hover)": {
                "&:hover": { backgroundColor: c("paper-2") },
              },
              "&:active": { backgroundColor: c("paper-3") },
            },
          },
          {
            props: { variant: "text", color: "error" },
            style: { color: c("error") },
          },
        ],
      },
      MuiIconButton: {
        defaultProps: { disableRipple: true },
        styleOverrides: {
          root: {
            borderRadius: radius.control,
            color: c("ink-2"),
            transition: transition("background-color, color"),
            "@media (hover: hover)": {
              "&:hover": { backgroundColor: c("paper-2"), color: c("ink") },
            },
            "&:active": { backgroundColor: c("paper-3") },
            "&.Mui-disabled": { ...disabled, color: c("muted") },
          },
        },
      },
      MuiToggleButtonGroup: {
        styleOverrides: {
          // A recessed well; the chosen segment is the plain page inside it.
          root: {
            backgroundColor: c("inset"),
            borderRadius: radius.control,
            padding: 3,
            gap: 3,
          },
          grouped: {
            border: 0,
            borderRadius: `${radius.control - 2}px !important`,
          },
        },
      },
      MuiToggleButton: {
        defaultProps: { disableRipple: true },
        styleOverrides: {
          root: {
            height: 36,
            [TOUCH]: { height: 40 },
            padding: "0 14px",
            textTransform: "none",
            border: 0,
            color: c("muted"),
            fontWeight: 600,
            fontSize: rem("sm"),
            "@media (hover: hover)": {
              "&:hover": { backgroundColor: c("paper-3"), color: c("ink") },
            },
            "&.Mui-selected": {
              backgroundColor: c("surface"),
              color: c("ink"),
              fontWeight: 700,
              boxShadow: `0 0 0 1px ${c("rule")}`,
              "@media (hover: hover)": {
                "&:hover": { backgroundColor: c("surface") },
              },
            },
            "&.Mui-disabled": { ...disabled, border: 0 },
          },
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            backgroundImage: "none",
            backgroundColor: c("surface"),
            color: c("ink-2"),
          },
          outlined: { borderColor: c("rule") },
        },
      },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          // A card is a raised surface on its solid lower edge.
          root: {
            backgroundColor: c("surface"),
            border: "none",
            borderRadius: radius.card,
            boxShadow: v("elev-raised"),
            marginBottom: "var(--edge-card)",
          },
        },
      },
      MuiCardHeader: {
        styleOverrides: {
          root: { padding: "16px 20px 0" },
          title: head("lg", 1.2),
          subheader: { fontSize: rem("sm"), color: c("muted") },
        },
      },
      MuiCardContent: {
        styleOverrides: {
          root: {
            padding: "12px 20px 16px",
            "&:last-child": { paddingBottom: 16 },
          },
        },
      },
      MuiDivider: {
        styleOverrides: { root: { borderColor: c("rule") } },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            height: 24,
            borderRadius: radius.pill,
            fontSize: rem("xs"),
            fontWeight: 600,
            color: c("ink-2"),
            backgroundColor: c("paper-3"),
          },
          label: { paddingLeft: 10, paddingRight: 10 },
          outlined: {
            backgroundColor: "transparent",
            borderColor: c("rule"),
            color: c("muted"),
          },
          filled: { backgroundColor: c("paper-3") },
          icon: {
            color: "inherit",
            marginLeft: 8,
            marginRight: -4,
            fontSize: 13,
          },
          deleteIcon: {
            color: c("muted"),
            fontSize: 16,
            "@media (hover: hover)": { "&:hover": { color: c("ink") } },
          },
          clickable: {
            "@media (hover: hover)": {
              "&:hover": { backgroundColor: c("rule") },
            },
          },
        },
      },
      MuiTabs: {
        styleOverrides: {
          root: {
            minHeight: 40,
            "@media (pointer: coarse), (max-width: 959.95px)": {
              minHeight: 44,
            },
          },
          indicator: {
            height: 2,
            borderRadius: 0,
            backgroundColor: c("accent"),
          },
        },
      },
      MuiTab: {
        defaultProps: { disableRipple: true },
        styleOverrides: {
          root: {
            minHeight: 44,
            "@media (pointer: coarse), (max-width: 959.95px)": {
              minHeight: 48,
            },
            minWidth: 0,
            padding: "8px 2px",
            marginRight: 20,
            fontSize: rem("sm"),
            fontWeight: 600,
            textTransform: "none",
            color: c("muted"),
            transition: transition("color"),
            "@media (hover: hover)": { "&:hover": { color: c("ink") } },
            "&.Mui-selected": { color: c("ink"), fontWeight: 700 },
            "&.Mui-focusVisible": { ...focusRing, outlineOffset: -2 },
            "&.Mui-disabled": disabled,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            animation: `oc-rise-in ${v("dur-long")} ${v("ease-glide")} backwards`,
            backgroundColor: c("surface"),
            border: "none",
            borderRadius: radius.panel,
            boxShadow: v("elev-overlay"),
            backgroundImage: "none",
          },
        },
      },
      MuiDialogTitle: {
        styleOverrides: {
          root: { ...head("lg", 1.25), padding: "20px 24px 8px" },
        },
      },
      MuiDialogContent: {
        styleOverrides: {
          root: { padding: "8px 24px 16px", color: c("ink-2") },
        },
      },
      MuiDialogActions: {
        styleOverrides: {
          root: {
            padding: "12px 24px 20px",
            gap: 8,
            "& > :not(style) ~ :not(style)": { marginLeft: 0 },
          },
        },
      },
      MuiBackdrop: {
        styleOverrides: {
          root: {
            backgroundColor: c("scrim"),
            "&.MuiBackdrop-invisible": { backgroundColor: "transparent" },
          },
        },
      },
      MuiTooltip: {
        // Hover waits; keyboard focus shows at once.
        // Touch: a tap fires the emulated hover and the tooltip never gets
        // its "leave", so it stuck over the page. Touch screens rely on the
        // visible labels and accessible names instead; no long-press tip.
        defaultProps: {
          arrow: false,
          enterDelay: 800,
          enterNextDelay: 400,
          disableTouchListener: true,
        },
        styleOverrides: {
          popper: {
            "@media (hover: none)": { display: "none" },
          },
          tooltip: {
            backgroundColor: c("ink"),
            color: c("paper"),
            fontSize: rem("xs"),
            fontWeight: 600,
            borderRadius: radius.sm,
            padding: "5px 8px",
          },
        },
      },
      MuiPopover: {
        styleOverrides: {
          paper: {
            backgroundColor: c("surface"),
            border: "none",
            boxShadow: v("elev-overlay"),
            borderRadius: radius.card,
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            backgroundColor: c("surface"),
            border: "none",
            boxShadow: v("elev-overlay"),
            borderRadius: radius.card,
          },
          list: { padding: 4 },
        },
      },
      MuiMenuItem: {
        styleOverrides: {
          root: {
            fontSize: rem("sm"),
            borderRadius: radius.sm + 2,
            minHeight: 40,
            [TOUCH]: { minHeight: 48 },
            color: c("ink-2"),
            "@media (hover: hover)": {
              "&:hover": { backgroundColor: c("paper-2") },
            },
            "&.Mui-selected": {
              backgroundColor: c("accent-soft"),
              color: c("accent-soft-ink"),
              "@media (hover: hover)": {
                "&:hover": { backgroundColor: c("accent-soft") },
              },
            },
            "&.Mui-focusVisible": {
              backgroundColor: c("paper-2"),
              outline: `2px solid ${c("focus")}`,
              outlineOffset: -2,
            },
            "&.Mui-disabled": disabled,
          },
        },
      },
      MuiTextField: {
        defaultProps: { slotProps: { inputLabel: { shrink: true } } },
      },
      MuiInputLabel: {
        defaultProps: { shrink: true },
        styleOverrides: {
          // A visible label above every field, never floating inside it.
          root: {
            position: "relative",
            transform: "none",
            marginBottom: 6,
            fontSize: rem("sm"),
            fontWeight: 600,
            lineHeight: 1.4,
            maxWidth: "100%",
            color: c("ink"),
            "&.Mui-focused": { color: c("ink") },
            "&.Mui-error": { color: c("error") },
            "&.Mui-disabled": { color: c("ink"), opacity: 0.55 },
            "&.MuiInputLabel-shrink": { transform: "none" },
          },
          formControl: { position: "relative", transform: "none" },
          asterisk: { color: c("muted") },
        },
      },
      MuiFormHelperText: {
        styleOverrides: {
          root: {
            minHeight: "1lh",
            marginLeft: 0,
            fontSize: rem("sm"),
            color: c("muted"),
            "&.Mui-error": { color: c("error") },
          },
        },
      },
      MuiOutlinedInput: {
        defaultProps: { notched: false },
        styleOverrides: {
          // The edge lives on the root (constant 1px, --color-muted); state moves
          // to the border colour and the outline, never the border width.
          root: {
            borderRadius: radius.control,
            backgroundColor: c("surface"),
            color: c("ink"),
            border: `1px solid ${c("muted")}`,
            outline: "2px solid transparent",
            outlineOffset: 1,
            transition: transition("background-color, border-color"),
            "@media (hover: hover)": {
              "&:hover": { backgroundColor: c("paper-2") },
            },
            "&.Mui-focused": {
              borderColor: c("ink-2"),
              outlineColor: c("focus"),
            },
            "&.Mui-error": { borderColor: c("error") },
            "&.Mui-disabled": {
              opacity: 0.55,
              cursor: "not-allowed",
              backgroundColor: c("paper-2"),
            },
          },
          // Labels sit above the field and the root draws the edge: no fieldset.
          notchedOutline: { display: "none" },
          input: {
            height: 42,
            [TOUCH]: { height: 46 },
            boxSizing: "border-box",
            padding: "0 12px",
            fontSize: rem("md"),
            "&::placeholder": { color: c("muted"), opacity: 1 },
            "&.Mui-disabled": { cursor: "not-allowed" },
          },
          inputSizeSmall: { height: 36, padding: "0 12px" },
          multiline: { padding: "8px 12px" },
          inputMultiline: { height: "auto" },
        },
      },
      MuiSelect: {
        styleOverrides: {
          select: {
            display: "flex",
            alignItems: "center",
            height: 42,
            minHeight: 42,
            boxSizing: "border-box",
            paddingTop: 0,
            paddingBottom: 0,
          },
          icon: { color: c("muted") },
        },
      },
      MuiSwitch: {
        defaultProps: { disableRipple: true },
        styleOverrides: {
          root: { width: 44, height: 28, padding: 4 },
          switchBase: {
            padding: 7,
            color: c("paper"),
            "&.Mui-checked": {
              transform: "translateX(16px)",
              color: c("paper"),
              "& + .MuiSwitch-track": {
                backgroundColor: c("accent"),
                opacity: 1,
              },
              "& .MuiSwitch-thumb": { backgroundColor: c("accent-ink") },
            },
            "&.Mui-focusVisible .MuiSwitch-thumb": {
              outline: `2px solid ${c("focus")}`,
              outlineOffset: 3,
            },
            "&.Mui-disabled + .MuiSwitch-track": { opacity: 0.55 },
          },
          thumb: { width: 14, height: 14, boxShadow: "none" },
          track: {
            borderRadius: radius.pill,
            backgroundColor: c("muted"),
            opacity: 1,
          },
        },
      },
      MuiSlider: {
        styleOverrides: {
          root: { color: c("accent"), height: 4 },
          rail: { backgroundColor: c("rule"), opacity: 1 },
          track: { border: "none" },
          thumb: {
            width: 16,
            height: 16,
            backgroundColor: c("accent"),
            boxShadow: "none",
            "&::before": { boxShadow: "none" },
            "&::after": { width: 44, height: 44 },
            "@media (hover: hover)": {
              "&:hover": { boxShadow: `0 0 0 4px ${c("paper-3")}` },
            },
            "&.Mui-active": {
              boxShadow: `0 0 0 4px ${c("paper-3")}`,
            },
            "&.Mui-focusVisible": {
              boxShadow: "none",
              outline: `2px solid ${c("focus")}`,
              outlineOffset: 3,
            },
          },
          mark: { backgroundColor: c("muted"), width: 2, height: 2 },
          markLabel: { fontSize: rem("xs"), color: c("muted") },
          valueLabel: {
            backgroundColor: c("ink"),
            color: c("paper"),
            fontSize: rem("xs"),
            borderRadius: radius.sm,
          },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: {
            height: 8,
            borderRadius: 4,
            backgroundColor: c("inset"),
          },
          bar: { borderRadius: 4, backgroundColor: c("accent") },
        },
      },
      MuiCircularProgress: {
        defaultProps: { thickness: 3 },
        styleOverrides: { root: { color: c("accent") } },
      },
      MuiLink: {
        defaultProps: { underline: "always" },
        styleOverrides: {
          root: {
            color: c("ink"),
            fontWeight: 600,
            textDecorationColor: c("rule"),
            textUnderlineOffset: "0.18em",
            transition: transition("text-decoration-color"),
            "@media (hover: hover)": {
              "&:hover": { textDecorationColor: c("accent") },
            },
            "&:focus-visible": { ...focusRing, borderRadius: 2 },
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: c("surface"),
            borderColor: c("rule"),
            backgroundImage: "none",
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: radius.card,
            border: "none",
            backgroundColor: c("surface"),
            boxShadow: v("elev-raised"),
            color: c("ink-2"),
            fontSize: rem("sm"),
          },
          icon: { color: `${c("ink-2")} !important` },
        },
      },
      MuiSnackbarContent: {
        styleOverrides: {
          root: {
            backgroundColor: c("ink"),
            color: c("paper"),
            borderRadius: radius.control,
            fontSize: rem("sm"),
            boxShadow: v("shadow-card"),
          },
        },
      },
      MuiFormControlLabel: {
        styleOverrides: { label: { fontSize: rem("sm") } },
      },
      MuiRadio: {
        defaultProps: { disableRipple: true },
        styleOverrides: {
          root: {
            color: c("muted"),
            "&.Mui-checked": { color: c("accent") },
            "&.Mui-focusVisible": { ...focusRing, outlineOffset: -4 },
          },
        },
      },
      MuiCheckbox: {
        defaultProps: { disableRipple: true },
        styleOverrides: {
          root: {
            color: c("muted"),
            "&.Mui-checked": { color: c("accent") },
            "&.Mui-focusVisible": { ...focusRing, outlineOffset: -4 },
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: radius.control,
            "@media (hover: hover)": {
              "&:hover": { backgroundColor: c("paper-2") },
            },
            "&.Mui-selected": {
              backgroundColor: c("accent-soft"),
              color: c("accent-soft-ink"),
              "@media (hover: hover)": {
                "&:hover": { backgroundColor: c("accent-soft") },
              },
            },
          },
        },
      },
      // Airy rows: comfortable height, a faint separator, no rule under the head.
      MuiTableRow: {
        styleOverrides: {
          root: {
            transition: transition("background-color"),
            "@media (hover: hover)": {
              "&.MuiTableRow-hover:hover": { backgroundColor: c("paper-2") },
            },
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderBottom: `1px solid ${c("rule")}`,
            fontSize: rem("sm"),
            color: c("ink-2"),
            padding: "18px 12px",
          },
          head: {
            fontSize: rem("xs"),
            fontWeight: 500,
            color: c("muted"),
            whiteSpace: "nowrap",
            borderBottom: "none",
            paddingTop: 6,
            paddingBottom: 6,
          },
        },
      },
    },
  });

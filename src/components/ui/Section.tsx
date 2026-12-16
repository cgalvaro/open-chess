import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { ComponentPropsWithoutRef, ReactNode } from "react";
import { CardTitle } from "./Typography";

/*
 * A region of a screen: a plain heading row, then the content. Regions are
 * parted by whitespace (--region-gap between them), never by a rule.
 * tone="sunken" and tone="accent" render the region as a card (a raised
 * surface, or the green card) for content of another kind. No card inside a
 * card: a sunken Section inside a Card or Panel stays plain.
 */
const Root = styled("section", {
  shouldForwardProp: (p) => p !== "tone",
})<{ tone: "default" | "sunken" | "accent" }>(({ tone }) => ({
  position: "relative",
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  ...(tone !== "default" && {
    background:
      tone === "accent" ? "var(--color-accent-soft)" : "var(--color-surface)",
    boxShadow:
      tone === "accent"
        ? "0 var(--edge-card) 0 0 var(--color-accent-soft-edge)"
        : "var(--elev-raised)",
    marginBottom: "var(--edge-card)",
    borderRadius: "var(--radius-card)",
    padding: "var(--card-pad)",
    "@media (max-width: 599px)": { padding: "var(--card-pad-phone)" },
    "[data-panel] &, [data-card] &, & &": {
      background: "transparent",
      boxShadow: "none",
      marginBottom: 0,
      padding: 0,
      borderRadius: 0,
    },
  }),
}));

const Header = styled("div")({
  display: "flex",
  alignItems: "baseline",
  justifyContent: "space-between",
  flexWrap: "wrap",
  columnGap: "var(--space-md)",
  rowGap: "var(--space-xs)",
  marginBottom: "var(--space-md)",
});

const TitleWrap = styled("div")({
  display: "flex",
  alignItems: "baseline",
  gap: "var(--space-sm)",
  minWidth: 0,
  flexShrink: 0,
  maxWidth: "100%",
  "& .sub": {
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
});

// The note sits right of the title when both fit; otherwise it wraps onto
// its own line under the title (phones) instead of squeezing the title.
const Note = styled("div")({
  fontSize: "var(--text-sm)",
  color: "var(--color-muted)",
  textAlign: "right",
  minWidth: 0,
  flex: "0 1 auto",
  "@media (max-width: 599px)": { flexBasis: "100%", textAlign: "left" },
});

const Body = styled("div", {
  shouldForwardProp: (p) => p !== "pad",
})<{ pad: "default" | "tight" | "none" }>(({ pad }) => ({
  flex: 1,
  minHeight: 0,
  display: "flex",
  flexDirection: "column",
  marginTop: pad === "tight" ? "calc(-1 * var(--space-xs))" : 0,
}));

export interface SectionProps
  extends Omit<ComponentPropsWithoutRef<"section">, "title"> {
  /** Region heading. Omit for an untitled region. */
  title?: ReactNode;
  /** A muted phrase right after the title, e.g. the opening name. */
  subtitle?: ReactNode;
  /** Right side of the heading row: a short fact or a TextLink. */
  note?: ReactNode;
  /** Kept for callers: "tight" pulls the content a little closer to the heading. */
  padding?: "default" | "tight" | "none";
  /** default: plain region. sunken: soft panel. accent: soft green panel. */
  tone?: "default" | "sunken" | "accent";
  /** Heading level for the title. Default h2. */
  titleAs?: "h2" | "h3";
}

/** A titled region of a screen: a plain heading row over its content, parted from the next by space. */
export function Section({
  title,
  subtitle,
  note,
  padding = "default",
  tone = "default",
  titleAs = "h2",
  children,
  ...rest
}: SectionProps) {
  const hasHeader = !!(title || note);
  return (
    <Root tone={tone} data-card={tone !== "default" ? "" : undefined} {...rest}>
      {hasHeader && (
        <Header>
          <TitleWrap>
            {title ? <CardTitle as={titleAs}>{title}</CardTitle> : <span />}
            {subtitle && <span className="sub">{subtitle}</span>}
          </TitleWrap>
          {note &&
            (typeof note === "string" ? (
              <Note>{note}</Note>
            ) : (
              <div style={{ flex: "none" }}>{note}</div>
            ))}
        </Header>
      )}
      <Body pad={padding}>{children}</Body>
    </Root>
  );
}

const LinkRoot = styled(NextLink)({
  position: "relative",
  display: "inline-flex",
  alignItems: "center",
  color: "var(--color-accent)",
  fontWeight: 600,
  fontSize: "var(--text-sm)",
  textDecoration: "none",
  borderRadius: 2,
  whiteSpace: "nowrap",
  transition: "color var(--dur-micro) var(--ease-out)",
  "&:hover": {
    textDecoration: "underline",
    textDecorationThickness: 1,
    textUnderlineOffset: "0.2em",
  },
  "&:active": { color: "var(--color-ink)" },
  // 44px hit target without changing the look.
  "&::before": { content: '""', position: "absolute", inset: "-12px -4px" },
});

export interface TextLinkProps {
  href: string | { pathname: string; query?: Record<string, string | number> };
  children: ReactNode;
  className?: string;
  "aria-label"?: string;
}

/** Plain text link in the green at 600, underlined on hover. No arrow. */
export function TextLink({ href, children, ...rest }: TextLinkProps) {
  return (
    <LinkRoot href={href} {...rest}>
      {children}
    </LinkRoot>
  );
}

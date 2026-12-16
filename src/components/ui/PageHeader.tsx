import { styled } from "@mui/material/styles";
import { ReactNode } from "react";

const Root = styled("header", {
  shouldForwardProp: (p) => p !== "divider" && p !== "compact",
})<{ divider: boolean; compact: boolean }>(({ divider, compact }) => ({
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "space-between",
  gap: "var(--space-md) var(--space-lg)",
  flexWrap: "wrap",
  // "divider" is kept for callers; the header is parted by space alone.
  paddingBottom: divider ? "var(--space-2xs)" : 0,
  marginBottom: compact ? "var(--space-md)" : "var(--space-xl)",
}));

const Title = styled("h1", {
  shouldForwardProp: (p) => p !== "compact",
})<{ compact: boolean }>(({ compact }) => ({
  margin: 0,
  fontFamily: "var(--font-display)",
  fontSize: compact ? "var(--text-xl)" : "var(--text-display)",
  lineHeight: 1.15,
  fontWeight: "var(--title-weight)",
  letterSpacing: "var(--tracking-display)",
  color: "var(--color-ink)",
  textWrap: "balance",
}));

const Description = styled("p")({
  margin: "var(--space-xs) 0 0",
  maxWidth: "60ch",
  fontSize: "var(--text-md)",
  lineHeight: 1.5,
  color: "var(--color-muted)",
  textWrap: "pretty",
});

const Actions = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-sm)",
  flexWrap: "wrap",
});

export interface PageHeaderProps {
  /** The page name, a plain noun or a short sentence. */
  title: ReactNode;
  /** One line under the title: a fact or what the page is for. */
  description?: ReactNode;
  /** Right-hand slot for the page's one primary action. */
  actions?: ReactNode;
  /** Kept for callers; adds a little space under the header, never a rule. */
  divider?: boolean;
  /** Smaller title for workspaces. */
  compact?: boolean;
}

/** Page title block: an h1, an optional line under it, and the page action on the right. */
export function PageHeader({
  title,
  description,
  actions,
  divider = false,
  compact = false,
}: PageHeaderProps) {
  return (
    <Root divider={divider} compact={compact}>
      <div style={{ minWidth: 0 }}>
        <Title compact={compact}>{title}</Title>
        {description && <Description>{description}</Description>}
      </div>
      {actions && <Actions>{actions}</Actions>}
    </Root>
  );
}

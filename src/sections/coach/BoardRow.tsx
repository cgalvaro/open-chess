import { styled } from "@mui/material/styles";

/**
 * A row of positions. Side by side where there is room; on a phone they
 * slide under the thumb, with the next one showing at the edge.
 */
export const BoardRow = styled("ul")({
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))",
  gap: "var(--space-xl) var(--space-lg)",
  "@media (max-width: 599px)": {
    gridTemplateColumns: "none",
    gridAutoFlow: "column",
    gridAutoColumns: "78%",
    gap: "var(--space-md)",
    marginInline: "calc(-1 * var(--space-md))",
    paddingInline: "var(--space-md)",
    scrollPaddingInline: "var(--space-md)",
    overflowX: "auto",
    overscrollBehaviorX: "contain",
    scrollSnapType: "x mandatory",
    scrollbarWidth: "none",
    "& > li": { scrollSnapAlign: "start" },
  },
});

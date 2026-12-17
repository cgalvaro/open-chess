import { IconButton, ListItemIcon, Menu, MenuItem } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useState } from "react";
import {
  Card,
  ResultBadge,
  RowList,
  rowHover,
  rowRecipe,
  TIME_CLASS,
  UiIcon,
} from "@/components/ui";
import { ListGame, ORIGIN_LABEL } from "./gameFacts";

export const analysisHref = (id: number) => `/analysis?gameId=${id}`;

const Item = styled("li")({
  position: "relative",
  "& > .row": {
    ...rowRecipe,
    ...rowHover,
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr)",
    gridTemplateAreas: '"badge head" "badge body"',
    alignItems: "center",
    columnGap: "var(--space-sm)",
    minHeight: 76,
    // Room on the right for the 44px actions button.
    paddingRight: 52,
    "& > .badge": { gridArea: "badge", alignSelf: "center" },
    "& > .head": {
      gridArea: "head",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "var(--space-xs)",
      minWidth: 0,
    },
    "& > .body": { gridArea: "body", minWidth: 0 },
    "& .slot": {
      flex: "none",
      width: 88,
      display: "flex",
      justifyContent: "flex-end",
    },
    color: "var(--color-ink-2)",
    textDecoration: "none",
    "&:focus-visible": { outlineOffset: -2 },
    "@media (min-width: 600px)": { columnGap: "var(--space-md)" },
  },
  "& > .more": {
    position: "absolute",
    top: 4,
    right: 2,
    width: 44,
    height: 44,
    color: "var(--color-muted)",
  },
  "& > .go": {
    position: "absolute",
    bottom: 14,
    right: 16,
    color: "var(--color-muted)",
    pointerEvents: "none",
    display: "grid",
  },
});

const Name = styled("span")({
  display: "flex",
  alignItems: "baseline",
  gap: "var(--space-xs)",
  minWidth: 0,
  fontSize: "var(--text-md)",
  fontWeight: 600,
  lineHeight: 1.3,
  color: "var(--color-ink)",
  "& .n": {
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
    overflowWrap: "anywhere",
  },
  "& .r": {
    flex: "none",
    fontSize: "var(--text-sm)",
    fontWeight: 500,
    color: "var(--color-muted)",
    fontVariantNumeric: "tabular-nums",
  },
});

const Meta = styled("span")({
  display: "flex",
  alignItems: "flex-start",
  gap: 6,
  marginTop: 3,
  minWidth: 0,
  fontSize: "var(--text-sm)",
  lineHeight: 1.35,
  color: "var(--color-muted)",
  "& svg": { flex: "none", marginTop: 2 },
  "& .t": { minWidth: 0, overflowWrap: "anywhere" },
});

const Opening = styled("span")({
  marginTop: 2,
  fontSize: "var(--text-sm)",
  lineHeight: 1.35,
  color: "var(--color-ink-2)",
  overflowWrap: "anywhere",
  display: "-webkit-box",
  WebkitLineClamp: 2,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
  "& .eco": {
    fontFamily: "var(--font-mono)",
    fontSize: "var(--text-xs)",
    color: "var(--color-muted)",
    marginRight: 6,
  },
});

const Figure = styled("span")({
  flex: "none",
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-md)",
  fontWeight: "var(--figure-weight)",
  color: "var(--color-ink)",
  fontVariantNumeric: "tabular-nums lining-nums",
  "& svg": { color: "var(--color-muted)" },
});

const Tag = styled("span", {
  shouldForwardProp: (p) => p !== "done",
})<{ done?: boolean }>(({ done }) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  flex: "none",
  height: 36,
  padding: "0 10px",
  borderRadius: "var(--radius-control)",
  fontSize: "var(--text-sm)",
  fontWeight: 700,
  whiteSpace: "nowrap",
  ...(done
    ? {
        background: "var(--color-accent-soft)",
        color: "var(--color-accent-soft-ink)",
      }
    : {
        background: "var(--color-surface)",
        border: "1px solid var(--color-rule)",
        boxShadow: "0 2px 0 0 var(--color-edge)",
        color: "var(--color-ink)",
      }),
}));

/** A game the owner did not play: the score on a quiet square. */
const Raw = styled("span")({
  display: "inline-grid",
  placeItems: "center",
  width: 32,
  height: 32,
  borderRadius: "var(--radius-sm)",
  background: "var(--color-paper-3)",
  fontFamily: "var(--font-mono)",
  fontSize: "var(--text-xs)",
  color: "var(--color-ink-2)",
});

const rawText = (r?: string) =>
  r === "1/2-1/2" ? "½" : r === "1-0" || r === "0-1" ? r : "?";

function Row({
  g,
  onMore,
}: {
  g: ListGame;
  onMore: (anchor: HTMLElement, id: number) => void;
}) {
  const tc = g.tc ? TIME_CLASS[g.tc] : undefined;
  const meta = [tc?.label, ORIGIN_LABEL[g.origin], g.dateLabel]
    .filter(Boolean)
    .join(", ");
  const opening = g.opening;
  return (
    <Item>
      <NextLink className="row" href={analysisHref(g.id)}>
        <span className="badge">
          {g.outcome ? (
            <ResultBadge outcome={g.outcome} size={32} />
          ) : (
            <Raw
              role="img"
              aria-label={g.result ? `Result ${g.result}` : "No result"}
            >
              {rawText(g.result)}
            </Raw>
          )}
        </span>
        <span className="head">
          <Name>
            <span className="n">{g.title}</span>
            {g.rating !== undefined && <span className="r">{g.rating}</span>}
          </Name>
          <span className="slot">
            {g.accuracy !== undefined ? (
              <Figure
                role="group"
                aria-label={`Accuracy ${Math.round(g.accuracy)} percent`}
              >
                <UiIcon name="target" size={14} />
                <span aria-hidden>{Math.round(g.accuracy)} acc.</span>
              </Figure>
            ) : g.reviewed ? (
              <Tag done>Reviewed</Tag>
            ) : (
              <Tag>
                Review
                <span
                  style={{
                    position: "absolute",
                    width: 1,
                    height: 1,
                    overflow: "hidden",
                    clip: "rect(0 0 0 0)",
                  }}
                >
                  {" "}
                  game
                </span>
              </Tag>
            )}
          </span>
        </span>
        <span className="body">
          <Meta>
            <UiIcon name={tc?.icon ?? "calendar"} size={16} />
            <span className="t">{meta}</span>
          </Meta>
          {(opening || g.eco) && (
            <Opening>
              {g.eco && opening && <span className="eco">{g.eco}</span>}
              {opening ?? g.eco}
            </Opening>
          )}
        </span>
      </NextLink>
      <IconButton
        className="more"
        aria-label={`Actions for the game against ${g.title}`}
        aria-haspopup="menu"
        onClick={(e) => onMore(e.currentTarget, g.id)}
      >
        <UiIcon name="more" size={20} />
      </IconButton>
      <span className="go" aria-hidden>
        <UiIcon name="chevronRight" size={18} />
      </span>
    </Item>
  );
}

export interface GameListProps {
  games: ListGame[];
  onCopy: (id: number) => void;
  onDelete: (id: number) => void;
}

/** The saved games as airy rows: the whole row opens the game, the dots open copy and delete. */
export function GameList({ games, onCopy, onDelete }: GameListProps) {
  const [menu, setMenu] = useState<{ el: HTMLElement; id: number }>();
  const close = () => setMenu(undefined);
  return (
    <Card padding="none" style={{ padding: "var(--space-2xs) 0" }}>
      <RowList aria-label="Saved games" bleed={false}>
        {games.map((g) => (
          <Row key={g.id} g={g} onMore={(el, id) => setMenu({ el, id })} />
        ))}
      </RowList>
      <Menu
        open={!!menu}
        anchorEl={menu?.el}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <MenuItem
          sx={{ minHeight: 44 }}
          onClick={() => {
            if (menu) onCopy(menu.id);
            close();
          }}
        >
          <ListItemIcon>
            <UiIcon name="copy" size={18} />
          </ListItemIcon>
          Copy PGN
        </MenuItem>
        <MenuItem
          sx={{ minHeight: 44, color: "var(--color-error)" }}
          onClick={() => {
            if (menu) onDelete(menu.id);
            close();
          }}
        >
          <ListItemIcon sx={{ color: "inherit" }}>
            <UiIcon name="trash" size={18} />
          </ListItemIcon>
          Delete game
        </MenuItem>
      </Menu>
    </Card>
  );
}

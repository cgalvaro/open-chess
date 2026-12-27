import { styled } from "@mui/material/styles";
import { ComponentPropsWithoutRef, ReactNode } from "react";
import { assetPath } from "@/lib/assetPath";

/** The photographs in public/scenes, rendered by scripts/scenes. */
export type SceneName =
  | "start"
  | "opening"
  | "tactic"
  | "endgame"
  | "review"
  | "outpost";

/*
 * The photograph melts into the room it was taken in (--color-room), so it
 * has no frame: the pieces simply stand at the right of the words.
 */
const Root = styled("section", {
  shouldForwardProp: (p) => p !== "size",
})<{ size: "lg" | "md" }>(({ size }) => {
  // From the sidebar to the edge of the window, whatever holds it.
  const bleed = "calc(50% - (100vw - var(--nav-w, 0px)) / 2)";
  return {
    position: "relative",
    isolation: "isolate",
    overflow: "hidden",
    display: "flex",
    alignItems: "flex-end",
    marginInline: bleed,
    paddingInline: `max(var(--space-md), calc(-1 * ${bleed}))`,
    paddingBlock: "var(--space-xl)",
    minHeight: size === "lg" ? "min(66vh, 600px)" : "min(42vh, 380px)",
    background: "var(--color-room)",
    color: "var(--color-ink-2)",
    "main > div > &:first-of-type, main > div > * > &:first-of-type": {
      marginTop: "calc(-1 * var(--space-xl))",
    },
    "& > .words": {
      position: "relative",
      maxWidth: size === "lg" ? "min(34rem, 52%)" : "min(32rem, 54%)",
      minWidth: 0,
    },
    "& h1, & h2": {
      margin: 0,
      fontFamily: "var(--font-display)",
      fontWeight: 400,
      fontSize:
        size === "lg"
          ? "clamp(2.5rem, 1.4rem + 3vw, var(--text-4xl))"
          : "clamp(2.25rem, 1.5rem + 2vw, var(--text-3xl))",
      lineHeight: 1.02,
      letterSpacing: "var(--tracking-display)",
      color: "var(--color-ink)",
      textWrap: "balance",
    },
    "@media (max-width: 799px)": {
      display: "block",
      minHeight: 0,
      paddingTop: "min(56vw, 300px)",
      paddingBottom: "var(--space-lg)",
      "main > div > &:first-of-type, main > div > * > &:first-of-type": {
        marginTop: "calc(-1 * var(--space-lg))",
      },
      "& > .words": { maxWidth: "none" },
    },
  };
});

/**
 * Where each photograph sits: how far it moves to the right of its box, and
 * the point of the box where it is fully clear. The words always stand on the
 * plain dark of the room, never on a piece.
 */
const FRAMING: Record<SceneName, { shift: number; clear: number }> = {
  start: { shift: 4, clear: 52 },
  opening: { shift: 22, clear: 70 },
  tactic: { shift: 6, clear: 54 },
  endgame: { shift: 6, clear: 54 },
  review: { shift: 6, clear: 54 },
  outpost: { shift: 0, clear: 66 },
};

const Picture = styled("div", {
  shouldForwardProp: (p) => p !== "name",
})<{ name: SceneName }>(({ name }) => {
  const { shift, clear } = FRAMING[name];
  return {
    position: "absolute",
    zIndex: -1,
    inset: "0 0 0 auto",
    width: "min(100%, 1180px)",
    overflow: "hidden",
    maskImage: `linear-gradient(to right, transparent ${clear - 34}%, black ${clear}%)`,
    "& img": {
      display: "block",
      width: "100%",
      height: "100%",
      objectFit: "cover",
      objectPosition: "72% 62%",
      translate: `${shift}% 0`,
    },
    "@media (max-width: 1199px)": {
      maskImage: `linear-gradient(to right, transparent ${clear - 18}%, black ${clear + 22}%)`,
    },
    "@media (max-width: 799px)": {
      inset: "0 0 auto 0",
      height: "min(74vw, 400px)",
      width: "100%",
      maskImage: "linear-gradient(to top, transparent, black 42%)",
      "& img": { objectPosition: "78% 60%", translate: "none" },
    },
  };
});

export interface SceneProps
  extends Omit<ComponentPropsWithoutRef<"section">, "title"> {
  name: SceneName;
  /** lg opens Home; md opens a section page. */
  size?: "lg" | "md";
  children: ReactNode;
}

/** A photograph of real pieces with the words that go with it, edge to edge. */
export function Scene({ name, size = "md", children, ...rest }: SceneProps) {
  return (
    <Root size={size} data-theme="dark" data-scene="" {...rest}>
      <Picture name={name} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- static export, a local WebP */}
        <img
          key={name}
          className="oc-scene"
          src={assetPath(`/scenes/${name}.webp`)}
          alt=""
          width={1600}
          height={900}
          fetchPriority="high"
          draggable={false}
        />
      </Picture>
      <div className="words">{children}</div>
    </Root>
  );
}

/** One plain line above the title: the day, the course, the opponent's rating. */
export const SceneContext = styled("p")({
  margin: "0 0 var(--space-sm)",
  fontSize: "var(--text-md)",
  lineHeight: 1.4,
  color: "var(--color-wood)",
  fontVariantNumeric: "tabular-nums",
});

export const SceneText = styled("p")({
  margin: "var(--space-md) 0 0",
  maxWidth: "46ch",
  fontSize: "var(--text-md)",
  lineHeight: 1.55,
  color: "var(--color-ink-2)",
  textWrap: "pretty",
});

/** Small facts in words, side by side. */
export const SceneFacts = styled("div")({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "var(--space-xs) var(--space-lg)",
  marginTop: "var(--space-md)",
  fontSize: "var(--text-sm)",
  color: "var(--color-ink-2)",
  "& > span": { display: "inline-flex", alignItems: "center", gap: 8 },
});

/** The one action, and at most a quiet second one. */
export const SceneActions = styled("div")({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "var(--space-md) var(--space-lg)",
  marginTop: "var(--space-lg)",
  "@media (hover: none)": { "& .hint": { display: "none" } },
  "@media (max-width: 599px)": { "& > .MuiButton-root": { flex: "1 1 100%" } },
});

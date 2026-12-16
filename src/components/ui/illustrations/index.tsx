import { ComponentType } from "react";
import {
  AllDoneScene,
  EmptyGamesScene,
  ExplorerScene,
  GamesScene,
  LearnScene,
  OfflineScene,
  PlayScene,
  PuzzlesScene,
  ReviewScene,
} from "./scenes";

/*
 * Spot illustrations: small flat chess scenes drawn inline from the
 * illustration tokens, so they follow light and dark and need no network.
 * Decorative by default (aria-hidden); pass `title` when the picture carries
 * meaning of its own. See "Illustration" in design.md.
 */

const SCENES = {
  puzzles: PuzzlesScene,
  play: PlayScene,
  learn: LearnScene,
  review: ReviewScene,
  games: GamesScene,
  explorer: ExplorerScene,
  emptyGames: EmptyGamesScene,
  offline: OfflineScene,
  allDone: AllDoneScene,
} satisfies Record<string, ComponentType>;

export type IllustrationName = keyof typeof SCENES;

export const ILLUSTRATION_NAMES = Object.keys(SCENES) as IllustrationName[];

export interface IllustrationProps {
  name: IllustrationName;
  /** Rendered size in px, 64 to 160. Default 120. */
  size?: number;
  /** Accessible name. Without it the picture is decorative. */
  title?: string;
  className?: string;
}

export function Illustration({
  name,
  size = 120,
  title,
  className,
}: IllustrationProps) {
  const Scene = SCENES[name];
  return (
    <svg
      viewBox="0 0 160 160"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      style={{ flex: "none", display: "block", overflow: "visible" }}
    >
      {title && <title>{title}</title>}
      <Scene />
    </svg>
  );
}

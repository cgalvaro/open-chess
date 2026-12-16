import { useQuery } from "@tanstack/react-query";
import type { Chess } from "chess.js";
import { useAtomValue, type PrimitiveAtom } from "jotai";
import {
  fetchChessComAvatarsAtom,
  getChessComUserAvatar,
} from "@/lib/chesscom";
import type { Player } from "@/types/game";
import { useGameDatabase } from "./useGameDatabase";

type Color = "white" | "black";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const useAvatar = (name: string, wanted: boolean) =>
  useQuery({
    queryKey: ["CCAvatar", name],
    queryFn: () => getChessComUserAvatar(name),
    enabled: wanted,
    staleTime: HOUR,
    gcTime: DAY,
  }).data;

/** Names, ratings and (opt-in) avatars of the two players of the loaded game. */
export const usePlayersData = (
  gameAtom: PrimitiveAtom<Chess>
): { white: Player; black: Player } => {
  const game = useAtomValue(gameAtom);
  const avatarsOn = useAtomValue(fetchChessComAvatarsAtom);
  const { gameFromUrl } = useGameDatabase();

  const headers = game.getHeaders();
  const siteText = gameFromUrl?.site || headers.Site || "unknown";
  const onChessCom = siteText.toLowerCase().includes("chess.com");

  const read = (color: Color) => {
    const fallback = color === "white" ? "White" : "Black";
    const saved = gameFromUrl?.[color];
    const header = headers[fallback];
    const eloHeader = headers[`${fallback}Elo`];

    let name = fallback;
    if (saved?.name && saved.name.trim() !== "?") name = saved.name;
    else if (header && header !== "?") name = header;

    const parsed = eloHeader === undefined ? NaN : parseInt(eloHeader, 10);
    const rating = saved?.rating || (parsed ? parsed : undefined) || undefined;

    const wanted = avatarsOn && onChessCom && name !== "" && name !== fallback;
    return { name, rating, wanted };
  };

  const white = read("white");
  const black = read("black");
  const whiteAvatar = useAvatar(white.name, white.wanted);
  const blackAvatar = useAvatar(black.name, black.wanted);

  return {
    white: {
      name: white.name,
      rating: white.rating,
      avatarUrl: whiteAvatar ?? undefined,
    },
    black: {
      name: black.name,
      rating: black.rating,
      avatarUrl: blackAvatar ?? undefined,
    },
  };
};

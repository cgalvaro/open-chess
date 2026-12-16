import { listGames } from "@/lib/storage/games";
import {
  buildUserExplorer,
  type UserExplorer,
  type UserExplorerOptions,
} from "./userGames";

/**
 * Builds the user explorer from every game in the games store. Call it again
 * after games change (subscribeGames from the storage layer tells when).
 */
export const loadUserExplorer = async (
  options: UserExplorerOptions = {}
): Promise<UserExplorer> => buildUserExplorer(await listGames(), options);

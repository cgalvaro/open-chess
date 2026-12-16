// Every course source, in catalogue order. Add new courses here.
import type { CourseSource } from "../../../src/lib/lessons/build";
import { openingPrinciples } from "./opening-principles";
import { italianGame } from "./italian-game";
import { ruyLopez } from "./ruy-lopez";
import { queensGambit } from "./queens-gambit";
import { londonSystem } from "./london-system";
import { scotchGame } from "./scotch-game";
import { blackE5 } from "./black-e5";
import { sicilianDefence } from "./sicilian-defence";
import { frenchDefence } from "./french-defence";
import { caroKann } from "./caro-kann";
import { kingsIndian } from "./kings-indian";
import { qgdBlack } from "./qgd-black";
import { endgameBasics } from "./endgame-basics";
import { tacticsBasics } from "./tactics-basics";
import { checkmatePatterns } from "./checkmate-patterns";
import { tacticsMotifs } from "./tactics-motifs";
import { endgameEssentials } from "./endgame-essentials";

export const COURSES: CourseSource[] = [
  openingPrinciples,
  italianGame,
  ruyLopez,
  queensGambit,
  londonSystem,
  scotchGame,
  blackE5,
  sicilianDefence,
  frenchDefence,
  caroKann,
  kingsIndian,
  qgdBlack,
  endgameBasics,
  tacticsBasics,
  checkmatePatterns,
  tacticsMotifs,
  endgameEssentials,
];

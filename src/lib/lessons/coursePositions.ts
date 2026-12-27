/** The position that stands for each course, and the side it is seen from. */
export interface CoursePosition {
  fen: string;
  orientation: "white" | "black";
}

const at = (
  fen: string,
  orientation: "white" | "black" = "white"
): CoursePosition => ({ fen, orientation });

/** Openings show their tabiya, the rest the idea of their first lessons. */
export const COURSE_POSITIONS: Record<string, CoursePosition> = {
  "opening-principles": at(
    "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2"
  ),
  "italian-game": at(
    "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3"
  ),
  "ruy-lopez": at(
    "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3"
  ),
  "queens-gambit": at(
    "rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq - 0 2"
  ),
  "london-system": at(
    "rnbqkb1r/ppp2ppp/4pn2/3p4/3P1B2/4PN2/PPP2PPP/RN1QKB1R b KQkq - 1 4"
  ),
  "scotch-game": at(
    "r1bqkbnr/pppp1ppp/2n5/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 3"
  ),
  "black-e5": at(
    "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
    "black"
  ),
  "sicilian-defence": at(
    "rnbqkbnr/pp2pppp/3p4/8/3NP3/8/PPP2PPP/RNBQKB1R b KQkq - 0 4",
    "black"
  ),
  "french-defence": at(
    "rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3",
    "black"
  ),
  "caro-kann": at(
    "rn1qkbnr/pp2pppp/2p5/5b2/3PN3/8/PPP2PPP/R1BQKBNR w KQkq - 1 5",
    "black"
  ),
  "kings-indian": at(
    "rnbqk2r/ppp1ppbp/3p1np1/8/2PPP3/2N5/PP3PPP/R1BQKBNR w KQkq - 0 5",
    "black"
  ),
  "qgd-black": at(
    "rnbqk2r/ppp1bppp/4pn2/3p2B1/2PP4/2N5/PP2PPPP/R2QKBNR w KQkq - 4 5",
    "black"
  ),
  "tactics-basics": at("4k3/5ppp/q7/1N6/8/8/5PPP/6K1 w - - 0 1"),
  "checkmate-patterns": at("4r2k/6pp/8/6N1/8/1Q6/6PP/6K1 w - - 0 1"),
  "tactics-motifs": at("3r2k1/6pp/1q3p2/p1rn4/8/PQ1R2P1/1P3P1P/R5K1 w - - 0 1"),
  "endgame-basics": at("8/8/8/4k3/8/8/8/R3K2R w - - 0 1"),
  "endgame-essentials": at("8/3k4/8/2K5/3P4/8/8/8 w - - 0 1"),
};

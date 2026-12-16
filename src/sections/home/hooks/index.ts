/*
 * Home reads everything through useHomeData: one place that subscribes to
 * games, ratings, activity, puzzles, lessons and the ladder once, and turns
 * them into blocks with explicit loading, error and ready states. The pure
 * rules (next action, streak, recent games) live in src/lib/home.
 */
export * from "./types";
export * from "./useHomeData";
export * from "./useKeyMoment";

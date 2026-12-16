//! The Daro chess engine in Rust (docs/RUST_MIGRATION.md, section 10).
//!
//! B1a: the board (`board.rs`, with Zobrist keys from the same mulberry32
//! stream as TS in `rng.rs`, repetition and game status). B1b: the static
//! evaluation (`eval.rs`). Both behave exactly like `board.ts`, `rng.ts` and
//! `eval.ts`. B1c: the search of `search.ts` (`search.rs`) with the same
//! results, and `getDaroMove` at full strength (`engine.rs`). B1d: the human
//! model of `human.ts` (`human.rs`), so `engine.rs` plays every level, with
//! V8's `Math.log` and `Math.cos` for the noise (`fdlibm.rs`).
#![forbid(unsafe_code)]

pub mod board;
pub mod engine;
pub mod eval;
pub mod fdlibm;
pub mod human;
pub mod rng;
pub mod search;

pub use board::{move_to_uci, perft, GameStatus, Move, Position, START_FEN};
pub use eval::{evaluate, game_phase, material_balance};
pub use search::{SearchLimits, SearchResult, Searcher, TranspositionTable};

/// Strength bounds, equal to DARO_MIN_ELO and DARO_MAX_ELO in human.ts.
pub const DARO_MIN_ELO: i32 = 375;
pub const DARO_MAX_ELO: i32 = 2350;

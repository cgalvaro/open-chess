//! `getDaroMove` of engine.ts: the position from a FEN plus UCI moves, the
//! game-over answer, the full-strength search, and below full strength the
//! human model (`human.rs`) seeded with `hashString(fen, seed)`. The caller
//! owns the shared transposition table, as `getTable()` does in TS.

use crate::board::{move_to_uci, GameStatus, Position, START_FEN};
use crate::human::{choose_human_move, profile_for_elo, to_uint32, CandidateTrace};
use crate::rng::{hash_string, Rng};
use crate::search::{Clock, SearchLimits, Searcher, TranspositionTable, MATE, MATE_BOUND};
use crate::DARO_MAX_ELO;

/// Full strength thinks this long when the request names no time (TS:
/// `DEFAULT_FULL_TIME_MS`).
pub const DEFAULT_FULL_TIME_MS: f64 = 1000.0;
/// The safety time cap of weaker levels (`WEAK_LEVEL_TIME_CAP_MS`).
pub const WEAK_LEVEL_TIME_CAP_MS: f64 = 5000.0;

/// `DaroEvaluation` of engine.ts, from White's point of view.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Evaluation {
    /// Centipawns. A JS number: below full strength the score of the chosen
    /// move can be a fractional search bound.
    Cp(f64),
    /// Moves to mate from White's point of view; 0 means the side to move is mated.
    Mate(i32),
}

/// `buildPosition`: the position after `moves` played from `fen` (default:
/// the start).
pub fn build_position(fen: Option<&str>, moves: &[String]) -> Result<Position, String> {
    let mut pos = Position::from_fen(fen.unwrap_or(START_FEN)).map_err(|e| e.to_string())?;
    for uci in moves {
        pos.play_uci(uci)?;
    }
    Ok(pos)
}

/// `DaroMoveRequest` of engine.ts without the abort signal.
#[derive(Clone, Debug, Default)]
pub struct MoveRequest {
    pub fen: Option<String>,
    pub moves: Vec<String>,
    pub elo: Option<f64>,
    pub seed: Option<f64>,
    pub move_time_ms: Option<f64>,
    pub nodes: Option<f64>,
}

/// `DaroMoveResult` of engine.ts.
#[derive(Clone, Debug, PartialEq)]
pub struct MoveResult {
    pub mv: Option<String>,
    pub evaluation: Evaluation,
    pub depth: i32,
    pub nodes: u64,
    pub time_ms: f64,
    pub pv: Vec<String>,
    pub elo: i32,
}

/// `toWhiteView` of engine.ts, on a JS number (`mateIn` with `Math.ceil`).
pub fn to_white_view(score: f64, white_to_move: bool) -> Evaluation {
    let sign = if white_to_move { 1.0 } else { -1.0 };
    if score.abs() >= f64::from(MATE_BOUND) {
        let m = if score > 0.0 {
            ((f64::from(MATE) - score) / 2.0).ceil()
        } else {
            -((f64::from(MATE) + score) / 2.0).ceil()
        };
        Evaluation::Mate((sign * m) as i32)
    } else {
        Evaluation::Cp(sign * score)
    }
}

/// A seed when the request has none (`Math.random()` in TS). The WebAssembly
/// entry fills the seed from `Math.random()` itself; this fallback mixes the
/// clock with a counter.
fn fallback_seed(clock: Option<Clock>) -> u32 {
    use std::sync::atomic::{AtomicU32, Ordering};
    static COUNTER: AtomicU32 = AtomicU32::new(0);
    let n = COUNTER.fetch_add(1, Ordering::Relaxed);
    let t = clock.map_or(0.0, |c| c());
    hash_string(&format!("{t}:{n}"), crate::rng::FNV_OFFSET)
}

/// `getDaroMove`: a finished game answers no move; full strength (the
/// default) runs the search with `table`; lower levels run the human model.
pub fn get_daro_move(
    req: &MoveRequest,
    table: &mut TranspositionTable,
    clock: Option<Clock>,
) -> Result<MoveResult, String> {
    get_daro_move_traced(req, table, clock, None)
}

/// `get_daro_move`, appending what the human model did with every candidate
/// to `trace` (nothing at full strength or when the game is over).
pub fn get_daro_move_traced(
    req: &MoveRequest,
    table: &mut TranspositionTable,
    clock: Option<Clock>,
    trace: Option<&mut Vec<CandidateTrace>>,
) -> Result<MoveResult, String> {
    let mut pos = build_position(req.fen.as_deref(), &req.moves)?;
    let profile = profile_for_elo(req.elo.unwrap_or(f64::from(DARO_MAX_ELO)));
    let elo = profile.elo;
    let white_to_move = pos.side == 0;
    let status = pos.game_status();
    if status != GameStatus::Ongoing {
        return Ok(MoveResult {
            mv: None,
            evaluation: if status == GameStatus::Checkmate {
                Evaluation::Mate(0)
            } else {
                Evaluation::Cp(0.0)
            },
            depth: 0,
            nodes: 0,
            time_ms: 0.0,
            pv: Vec::new(),
            elo,
        });
    }

    if !profile.full {
        // Weak levels start from an empty table so results do not depend on
        // what was searched before (determinism with a seed).
        table.clear();
        let seed = match req.seed {
            Some(s) => hash_string(&pos.fen(), to_uint32(s)),
            None => fallback_seed(clock),
        };
        let mut rng = Rng::new(seed);
        let legal = pos.legal_moves();
        let mut searcher = Searcher::new(&mut pos, table).with_clock(clock);
        let choice = choose_human_move(
            &mut searcher,
            &legal,
            &profile,
            &mut rng,
            Some(req.move_time_ms.unwrap_or(WEAK_LEVEL_TIME_CAP_MS)),
            trace,
        );
        let elapsed = searcher.elapsed();
        let uci = move_to_uci(choice.mv);
        return Ok(MoveResult {
            mv: Some(uci.clone()),
            evaluation: to_white_view(choice.score, white_to_move),
            depth: choice.depth,
            nodes: choice.nodes,
            time_ms: elapsed,
            pv: vec![uci],
            elo,
        });
    }

    let mut searcher = Searcher::new(&mut pos, table).with_clock(clock);
    let result = searcher.search(&SearchLimits {
        depth: None,
        nodes: req.nodes,
        time_ms: Some(req.move_time_ms.unwrap_or(DEFAULT_FULL_TIME_MS)),
    });
    Ok(MoveResult {
        mv: Some(move_to_uci(result.best_move)),
        evaluation: to_white_view(f64::from(result.info.score), white_to_move),
        depth: result.info.depth,
        nodes: result.info.nodes,
        time_ms: result.info.time_ms,
        pv: result.info.pv.iter().map(|&m| move_to_uci(m)).collect(),
        elo,
    })
}

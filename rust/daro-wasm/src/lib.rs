//! WebAssembly bindings of daro-core, called from the Daro Web Worker
//! (`src/lib/engines/daro/wasm/`). JSON in and out at this boundary: one call
//! per move, and the TS types in `engine.ts` stay the source of truth
//! (`DaroMoveRequest` in, `DaroMoveResult` out). `search`, `scoreRootMoves`
//! and `benchSearch` expose the search of B1c to the parity harness and the
//! benchmark; `humanTrace` and `gaussians` expose the human model of B1d to
//! the parity harness.
#![forbid(unsafe_code)]

use std::cell::RefCell;
use std::thread::LocalKey;

use daro_core::engine::{
    get_daro_move_traced, Evaluation, MoveRequest as CoreRequest, MoveResult as CoreResult,
};
use daro_core::human::CandidateTrace;
use daro_core::rng::{gaussian, Rng};
use daro_core::search::{Clock, SearchInfo, SearchLimits, Searcher, TranspositionTable};
use daro_core::Position;
use serde::{Deserialize, Serialize, Serializer};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = Date, js_name = now)]
    fn date_now() -> f64;
    #[wasm_bindgen(js_namespace = Math, js_name = random)]
    fn math_random() -> f64;
}

/// `(Math.random() * 4294967296) >>> 0`, the seed of a request without one
/// (engine.ts). Natively daro-core falls back to its own seed.
fn random_seed() -> Option<f64> {
    #[cfg(target_arch = "wasm32")]
    {
        Some(f64::from(daro_core::human::to_uint32(
            math_random() * 4_294_967_296.0,
        )))
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        None
    }
}

/// A JS number as `JSON.stringify` writes it: integers without a fraction.
fn js_number<S: Serializer>(x: f64, s: S) -> Result<S::Ok, S::Error> {
    if x.fract() == 0.0 && x.abs() < 9_007_199_254_740_992.0 {
        s.serialize_i64(x as i64)
    } else {
        s.serialize_f64(x)
    }
}

fn js_number_opt<S: Serializer>(x: &Option<f64>, s: S) -> Result<S::Ok, S::Error> {
    match x {
        Some(v) => js_number(*v, s),
        None => s.serialize_none(),
    }
}

/// The clock of time limits: `Date.now()` in WebAssembly, `Instant` natively
/// (the native tests of this crate).
fn clock() -> Option<Clock> {
    #[cfg(target_arch = "wasm32")]
    {
        Some(date_now as Clock)
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        Some(daro_core::search::native_clock as Clock)
    }
}

thread_local! {
    /// The table `get_move` shares between moves (`getTable()` of engine.ts,
    /// 2^19 entries), also used by `benchSearch`. Created on first use.
    static ENGINE_TABLE: RefCell<Option<TranspositionTable>> = const { RefCell::new(None) };
    /// The table of `search` and `scoreRootMoves`, reset to a newly created
    /// state before every call.
    static FRESH_TABLE: RefCell<Option<TranspositionTable>> = const { RefCell::new(None) };
}

fn with_table<R>(
    key: &'static LocalKey<RefCell<Option<TranspositionTable>>>,
    f: impl FnOnce(&mut TranspositionTable) -> R,
) -> R {
    key.with(|cell| {
        let mut slot = cell.borrow_mut();
        let table =
            slot.get_or_insert_with(|| TranspositionTable::new(TranspositionTable::DEFAULT_BITS));
        f(table)
    })
}

/// `WorkerMoveRequest` of protocol.ts. `seed` seeds the human model
/// (random when absent, as in engine.ts).
#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MoveRequest {
    pub fen: Option<String>,
    #[serde(default)]
    pub moves: Vec<String>,
    pub elo: Option<f64>,
    pub seed: Option<f64>,
    pub move_time_ms: Option<f64>,
    pub nodes: Option<f64>,
}

#[derive(Serialize, PartialEq, Debug)]
pub struct EvaluationJson {
    /// A JS number: below full strength it can be a fractional bound.
    #[serde(
        skip_serializing_if = "Option::is_none",
        serialize_with = "js_number_opt"
    )]
    pub cp: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mate: Option<i32>,
}

/// `DaroMoveResult` of engine.ts. `timeMs` is filled in by the JS loader,
/// which owns the clock.
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct MoveResult {
    #[serde(rename = "move")]
    pub mv: Option<String>,
    pub evaluation: EvaluationJson,
    pub depth: i32,
    pub nodes: u64,
    pub time_ms: u32,
    pub pv: Vec<String>,
    pub elo: i32,
}

fn run_move(
    request_json: &str,
    trace: Option<&mut Vec<CandidateTrace>>,
) -> Result<CoreResult, String> {
    let req: MoveRequest =
        serde_json::from_str(request_json).map_err(|e| format!("Bad Daro request: {e}"))?;
    let core = CoreRequest {
        fen: req.fen,
        moves: req.moves,
        elo: req.elo,
        seed: req.seed.or_else(random_seed),
        move_time_ms: req.move_time_ms,
        nodes: req.nodes,
    };
    with_table(&ENGINE_TABLE, |table| {
        get_daro_move_traced(&core, table, clock(), trace)
    })
}

fn result_json(r: CoreResult) -> MoveResult {
    let evaluation = match r.evaluation {
        Evaluation::Cp(cp) => EvaluationJson {
            cp: Some(cp),
            mate: None,
        },
        Evaluation::Mate(m) => EvaluationJson {
            cp: None,
            mate: Some(m),
        },
    };
    MoveResult {
        mv: r.mv,
        evaluation,
        depth: r.depth,
        nodes: r.nodes,
        time_ms: 0,
        pv: r.pv,
        elo: r.elo,
    }
}

/// Pure Rust entry point (native tests call it directly). Full strength
/// (no `elo`, or 2350 and above) runs the search of B1c with the shared
/// table, `moveTimeMs` (default 1000) and `nodes`; lower levels run the
/// human model with `seed` and `moveTimeMs` (default 5000) as a safety cap.
pub fn get_move_json(request_json: &str) -> Result<String, String> {
    let r = run_move(request_json, None)?;
    serde_json::to_string(&result_json(r)).map_err(|e| e.to_string())
}

/// `get_move(request_json) -> result_json`. Throws a JS Error with the
/// message on an invalid request or an illegal move in `moves`.
#[wasm_bindgen]
pub fn get_move(request_json: &str) -> Result<String, JsError> {
    get_move_json(request_json).map_err(|e| JsError::new(&e))
}

/// One completed iteration of a search (`SearchInfo` of search.ts without
/// the time).
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct IterationJson {
    pub depth: i32,
    pub score: i32,
    pub mate: Option<i32>,
    pub nodes: u64,
    pub pv: Vec<String>,
}

/// The result of `search`: the stable JSON contract of the search entry.
/// `bestMove` is null only when the position has no legal move; `score` is
/// in centipawns from the side to move, `mate` the moves to mate (positive
/// if the side to move mates) or null; `nodes` counts every node searched,
/// the unfinished iteration included; `iterations` holds what `onIteration`
/// receives in TS, one entry per completed depth.
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct SearchJson {
    pub best_move: Option<String>,
    pub depth: i32,
    pub score: i32,
    pub mate: Option<i32>,
    pub nodes: u64,
    pub pv: Vec<String>,
    pub iterations: Vec<IterationJson>,
}

fn uci_list(moves: &[u32]) -> Vec<String> {
    moves.iter().map(|&m| daro_core::move_to_uci(m)).collect()
}

fn iteration_json(info: &SearchInfo) -> IterationJson {
    IterationJson {
        depth: info.depth,
        score: info.score,
        mate: info.mate,
        nodes: info.nodes,
        pv: uci_list(&info.pv),
    }
}

fn open_position(fen: &str, moves: &[String]) -> Result<Position, String> {
    let mut pos = Position::from_fen(fen).map_err(|e| e.to_string())?;
    for uci in moves {
        pos.play_uci(uci)?;
    }
    Ok(pos)
}

/// Pure Rust entry point of `search`.
pub fn search_json(
    fen: &str,
    moves: &[String],
    depth: Option<i32>,
    node_cap: Option<f64>,
) -> Result<String, String> {
    let mut pos = open_position(fen, moves)?;
    let r = with_table(&FRESH_TABLE, |table| {
        table.reset();
        Searcher::new(&mut pos, table)
            .with_clock(None)
            .search(&SearchLimits {
                depth,
                nodes: node_cap,
                time_ms: None,
            })
    });
    let out = SearchJson {
        best_move: (r.best_move != 0).then(|| daro_core::move_to_uci(r.best_move)),
        depth: r.info.depth,
        score: r.info.score,
        mate: r.info.mate,
        nodes: r.info.nodes,
        pv: uci_list(&r.info.pv),
        iterations: r.iterations.iter().map(iteration_json).collect(),
    };
    serde_json::to_string(&out).map_err(|e| e.to_string())
}

/// `search(fen, moves, depth?, nodeCap?) -> json`: the full-strength search
/// of search.ts (`new Searcher(pos, new TranspositionTable()).search({ depth,
/// nodes })`) on the position after `moves` from `fen`, with a fresh table
/// and no time limit. Returns `SearchJson` as JSON. Throws on a bad FEN or an
/// illegal move.
#[wasm_bindgen]
pub fn search(
    fen: &str,
    moves: Vec<String>,
    depth: Option<i32>,
    node_cap: Option<f64>,
) -> Result<String, JsError> {
    search_json(fen, &moves, depth, node_cap).map_err(|e| JsError::new(&e))
}

#[derive(Serialize, Debug)]
pub struct RootScoreJson {
    #[serde(rename = "move")]
    pub mv: String,
    pub score: f64,
}

#[derive(Serialize, Debug)]
pub struct RootScoresJson {
    pub depth: i32,
    pub nodes: u64,
    pub scores: Vec<RootScoreJson>,
}

/// Pure Rust entry point of `scoreRootMoves`.
pub fn score_root_moves_json(
    fen: &str,
    moves: &[String],
    max_depth: i32,
    margin: f64,
    node_cap: Option<f64>,
) -> Result<String, String> {
    let mut pos = open_position(fen, moves)?;
    let legal = pos.legal_moves();
    let (scores, depth, nodes) = with_table(&FRESH_TABLE, |table| {
        table.reset();
        let mut searcher = Searcher::new(&mut pos, table).with_clock(None);
        let (scores, depth) = searcher.score_root_moves(
            &legal,
            max_depth,
            margin,
            &SearchLimits {
                depth: None,
                nodes: node_cap,
                time_ms: None,
            },
        );
        (scores, depth, searcher.nodes)
    });
    let out = RootScoresJson {
        depth,
        nodes,
        scores: scores
            .iter()
            .map(|s| RootScoreJson {
                mv: daro_core::move_to_uci(s.mv),
                score: s.score,
            })
            .collect(),
    };
    serde_json::to_string(&out).map_err(|e| e.to_string())
}

/// `scoreRootMoves(fen, moves, maxDepth, margin, nodeCap?) -> json`:
/// `scoreRootMoves` of search.ts over every legal move (generation order)
/// of the position after `moves`, with a fresh table, JS number semantics
/// (the margin may be fractional) and no time limit. Returns
/// `{ depth, nodes, scores: [{ move, score }] }` as JSON. For the parity
/// harness and B1d.
#[wasm_bindgen(js_name = scoreRootMoves)]
pub fn score_root_moves(
    fen: &str,
    moves: Vec<String>,
    max_depth: i32,
    margin: f64,
    node_cap: Option<f64>,
) -> Result<String, JsError> {
    score_root_moves_json(fen, &moves, max_depth, margin, node_cap).map_err(|e| JsError::new(&e))
}

/// The workload of `npm run bench:daro` (scripts/parity/daro-bench-core.ts)
/// for one position: clears the engine table (flags only, as the TS bench
/// does), searches with a new searcher capped at `nodes`, no time limit.
/// Returns `[nodes, depth]`. No JSON, so only the search is timed.
#[wasm_bindgen(js_name = benchSearch)]
pub fn bench_search(fen: &str, nodes: f64) -> Result<Vec<f64>, JsError> {
    let mut pos = Position::from_fen(fen).map_err(|e| JsError::new(&e.to_string()))?;
    let r = with_table(&ENGINE_TABLE, |table| {
        table.clear();
        Searcher::new(&mut pos, table)
            .with_clock(None)
            .search(&SearchLimits {
                depth: None,
                nodes: Some(nodes),
                time_ms: None,
            })
    });
    Ok(vec![r.info.nodes as f64, f64::from(r.info.depth)])
}

/// Leaf nodes to `depth` from `fen` (as f64: JS numbers). Throws on a bad FEN.
#[wasm_bindgen]
pub fn perft(fen: &str, depth: u32) -> Result<f64, JsError> {
    let mut pos = Position::from_fen(fen).map_err(|e| JsError::new(&e.to_string()))?;
    Ok(daro_core::perft(&mut pos, depth) as f64)
}

/// A position for the parity adapters and tests (B1a, B1b): the board,
/// rules and evaluation of daro-core behind a JS class, so the TS harness can
/// drive the Rust board move by move. Not used by the worker.
#[wasm_bindgen]
pub struct DaroBoard {
    pos: Position,
}

#[wasm_bindgen]
impl DaroBoard {
    /// Throws on an invalid FEN, like `new Position(fen)`.
    #[wasm_bindgen(constructor)]
    pub fn new(fen: &str) -> Result<DaroBoard, JsError> {
        let pos = Position::from_fen(fen).map_err(|e| JsError::new(&e.to_string()))?;
        Ok(DaroBoard { pos })
    }

    pub fn fen(&self) -> String {
        self.pos.fen()
    }

    /// Low half of the Zobrist key (`hashLo`, a signed 32-bit integer).
    #[wasm_bindgen(js_name = hashLo)]
    pub fn hash_lo(&self) -> i32 {
        self.pos.hash_lo
    }

    /// High half of the Zobrist key (`hashHi`).
    #[wasm_bindgen(js_name = hashHi)]
    pub fn hash_hi(&self) -> i32 {
        self.pos.hash_hi
    }

    pub fn ply(&self) -> u32 {
        self.pos.ply() as u32
    }

    /// Legal moves, packed, in generation order.
    #[wasm_bindgen(js_name = legalMoves)]
    pub fn legal_moves(&mut self) -> Vec<u32> {
        self.pos.legal_moves()
    }

    /// Pseudo-legal moves, packed, in generation order (`generate`).
    pub fn generate(&self, noisy_only: bool) -> Vec<u32> {
        let mut list = Vec::with_capacity(64);
        self.pos.generate(&mut list, noisy_only);
        list
    }

    #[wasm_bindgen(js_name = makeMove)]
    pub fn make_move(&mut self, m: u32) -> bool {
        self.pos.make_move(m)
    }

    #[wasm_bindgen(js_name = unmakeMove)]
    pub fn unmake_move(&mut self) {
        self.pos.unmake_move();
    }

    #[wasm_bindgen(js_name = makeNull)]
    pub fn make_null(&mut self) {
        self.pos.make_null();
    }

    #[wasm_bindgen(js_name = unmakeNull)]
    pub fn unmake_null(&mut self) {
        self.pos.unmake_null();
    }

    /// The packed legal move for a UCI string, or undefined.
    #[wasm_bindgen(js_name = parseUci)]
    pub fn parse_uci(&mut self, uci: &str) -> Option<u32> {
        self.pos.parse_uci(uci)
    }

    /// Plays a UCI move; throws if it is not legal.
    #[wasm_bindgen(js_name = playUci)]
    pub fn play_uci(&mut self, uci: &str) -> Result<u32, JsError> {
        self.pos.play_uci(uci).map_err(|e| JsError::new(&e))
    }

    pub fn perft(&mut self, depth: u32) -> f64 {
        daro_core::perft(&mut self.pos, depth) as f64
    }

    #[wasm_bindgen(js_name = inCheck)]
    pub fn in_check(&self) -> bool {
        self.pos.in_check()
    }

    /// `gameStatus(pos)`: "ongoing", "checkmate", "stalemate",
    /// "insufficient", "threefold" or "fifty".
    #[wasm_bindgen(js_name = gameStatus)]
    pub fn game_status(&mut self) -> String {
        self.pos.game_status().as_str().to_string()
    }

    #[wasm_bindgen(js_name = isCheckmate)]
    pub fn is_checkmate(&mut self) -> bool {
        self.pos.is_checkmate()
    }

    #[wasm_bindgen(js_name = isStalemate)]
    pub fn is_stalemate(&mut self) -> bool {
        self.pos.is_stalemate()
    }

    #[wasm_bindgen(js_name = isInsufficientMaterial)]
    pub fn is_insufficient_material(&self) -> bool {
        self.pos.is_insufficient_material()
    }

    #[wasm_bindgen(js_name = isThreefoldRepetition)]
    pub fn is_threefold_repetition(&self) -> bool {
        self.pos.is_threefold_repetition()
    }

    #[wasm_bindgen(js_name = isRepetition)]
    pub fn is_repetition(&self) -> bool {
        self.pos.is_repetition()
    }

    #[wasm_bindgen(js_name = repetitionCount)]
    pub fn repetition_count(&self) -> u32 {
        self.pos.repetition_count()
    }

    #[wasm_bindgen(js_name = isFiftyMoves)]
    pub fn is_fifty_moves(&self) -> bool {
        self.pos.is_fifty_moves()
    }

    #[wasm_bindgen(js_name = isDraw)]
    pub fn is_draw(&mut self) -> bool {
        self.pos.is_draw()
    }

    #[wasm_bindgen(js_name = isGameOver)]
    pub fn is_game_over(&mut self) -> bool {
        self.pos.is_game_over()
    }

    /// Static evaluation from the side to move (`evaluate`).
    pub fn evaluate(&self) -> i32 {
        daro_core::evaluate(&self.pos)
    }

    #[wasm_bindgen(js_name = materialBalance)]
    pub fn material_balance(&self) -> i32 {
        daro_core::material_balance(&self.pos)
    }

    #[wasm_bindgen(js_name = gamePhase)]
    pub fn game_phase(&self) -> i32 {
        daro_core::game_phase(&self.pos)
    }
}

/// `moveToUci(move)` of board.ts.
#[wasm_bindgen(js_name = moveToUci)]
pub fn move_to_uci(m: u32) -> String {
    daro_core::move_to_uci(m)
}

/// Evaluates every FEN of `fens` (one per line) from the side to move and,
/// after a null move, from the other side: `[score, scoreAfterNull]` per line
/// as a flat Int32Array. Throws on an invalid FEN. One call for many
/// positions, for benchmarks.
#[wasm_bindgen(js_name = evaluateMany)]
pub fn evaluate_many(fens: &str) -> Result<Vec<i32>, JsError> {
    let mut out = Vec::new();
    for fen in fens.lines() {
        let mut pos = Position::from_fen(fen).map_err(|e| JsError::new(&e.to_string()))?;
        out.push(daro_core::evaluate(&pos));
        pos.make_null();
        out.push(daro_core::evaluate(&pos));
    }
    Ok(out)
}

/// One candidate of the human model (`CandidateTrace`).
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct CandidateJson {
    #[serde(rename = "move")]
    pub mv: String,
    pub score: f64,
    pub judged: f64,
    pub gaussian: f64,
    pub gaussian_draw: u32,
    pub value: f64,
}

#[derive(Serialize, Debug)]
pub struct HumanTraceJson {
    pub result: MoveResult,
    pub candidates: Vec<CandidateJson>,
}

/// Pure Rust entry point of `humanTrace`.
pub fn human_trace_json(request_json: &str) -> Result<String, String> {
    let mut trace = Vec::new();
    let r = run_move(request_json, Some(&mut trace))?;
    let out = HumanTraceJson {
        result: result_json(r),
        candidates: trace
            .iter()
            .map(|c| CandidateJson {
                mv: daro_core::move_to_uci(c.mv),
                score: c.score,
                judged: c.judged,
                gaussian: c.gaussian,
                gaussian_draw: c.gaussian_draw,
                value: c.value,
            })
            .collect(),
    };
    serde_json::to_string(&out).map_err(|e| e.to_string())
}

/// `humanTrace(request_json) -> json`: `get_move`, plus what the human model
/// did with every candidate (search score, judged score, the Gaussian sample
/// and the index of its first draw in the seeded stream, the final value).
/// For the parity gate of B1d, which logs the noise of every move that
/// differs from TS.
#[wasm_bindgen(js_name = humanTrace)]
pub fn human_trace(request_json: &str) -> Result<String, JsError> {
    human_trace_json(request_json).map_err(|e| JsError::new(&e))
}

/// `count` samples of `gaussian(createRng(seed))` (rng.ts), to compare the
/// float functions of this build with V8.
pub fn gaussian_samples(seed: u32, count: u32) -> Vec<f64> {
    let mut rng = Rng::new(seed);
    (0..count).map(|_| gaussian(&mut rng)).collect()
}

/// `gaussians(seed, count) -> Float64Array`: see [`gaussian_samples`].
#[wasm_bindgen]
pub fn gaussians(seed: u32, count: u32) -> Vec<f64> {
    gaussian_samples(seed, count)
}

/// Version of this crate, to check the committed build in tests.
#[wasm_bindgen]
pub fn version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn answers_a_legal_move_as_json() {
        let out = get_move_json(r#"{"moves":["e2e4"],"elo":800,"seed":3}"#).unwrap();
        assert_eq!(
            out,
            r#"{"move":"b8c6","evaluation":{"cp":50},"depth":2,"nodes":781,"timeMs":0,"pv":["b8c6"],"elo":800}"#
        );
    }

    #[test]
    fn traces_the_human_model() {
        let out = human_trace_json(r#"{"moves":["e2e4"],"elo":800,"seed":3}"#).unwrap();
        assert!(
            out.starts_with(r#"{"result":{"move":"b8c6","evaluation":{"cp":50},"#),
            "{out}"
        );
        assert_eq!(out.matches(r#""gaussianDraw":"#).count(), 20, "{out}");
        assert_eq!(gaussian_samples(1, 3).len(), 3);
        // A fractional score keeps its fraction; integers print as integers.
        let mut buf = Vec::new();
        js_number(-12.5, &mut serde_json::Serializer::new(&mut buf)).unwrap();
        js_number(-0.0, &mut serde_json::Serializer::new(&mut buf)).unwrap();
        assert_eq!(String::from_utf8(buf).unwrap(), "-12.50");
    }

    #[test]
    fn full_strength_searches() {
        let out =
            get_move_json(r#"{"fen":"4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1","nodes":50000}"#).unwrap();
        assert!(
            out.starts_with(r#"{"move":"d2d5","evaluation":{"cp":"#),
            "{out}"
        );
        assert!(out.ends_with(r#","elo":2350}"#), "{out}");
        let mate =
            get_move_json(r#"{"fen":"k7/8/1K6/8/8/8/8/7R w - - 0 1","nodes":200000}"#).unwrap();
        assert!(
            out.contains(r#""pv":["d2d5""#)
                && mate.starts_with(r#"{"move":"h1h8","evaluation":{"mate":1}"#),
            "{mate}"
        );
    }

    #[test]
    fn search_entry_contract() {
        let out = search_json(
            "8/p2r1k2/1p1r1p2/5P2/5KP1/2P1Q3/PP6/8 w - - 0 1",
            &[],
            Some(2),
            Some(60000.0),
        )
        .unwrap();
        assert_eq!(
            out,
            r#"{"bestMove":"e3e4","depth":2,"score":156,"mate":null,"nodes":248,"pv":["e3e4","d6d1"],"iterations":[{"depth":1,"score":223,"mate":null,"nodes":50,"pv":["e3e4"]},{"depth":2,"score":156,"mate":null,"nodes":248,"pv":["e3e4","d6d1"]}]}"#
        );
        let mated = search_json("k7/1Q6/1K6/8/8/8/8/8 b - - 0 1", &[], None, None).unwrap();
        assert_eq!(
            mated,
            r#"{"bestMove":null,"depth":0,"score":-30000,"mate":0,"nodes":0,"pv":[],"iterations":[]}"#
        );
        assert!(search_json("bad", &[], None, None).is_err());
        let roots = score_root_moves_json(daro_core::START_FEN, &[], 2, 150.0, None).unwrap();
        assert!(roots.starts_with(r#"{"depth":2,"nodes":"#), "{roots}");
    }

    #[test]
    fn game_over_and_errors() {
        let out = get_move_json(r#"{"fen":"7k/6Q1/6K1/8/8/8/8/8 b - - 0 1"}"#).unwrap();
        assert!(
            out.starts_with(r#"{"move":null,"evaluation":{"mate":0}"#),
            "{out}"
        );
        assert!(get_move_json("{").is_err());
        assert!(get_move_json(r#"{"moves":["e2e5"]}"#)
            .unwrap_err()
            .contains("Illegal move e2e5"));
    }
}

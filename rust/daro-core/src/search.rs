//! Alpha-beta search of `search.ts` (B1c), with identical results.
//!
//! Iterative deepening negamax with principal variation search, quiescence
//! search on captures and queen promotions, a transposition table keyed by
//! the Zobrist keys, and move ordering by TT move, MVV-LVA, killer moves and
//! a history table. Check extension, null-move pruning, reverse futility
//! pruning near the leaves and a mild late move reduction. Every rule, bound,
//! table size, replacement rule and tie-break is the one of the TS code, so a
//! search from the same state (a fresh table, the same node cap) visits the
//! same nodes in the same order and returns the same move, score, PV and node
//! count.
//!
//! Scores. The full-strength search only ever sees integer bounds, so it runs
//! on `i32`. `score_root_moves` (used by the human model) receives a margin
//! that is a float in TS (`max(150, noise * 3)` with interpolated noise), and
//! the fractional bound can come back as a score (a null-move cut returns
//! `beta`), be compared and be stored in the table (truncated to 16 bits, as
//! an `Int16Array` does). The search is therefore generic over [`Score`]:
//! `i32` for integer bounds and `f64` for the exact JS number semantics.
//!
//! The abort signal of TS (`limits.signal`) has no equivalent: the worker is
//! terminated to stop a WebAssembly search (client.ts). Time limits need a
//! clock, given with [`Searcher::with_clock`] (the native build defaults to
//! `std::time::Instant`; the WebAssembly build passes `Date.now`).

use crate::board::{
    move_flags, move_from, move_promo, move_to, piece_color, piece_type, Move, Position,
    FLAG_CAPTURE, KING, PAWN, QUEEN,
};
use crate::eval::{evaluate, MG_VALUE};

pub const INF: i32 = 32_000;
pub const MATE: i32 = 30_000;
pub const MATE_BOUND: i32 = MATE - 512;
pub const MAX_PLY: usize = 96;

/// `isMateScore` of search.ts.
#[inline]
pub fn is_mate_score(score: i32) -> bool {
    score.abs() >= MATE_BOUND
}

/// `mateIn` of search.ts: moves to mate, positive if the side to move mates.
pub fn mate_in(score: i32) -> Option<i32> {
    if !is_mate_score(score) {
        None
    } else if score > 0 {
        // Math.ceil((MATE - score) / 2) with MATE - score >= 0.
        Some((MATE - score + 1) / 2)
    } else {
        Some(-((MATE + score + 1) / 2))
    }
}

/// The number type of scores and bounds inside the search: `i32`, or `f64`
/// for JS number semantics with fractional bounds (see the module comment).
pub trait Score: Copy + PartialOrd + core::fmt::Debug {
    fn int(v: i32) -> Self;
    /// `self + v`.
    fn plus(self, v: i32) -> Self;
    /// `self - other`.
    fn minus(self, other: Self) -> Self;
    /// `-self`.
    fn neg(self) -> Self;
    /// `isMateScore(self)`.
    fn is_mate(self) -> bool;
    /// The value an `Int16Array` stores (ToInt16).
    fn to_i16(self) -> i16;
}

impl Score for i32 {
    #[inline(always)]
    fn int(v: i32) -> Self {
        v
    }
    #[inline(always)]
    fn plus(self, v: i32) -> Self {
        self + v
    }
    #[inline(always)]
    fn minus(self, other: Self) -> Self {
        self - other
    }
    #[inline(always)]
    fn neg(self) -> Self {
        -self
    }
    #[inline(always)]
    fn is_mate(self) -> bool {
        is_mate_score(self)
    }
    #[inline(always)]
    fn to_i16(self) -> i16 {
        self as i16
    }
}

impl Score for f64 {
    #[inline(always)]
    fn int(v: i32) -> Self {
        f64::from(v)
    }
    #[inline(always)]
    fn plus(self, v: i32) -> Self {
        self + f64::from(v)
    }
    #[inline(always)]
    fn minus(self, other: Self) -> Self {
        self - other
    }
    #[inline(always)]
    fn neg(self) -> Self {
        -self
    }
    #[inline(always)]
    fn is_mate(self) -> bool {
        self.abs() >= f64::from(MATE_BOUND)
    }
    #[inline(always)]
    fn to_i16(self) -> i16 {
        // ToInt16: truncate toward zero, then modulo 2^16.
        if self.is_finite() {
            (self.trunc() as i64) as i16
        } else {
            0
        }
    }
}

/// `Math.max` and `Math.min` (no NaN ever reaches them).
#[inline(always)]
fn smax<S: Score>(a: S, b: S) -> S {
    if b > a {
        b
    } else {
        a
    }
}
#[inline(always)]
fn smin<S: Score>(a: S, b: S) -> S {
    if b < a {
        b
    } else {
        a
    }
}

const TT_EXACT: u8 = 1;
const TT_LOWER: u8 = 2;
const TT_UPPER: u8 = 3;

#[derive(Clone, Copy, Default)]
struct Entry {
    key: i32,
    mv: Move,
    score: i16,
    depth: i8,
    flag: u8,
}

/// `TranspositionTable` of search.ts: 2^bits entries indexed by
/// `hashLo & mask`, checked with `hashHi`, one entry per slot.
pub struct TranspositionTable {
    mask: usize,
    entries: Vec<Entry>,
}

impl TranspositionTable {
    /// The size `engine.ts` uses (`new TranspositionTable(19)`).
    pub const DEFAULT_BITS: u32 = 19;

    pub fn new(bits: u32) -> TranspositionTable {
        let size = 1usize << bits;
        TranspositionTable {
            mask: size - 1,
            entries: vec![Entry::default(); size],
        }
    }

    pub fn len(&self) -> usize {
        self.entries.len()
    }

    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }

    /// `clear()` of TS: only the flags are reset; keys and moves stay (and
    /// still take part in the replacement rule of `store`).
    pub fn clear(&mut self) {
        for e in &mut self.entries {
            e.flag = 0;
        }
    }

    /// Back to the state of a newly created table.
    pub fn reset(&mut self) {
        self.entries.fill(Entry::default());
    }

    #[inline(always)]
    fn index(&self, pos: &Position) -> usize {
        (pos.hash_lo as u32 as usize) & self.mask
    }

    #[inline]
    pub fn probe(&self, pos: &Position) -> Option<usize> {
        let i = self.index(pos);
        let e = &self.entries[i];
        (e.flag != 0 && e.key == pos.hash_hi).then_some(i)
    }

    #[inline]
    pub fn move_at(&self, i: usize) -> Move {
        self.entries[i].mv
    }

    #[inline]
    pub fn depth_at(&self, i: usize) -> i32 {
        i32::from(self.entries[i].depth)
    }

    #[inline]
    pub fn flag_at(&self, i: usize) -> u8 {
        self.entries[i].flag
    }

    #[inline]
    pub fn score_at(&self, i: usize, ply: usize) -> i32 {
        let s = i32::from(self.entries[i].score);
        if s >= MATE_BOUND {
            s - ply as i32
        } else if s <= -MATE_BOUND {
            s + ply as i32
        } else {
            s
        }
    }

    #[inline]
    pub fn store<S: Score>(
        &mut self,
        pos: &Position,
        depth: i32,
        flag: u8,
        score: S,
        mv: Move,
        ply: usize,
    ) {
        let i = self.index(pos);
        let e = &mut self.entries[i];
        // Replace unless a deeper entry of the same position would be lost.
        if e.flag != 0 && e.key == pos.hash_hi && i32::from(e.depth) > depth && flag != TT_EXACT {
            return;
        }
        let mut s = score;
        if s >= S::int(MATE_BOUND) {
            s = s.plus(ply as i32);
        } else if s <= S::int(-MATE_BOUND) {
            s = s.plus(-(ply as i32));
        }
        // Keep the old best move of the same position if this store has none.
        if mv != 0 || e.key != pos.hash_hi {
            e.mv = mv;
        }
        e.key = pos.hash_hi;
        e.score = s.to_i16();
        e.depth = depth.clamp(-128, 127) as i8;
        e.flag = flag;
    }
}

/// A clock in milliseconds (`performance.now()` in TS).
pub type Clock = fn() -> f64;

#[cfg(not(target_arch = "wasm32"))]
pub fn native_clock() -> f64 {
    use std::sync::OnceLock;
    use std::time::Instant;
    static START: OnceLock<Instant> = OnceLock::new();
    START.get_or_init(Instant::now).elapsed().as_secs_f64() * 1000.0
}

/// `SearchLimits` of search.ts without the abort signal and the callback
/// (the iterations come back in [`SearchResult::iterations`]).
#[derive(Clone, Copy, Debug, Default)]
pub struct SearchLimits {
    pub depth: Option<i32>,
    pub nodes: Option<f64>,
    pub time_ms: Option<f64>,
}

/// `SearchInfo` of search.ts (the PV as packed moves).
#[derive(Clone, Debug, PartialEq)]
pub struct SearchInfo {
    pub depth: i32,
    /// Centipawns from the side to move.
    pub score: i32,
    pub mate: Option<i32>,
    pub nodes: u64,
    pub time_ms: f64,
    pub pv: Vec<Move>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct SearchResult {
    /// Packed move, 0 if the position has no legal move.
    pub best_move: Move,
    pub info: SearchInfo,
    /// What `onIteration` receives in TS, one entry per completed depth.
    pub iterations: Vec<SearchInfo>,
}

/// `RootScore` of search.ts.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct RootScore<S> {
    pub mv: Move,
    pub score: S,
}

const HISTORY_SIZE: usize = 16 * 128;

/// `Searcher` of search.ts. Killers are reset and the history decays at the
/// start of every search, as in TS; the history persists between searches
/// of the same searcher.
pub struct Searcher<'a> {
    pub pos: &'a mut Position,
    pub tt: &'a mut TranspositionTable,
    pub nodes: u64,
    stopped: bool,
    start_time: f64,
    deadline: f64,
    node_limit: f64,
    clock: Option<Clock>,

    /// Move lists of the nodes on the current path, as a stack (TS uses
    /// fixed slots of 256 per ply; the lists themselves are the same).
    moves: Vec<Move>,
    scores: Vec<i32>,
    killers: [Move; MAX_PLY * 2],
    history: Box<[i32; HISTORY_SIZE]>,
    pv_table: Box<[Move; MAX_PLY * MAX_PLY]>,
    pv_length: [usize; MAX_PLY],
}

impl<'a> Searcher<'a> {
    pub fn new(pos: &'a mut Position, tt: &'a mut TranspositionTable) -> Searcher<'a> {
        #[cfg(not(target_arch = "wasm32"))]
        let clock: Option<Clock> = Some(native_clock);
        #[cfg(target_arch = "wasm32")]
        let clock: Option<Clock> = None;
        Searcher {
            pos,
            tt,
            nodes: 0,
            stopped: false,
            start_time: 0.0,
            deadline: f64::INFINITY,
            node_limit: f64::INFINITY,
            clock,
            moves: Vec::with_capacity(256 * MAX_PLY),
            scores: Vec::with_capacity(256 * MAX_PLY),
            killers: [0; MAX_PLY * 2],
            history: Box::new([0; HISTORY_SIZE]),
            pv_table: Box::new([0; MAX_PLY * MAX_PLY]),
            pv_length: [0; MAX_PLY],
        }
    }

    /// Sets the clock used for time limits (None: time limits never hit).
    pub fn with_clock(mut self, clock: Option<Clock>) -> Self {
        self.clock = clock;
        self
    }

    #[inline]
    fn now(&self) -> f64 {
        self.clock.map_or(0.0, |c| c())
    }

    fn set_limits(&mut self, limits: &SearchLimits) {
        self.nodes = 0;
        self.stopped = false;
        self.start_time = self.now();
        self.deadline = match limits.time_ms {
            Some(t) => self.start_time + t,
            None => f64::INFINITY,
        };
        self.node_limit = limits.nodes.unwrap_or(f64::INFINITY);
        self.killers = [0; MAX_PLY * 2];
        for h in self.history.iter_mut() {
            *h >>= 2;
        }
    }

    #[cold]
    fn check_limits(&mut self) {
        if self.nodes as f64 >= self.node_limit
            || (self.deadline != f64::INFINITY && self.now() >= self.deadline)
        {
            self.stopped = true;
        }
    }

    pub fn was_stopped(&self) -> bool {
        self.stopped
    }

    pub fn elapsed(&self) -> f64 {
        self.now() - self.start_time
    }

    fn info(&self, depth: i32, score: i32) -> SearchInfo {
        SearchInfo {
            depth,
            score,
            mate: mate_in(score),
            nodes: self.nodes,
            time_ms: self.elapsed(),
            pv: self.pv_table[..self.pv_length[0]].to_vec(),
        }
    }

    /// Full-strength search of the current position (`search` of TS).
    pub fn search(&mut self, limits: &SearchLimits) -> SearchResult {
        self.set_limits(limits);
        let cap = (MAX_PLY - 4) as i32;
        let max_depth = limits.depth.unwrap_or(cap).min(cap);
        let legal = self.pos.legal_moves();
        let mut result = SearchResult {
            best_move: legal.first().copied().unwrap_or(0),
            info: SearchInfo {
                depth: 0,
                score: 0,
                mate: None,
                nodes: 0,
                time_ms: 0.0,
                pv: legal.first().copied().into_iter().collect(),
            },
            iterations: Vec::new(),
        };
        if legal.is_empty() {
            let in_check = self.pos.in_check();
            result.info.score = if in_check { -MATE } else { 0 };
            result.info.mate = if in_check { Some(0) } else { None };
            return result;
        }

        for depth in 1..=max_depth {
            // Depth 1 always completes so there is a sane move.
            let saved_limit = self.node_limit;
            let saved_deadline = self.deadline;
            if depth == 1 {
                self.node_limit = f64::INFINITY;
                self.deadline = f64::INFINITY;
            }
            let score: i32 = self.negamax(depth, -INF, INF, 0, true);
            self.node_limit = saved_limit;
            self.deadline = saved_deadline;
            if self.stopped && depth > 1 {
                // Keep a better root move found in the unfinished iteration.
                if self.pv_length[0] > 0 && self.pv_table[0] != result.best_move {
                    let partial = self.pv_table[0];
                    if legal.contains(&partial) {
                        result.best_move = partial;
                        result.info.pv = vec![partial];
                    }
                }
                break;
            }
            let best = if self.pv_table[0] != 0 {
                self.pv_table[0]
            } else {
                result.best_move
            };
            result.best_move = best;
            result.info = self.info(depth, score);
            result.iterations.push(result.info.clone());
            if self.stopped {
                break;
            }
            // A found mate cannot get shorter by searching deeper than its length.
            if is_mate_score(score) && depth >= MATE - score.abs() + 2 {
                break;
            }
            // Do not start an iteration that will very likely not finish.
            if self.elapsed() * 2.5 > self.deadline - self.start_time {
                break;
            }
        }
        result.info.nodes = self.nodes;
        result.info.time_ms = self.elapsed();
        result
    }

    /// `scoreRootMoves` of TS: scores every given root move with an
    /// iterative deepening search up to `max_depth`. Moves scoring below
    /// (best - margin) only get an upper bound. Stops at the limits and
    /// returns the scores of the last completed depth and that depth.
    pub fn score_root_moves<S: Score>(
        &mut self,
        moves: &[Move],
        max_depth: i32,
        margin: S,
        limits: &SearchLimits,
    ) -> (Vec<RootScore<S>>, i32) {
        self.set_limits(limits);
        let mut order: Vec<Move> = moves.to_vec();
        let mut done: Vec<RootScore<S>> = moves
            .iter()
            .map(|&mv| RootScore {
                mv,
                score: S::int(0),
            })
            .collect();
        let mut done_depth = 0;
        let neg_inf = S::int(-INF);
        for depth in 1..=max_depth {
            let mut current: Vec<RootScore<S>> = Vec::with_capacity(order.len());
            let mut best = neg_inf;
            let saved_limit = self.node_limit;
            let saved_deadline = self.deadline;
            if depth == 1 {
                self.node_limit = f64::INFINITY;
                self.deadline = f64::INFINITY;
            }
            for &mv in &order {
                if !self.pos.make_move(mv) {
                    continue;
                }
                let alpha = if best == neg_inf {
                    neg_inf
                } else {
                    smax(neg_inf, best.minus(margin))
                };
                let score = self.negamax(depth - 1, neg_inf, alpha.neg(), 1, true).neg();
                self.pos.unmake_move();
                if self.stopped {
                    break;
                }
                current.push(RootScore { mv, score });
                if score > best {
                    best = score;
                }
            }
            self.node_limit = saved_limit;
            self.deadline = saved_deadline;
            if self.stopped && depth > 1 {
                break;
            }
            // Stable, like Array.prototype.sort((a, b) => b.score - a.score).
            let mut sorted = current.clone();
            sorted.sort_by(|a, b| {
                b.score
                    .partial_cmp(&a.score)
                    .unwrap_or(core::cmp::Ordering::Equal)
            });
            order = sorted.iter().map(|s| s.mv).collect();
            done = current;
            done_depth = depth;
            if self.stopped {
                break;
            }
        }
        (done, done_depth)
    }

    #[inline]
    fn score_moves(&mut self, start: usize, end: usize, tt_move: Move, ply: usize) {
        let b = &self.pos.board;
        let k1 = self.killers[ply * 2];
        let k2 = self.killers[ply * 2 + 1];
        self.scores.resize(end, 0);
        for i in start..end {
            let m = self.moves[i];
            let s = if m == tt_move {
                2_000_000
            } else if move_flags(m) & FLAG_CAPTURE != 0 {
                let mut victim = piece_type(b[move_to(m)]);
                if victim == 0 {
                    victim = PAWN;
                }
                let attacker = i32::from(piece_type(b[move_from(m)]));
                let mut s = 1_000_000 + MG_VALUE[victim as usize] * 16 - attacker;
                if move_promo(m) == QUEEN {
                    s += 1000;
                }
                s
            } else if move_promo(m) == QUEEN {
                950_000
            } else if move_promo(m) != 0 {
                -1_000_000
            } else if m == k1 {
                900_000
            } else if m == k2 {
                800_000
            } else {
                self.history[usize::from(b[move_from(m)]) * 128 + move_to(m)]
            };
            self.scores[i] = s;
        }
    }

    /// Selection sort step: brings the best remaining move to index i.
    #[inline]
    fn pick_move(&mut self, i: usize, end: usize) -> Move {
        let mut best_idx = i;
        let mut best_score = self.scores[i];
        for j in i + 1..end {
            if self.scores[j] > best_score {
                best_score = self.scores[j];
                best_idx = j;
            }
        }
        if best_idx != i {
            self.moves.swap(i, best_idx);
            self.scores.swap(i, best_idx);
        }
        self.moves[i]
    }

    fn has_non_pawn_material(&self, side: u8) -> bool {
        for (sq, &p) in self.pos.board.iter().enumerate() {
            if sq & 0x88 != 0 {
                continue;
            }
            if p != 0 && piece_color(p) == side {
                let t = piece_type(p);
                if t != PAWN && t != KING {
                    return true;
                }
            }
        }
        false
    }

    /// `negamax` of TS.
    pub fn negamax<S: Score>(
        &mut self,
        depth: i32,
        alpha: S,
        beta: S,
        ply: usize,
        allow_null: bool,
    ) -> S {
        self.negamax_impl(depth, alpha, beta, ply, allow_null, None)
    }

    /// `negamax`, given whether the side to move is in check when the caller
    /// knows it (`pos.inCheck()` in TS; the same value, computed cheaper).
    fn negamax_impl<S: Score>(
        &mut self,
        depth_in: i32,
        alpha: S,
        beta: S,
        ply: usize,
        allow_null: bool,
        known_check: Option<bool>,
    ) -> S {
        let mut depth = depth_in;
        self.pv_length[ply] = 0;

        if self.nodes & 1023 == 0 {
            self.check_limits();
        }
        if self.stopped {
            return S::int(0);
        }

        let pv_node = beta.minus(alpha) > S::int(1);

        if ply > 0 {
            if self.pos.halfmove >= 100 || self.pos.is_repetition() {
                return S::int(0);
            }
            // Mate distance pruning.
            let mate_alpha = smax(alpha, S::int(-MATE + ply as i32));
            let mate_beta = smin(beta, S::int(MATE - ply as i32 - 1));
            if mate_alpha >= mate_beta {
                return mate_alpha;
            }
        }
        if ply >= MAX_PLY - 2 {
            return S::int(evaluate(self.pos));
        }

        let in_check = match known_check {
            Some(c) => c,
            None => self.pos.in_check(),
        };
        if in_check {
            depth += 1;
        }
        if depth <= 0 {
            return self.quiesce_impl(alpha, beta, ply, Some(in_check));
        }

        self.nodes += 1;

        let mut tt_move: Move = 0;
        if let Some(ti) = self.tt.probe(self.pos) {
            tt_move = self.tt.move_at(ti);
            if ply > 0 && !pv_node && self.tt.depth_at(ti) >= depth {
                let s = S::int(self.tt.score_at(ti, ply));
                let f = self.tt.flag_at(ti);
                if f == TT_EXACT || (f == TT_LOWER && s >= beta) || (f == TT_UPPER && s <= alpha) {
                    return s;
                }
            }
        }

        if !pv_node && !in_check && ply > 0 {
            let static_eval = evaluate(self.pos);
            // Reverse futility: far above beta near the leaves.
            if depth <= 3 && S::int(static_eval - 120 * depth) >= beta && !beta.is_mate() {
                return S::int(static_eval);
            }
            // Null move: if passing still beats beta, this node is likely a cut.
            if allow_null
                && depth >= 3
                && S::int(static_eval) >= beta
                && self.has_non_pawn_material(self.pos.side)
            {
                let r = 2 + i32::from(depth >= 6);
                self.pos.make_null();
                let s = self
                    .negamax(
                        depth - 1 - r,
                        beta.neg(),
                        beta.neg().plus(1),
                        ply + 1,
                        false,
                    )
                    .neg();
                self.pos.unmake_null();
                if self.stopped {
                    return S::int(0);
                }
                if s >= beta && !s.is_mate() {
                    return beta;
                }
            }
        }

        let start = self.moves.len();
        self.pos
            .generate_known_check(&mut self.moves, false, Some(in_check));
        let end = self.moves.len();
        self.score_moves(start, end, tt_move, ply);
        let result = self.search_moves(depth, alpha, beta, ply, in_check, start, end);
        self.moves.truncate(start);
        self.scores.truncate(start);
        result
    }

    /// The move loop of `negamax` (the caller pops the move list).
    #[allow(clippy::too_many_arguments)]
    #[inline(always)]
    fn search_moves<S: Score>(
        &mut self,
        depth: i32,
        alpha_in: S,
        beta: S,
        ply: usize,
        in_check: bool,
        start: usize,
        end: usize,
    ) -> S {
        let mut alpha = alpha_in;
        let mut best = S::int(-INF);
        let mut best_move: Move = 0;
        let mut legal = 0;
        let orig_alpha = alpha;

        for i in start..end {
            let m = self.pick_move(i, end);
            if !self.pos.make_move_known_check(m, in_check) {
                continue;
            }
            legal += 1;
            let quiet = move_flags(m) & FLAG_CAPTURE == 0 && move_promo(m) == 0;
            let gives_check = if ply > 0 {
                self.pos.gives_check_after(m)
            } else {
                // The root position may come from any FEN.
                self.pos.in_check()
            };
            let child_check = Some(gives_check);

            let mut score: S;
            if legal == 1 {
                score = self
                    .negamax_impl(
                        depth - 1,
                        beta.neg(),
                        alpha.neg(),
                        ply + 1,
                        true,
                        child_check,
                    )
                    .neg();
            } else {
                let mut r = 0;
                if depth >= 3 && legal > 3 && quiet && !in_check && !gives_check {
                    r = if legal > 10 && depth >= 5 { 2 } else { 1 };
                }
                score = self
                    .negamax(
                        depth - 1 - r,
                        alpha.neg().plus(-1),
                        alpha.neg(),
                        ply + 1,
                        true,
                    )
                    .neg();
                if score > alpha && (r > 0 || score < beta) {
                    score = self
                        .negamax(depth - 1, beta.neg(), alpha.neg(), ply + 1, true)
                        .neg();
                }
            }
            self.pos.unmake_move();
            if self.stopped {
                return S::int(0);
            }

            if score > best {
                best = score;
                best_move = m;
                if score > alpha {
                    alpha = score;
                    // Update the principal variation.
                    let base = ply * MAX_PLY;
                    let child_base = (ply + 1) * MAX_PLY;
                    self.pv_table[base] = m;
                    let child_len = self.pv_length[ply + 1];
                    self.pv_table
                        .copy_within(child_base..child_base + child_len, base + 1);
                    self.pv_length[ply] = child_len + 1;
                    if score >= beta {
                        if quiet {
                            if self.killers[ply * 2] != m {
                                self.killers[ply * 2 + 1] = self.killers[ply * 2];
                                self.killers[ply * 2] = m;
                            }
                            let h = usize::from(self.pos.board[move_from(m)]) * 128 + move_to(m);
                            self.history[h] = self.history[h].wrapping_add(depth * depth);
                            if self.history[h] > 400_000 {
                                for v in self.history.iter_mut() {
                                    *v >>= 1;
                                }
                            }
                        }
                        self.tt.store(self.pos, depth, TT_LOWER, score, m, ply);
                        return score;
                    }
                }
            }
        }

        if legal == 0 {
            return if in_check {
                S::int(-MATE + ply as i32)
            } else {
                S::int(0)
            };
        }

        let flag = if alpha > orig_alpha {
            TT_EXACT
        } else {
            TT_UPPER
        };
        self.tt.store(self.pos, depth, flag, best, best_move, ply);
        best
    }

    /// `quiesce` of TS.
    pub fn quiesce<S: Score>(&mut self, alpha: S, beta: S, ply: usize) -> S {
        self.quiesce_impl(alpha, beta, ply, None)
    }

    /// `quiesce`, given whether the side to move is in check when known.
    fn quiesce_impl<S: Score>(
        &mut self,
        alpha_in: S,
        beta: S,
        ply: usize,
        known_check: Option<bool>,
    ) -> S {
        let mut alpha = alpha_in;
        self.pv_length[ply] = 0;
        if self.nodes & 1023 == 0 {
            self.check_limits();
        }
        if self.stopped {
            return S::int(0);
        }
        self.nodes += 1;
        if ply >= MAX_PLY - 2 {
            return S::int(evaluate(self.pos));
        }

        let in_check = match known_check {
            Some(c) => c,
            None => self.pos.in_check(),
        };
        let mut best = S::int(-INF);
        if !in_check {
            let stand_pat = S::int(evaluate(self.pos));
            if stand_pat >= beta {
                return stand_pat;
            }
            if stand_pat > alpha {
                alpha = stand_pat;
            }
            best = stand_pat;
        }

        let start = self.moves.len();
        // In check, every evasion is searched so mates are seen.
        self.pos
            .generate_known_check(&mut self.moves, !in_check, Some(in_check));
        let end = self.moves.len();
        self.score_moves(start, end, 0, ply);
        let result = 'moves: {
            let mut legal = 0;
            for i in start..end {
                let m = self.pick_move(i, end);
                if !self.pos.make_move_known_check(m, in_check) {
                    continue;
                }
                legal += 1;
                let child_check = if ply > 0 {
                    self.pos.gives_check_after(m)
                } else {
                    self.pos.in_check()
                };
                let score = self
                    .quiesce_impl(beta.neg(), alpha.neg(), ply + 1, Some(child_check))
                    .neg();
                self.pos.unmake_move();
                if self.stopped {
                    break 'moves S::int(0);
                }
                if score > best {
                    best = score;
                    if score > alpha {
                        alpha = score;
                        if score >= beta {
                            break 'moves score;
                        }
                    }
                }
            }
            if in_check && legal == 0 {
                break 'moves S::int(-MATE + ply as i32);
            }
            best
        };
        self.moves.truncate(start);
        self.scores.truncate(start);
        result
    }
}

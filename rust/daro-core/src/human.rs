//! The human model of `src/lib/engines/daro/human.ts` (B1d): how Daro plays
//! below full strength.
//!
//! Six knobs per level (depth, nodes, noise, overlook, hang, opening bias,
//! plus the mate guard) are interpolated between the same anchors as in TS,
//! in `f64` with the same operations, so every profile is bit for bit the
//! TS one. `choose_human_move` draws from the seeded generator in the same
//! order as `chooseHumanMove`, searches with the `f64` search (the margin
//! `max(150, noise * 3)` is fractional) and adds the same terms in the same
//! order. The only values that can differ from V8 are the Gaussian samples
//! (`ln`, `sqrt` and `cos` of [`crate::rng::box_muller`]); `trace` records
//! them so the parity gate can show any move that differs because of them.

use crate::board::{
    file_of, move_flags, move_from, move_to, piece_color, piece_type, rank_of, Move, Position,
    BISHOP, FLAG_CAPTURE, FLAG_CASTLE, KING, KNIGHT, PAWN, QUEEN, ROOK, WHITE,
};
use crate::eval::evaluate;
use crate::rng::{box_muller, Rng};
use crate::search::{SearchLimits, Searcher, INF, MATE, MATE_BOUND};
use crate::{DARO_MAX_ELO, DARO_MIN_ELO};

/// Mate in one is always played from this level up (`MATE_GUARD_ELO`).
pub const MATE_GUARD_ELO: i32 = 500;

/// `StrengthProfile` of human.ts. `nodes` is infinite at full strength.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct StrengthProfile {
    pub elo: i32,
    pub full: bool,
    pub depth: f64,
    pub nodes: f64,
    pub noise: f64,
    pub overlook: f64,
    pub hang: f64,
    pub opening_bias: f64,
    pub mate_guard: bool,
}

/// `Anchor` of human.ts.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Anchor {
    pub elo: i32,
    pub depth: f64,
    pub nodes: f64,
    pub noise: f64,
    pub overlook: f64,
    pub hang: f64,
    pub opening_bias: f64,
}

const fn anchor(
    elo: i32,
    depth: f64,
    nodes: f64,
    noise: f64,
    overlook: f64,
    hang: f64,
    opening_bias: f64,
) -> Anchor {
    Anchor {
        elo,
        depth,
        nodes,
        noise,
        overlook,
        hang,
        opening_bias,
    }
}

/// The knob anchors of human.ts, weakest first.
#[rustfmt::skip]
pub const ANCHORS: [Anchor; 14] = [
    anchor(375, 1.0, 3_000.0, 420.0, 0.7, 1.0, 1.2),
    anchor(425, 1.0, 3_000.0, 330.0, 0.6, 1.0, 1.1),
    anchor(475, 1.0, 3_000.0, 260.0, 0.52, 1.0, 1.0),
    anchor(525, 1.0, 3_000.0, 220.0, 0.45, 1.0, 1.0),
    anchor(575, 1.0, 3_000.0, 170.0, 0.35, 1.0, 1.0),
    anchor(675, 1.2, 4_000.0, 120.0, 0.26, 0.85, 1.0),
    anchor(850, 2.0, 8_000.0, 80.0, 0.17, 0.5, 0.9),
    anchor(1000, 2.0, 10_000.0, 60.0, 0.13, 0.3, 0.9),
    anchor(1150, 2.5, 15_000.0, 45.0, 0.1, 0.15, 0.8),
    anchor(1250, 2.8, 20_000.0, 38.0, 0.08, 0.08, 0.7),
    anchor(1400, 3.15, 30_000.0, 32.0, 0.06, 0.035, 0.6),
    anchor(1550, 3.35, 36_000.0, 28.0, 0.048, 0.013, 0.5),
    anchor(1600, 3.5, 40_000.0, 25.0, 0.04, 0.0, 0.5),
    anchor(1750, 4.5, 80_000.0, 15.0, 0.02, 0.0, 0.3),
];

/// `Math.round`: halves go up (towards +infinity), unlike `f64::round`.
pub fn js_round(x: f64) -> f64 {
    if !x.is_finite() {
        return x;
    }
    let f = x.floor();
    if x - f >= 0.5 {
        f + 1.0
    } else {
        f
    }
}

/// `x >>> 0` (ToUint32).
pub fn to_uint32(x: f64) -> u32 {
    if !x.is_finite() {
        return 0;
    }
    x.trunc().rem_euclid(4_294_967_296.0) as u32
}

/// The Elo label of a request: `Math.round` of the number (0 when it is not
/// finite), clamped to [DARO_MIN_ELO, DARO_MAX_ELO].
pub fn clamp_elo(elo_in: f64) -> i32 {
    let r = js_round(if elo_in.is_finite() { elo_in } else { 0.0 });
    r.clamp(f64::from(DARO_MIN_ELO), f64::from(DARO_MAX_ELO)) as i32
}

/// `profileForElo` of human.ts.
pub fn profile_for_elo(elo_in: f64) -> StrengthProfile {
    let elo = clamp_elo(elo_in);
    if elo >= DARO_MAX_ELO {
        return StrengthProfile {
            elo,
            full: true,
            depth: 64.0,
            nodes: f64::INFINITY,
            noise: 0.0,
            overlook: 0.0,
            hang: 0.0,
            opening_bias: 0.0,
            mate_guard: true,
        };
    }
    // Between the last anchor and full strength the handicaps fade out.
    let last = ANCHORS[ANCHORS.len() - 1];
    let top = Anchor {
        elo: DARO_MAX_ELO,
        depth: last.depth + 2.0,
        nodes: last.nodes * 3.0,
        noise: 0.0,
        overlook: 0.0,
        hang: 0.0,
        opening_bias: 0.0,
    };
    let point = |i: usize| if i < ANCHORS.len() { ANCHORS[i] } else { top };
    let count = ANCHORS.len() + 1;
    let mut i = 0;
    while i < count - 2 && elo > point(i + 1).elo {
        i += 1;
    }
    let a = point(i);
    let b = point(i + 1);
    let t = (f64::from(elo - a.elo) / f64::from(b.elo - a.elo)).clamp(0.0, 1.0);
    let lerp = |x: f64, y: f64| x + (y - x) * t;
    StrengthProfile {
        elo,
        full: false,
        depth: lerp(a.depth, b.depth),
        nodes: js_round(lerp(a.nodes, b.nodes)),
        noise: lerp(a.noise, b.noise),
        overlook: lerp(a.overlook, b.overlook),
        hang: lerp(a.hang, b.hang),
        opening_bias: lerp(a.opening_bias, b.opening_bias),
        mate_guard: elo >= MATE_GUARD_ELO,
    }
}

/// `openingBonus` of human.ts: centipawns for a natural opening move, a
/// malus for an odd one, fading out between moves 8 and 12.
pub fn opening_bonus(pos: &Position, mv: Move) -> f64 {
    if pos.fullmove > 12 {
        return 0.0;
    }
    let from = move_from(mv);
    let to = move_to(mv);
    let piece = pos.board[from];
    let kind = piece_type(piece);
    let us = piece_color(piece);
    let home_rank = if us == WHITE { 0 } else { 7 };
    let rel_to = if us == WHITE {
        rank_of(to)
    } else {
        7 - rank_of(to)
    };
    let capture = move_flags(mv) & FLAG_CAPTURE != 0;
    let mut bonus: i32 = 0;

    if move_flags(mv) & FLAG_CASTLE != 0 {
        bonus += 45;
    } else if kind == KNIGHT || kind == BISHOP {
        if rank_of(from) == home_rank {
            let edge = file_of(to) == 0 || file_of(to) == 7;
            bonus += if edge { -5 } else { 30 };
        } else if !capture {
            bonus -= 15;
        }
    } else if kind == PAWN {
        let f = file_of(from);
        if f == 3 || f == 4 {
            bonus += if rel_to == 3 { 30 } else { 20 };
        } else if f == 2 {
            bonus += 8;
        } else if f == 5 {
            bonus -= 15;
        } else if !capture {
            bonus -= 10;
        }
    } else if kind == QUEEN {
        if pos.fullmove < 8 && !capture {
            bonus -= 30;
        }
    } else if kind == KING {
        bonus -= 45;
    } else if kind == ROOK {
        let rights = if us == WHITE {
            pos.castling & 3
        } else {
            pos.castling & 12
        };
        if rights != 0 && !capture {
            bonus -= 20;
        }
    }
    let fade = if pos.fullmove <= 8 {
        1.0
    } else {
        f64::from(13 - pos.fullmove) / 5.0
    };
    f64::from(bonus) * fade
}

/// `HumanChoice` of human.ts. `score` is the real search score of the chosen
/// move from the mover's view (a JS number: a fractional bound can come
/// back as a score).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct HumanChoice {
    pub mv: Move,
    pub score: f64,
    pub depth: i32,
    pub nodes: u64,
}

/// What `choose_human_move` did with one candidate, for the parity gate.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CandidateTrace {
    pub mv: Move,
    pub score: f64,
    pub judged: f64,
    /// The standard normal sample (before scaling by the noise).
    pub gaussian: f64,
    /// Index in the generator's stream of the first draw of that sample
    /// (0 is the first number the seeded generator gives).
    pub gaussian_draw: u32,
    pub value: f64,
}

/// A generator that counts its draws (for the trace).
struct Counted<'r> {
    rng: &'r mut Rng,
    draws: u32,
}

impl Counted<'_> {
    fn next(&mut self) -> f64 {
        self.draws += 1;
        self.rng.next_f64()
    }
}

/// `chooseHumanMove` of human.ts. `legal` must be non-empty and in the
/// generation order of `legal_moves`. `time_ms` is the safety cap of the
/// first search. Every candidate is appended to `trace` when given.
pub fn choose_human_move(
    searcher: &mut Searcher<'_>,
    legal: &[Move],
    profile: &StrengthProfile,
    rng: &mut Rng,
    time_ms: Option<f64>,
    mut trace: Option<&mut Vec<CandidateTrace>>,
) -> HumanChoice {
    // Mate in one is spotted at once from the guard level up.
    if profile.mate_guard {
        for &mv in legal {
            let pos = &mut *searcher.pos;
            pos.make_move(mv);
            let mate = pos.in_check() && !pos.has_legal_move();
            pos.unmake_move();
            if mate {
                return HumanChoice {
                    mv,
                    score: f64::from(MATE - 1),
                    depth: 1,
                    nodes: 0,
                };
            }
        }
    }

    let mut rng = Counted { rng, draws: 0 };
    let whole = profile.depth.floor();
    let extra = if rng.next() < profile.depth - whole {
        1.0
    } else {
        0.0
    };
    let depth = (whole + extra).max(1.0) as i32;
    let margin = 150f64.max(profile.noise * 3.0);
    let (scores, reached) = searcher.score_root_moves::<f64>(
        legal,
        depth,
        margin,
        &SearchLimits {
            depth: None,
            nodes: Some(profile.nodes),
            time_ms,
        },
    );
    let mut nodes = searcher.nodes;

    // One-ply scores for overlooked candidates that are not fully hung.
    let mut shallow: Option<Vec<(Move, f64)>> = None;
    if profile.overlook > 0.0 && profile.hang < 1.0 && reached > 1 {
        let (s, _) =
            searcher.score_root_moves::<f64>(legal, 1, f64::from(INF), &SearchLimits::default());
        nodes += searcher.nodes;
        shallow = Some(s.iter().map(|r| (r.mv, r.score)).collect());
    }

    let pos = &mut *searcher.pos;
    let noise_scale = if pos.fullmove >= 10 {
        1.0
    } else {
        0.3 + (0.7 * f64::from(pos.fullmove - 1)) / 9.0
    };

    let mut best_move = scores[0].mv;
    let mut best_score = scores[0].score;
    let mut best_value = f64::NEG_INFINITY;
    for r in &scores {
        let (mv, score) = (r.mv, r.score);
        let mut judged = score;
        // A mate on the board is noticed more easily than a quiet refutation.
        let chance = if score >= f64::from(MATE_BOUND) {
            profile.overlook / 2.0
        } else {
            profile.overlook
        };
        if chance > 0.0 && rng.next() < chance {
            let quick = match &shallow {
                Some(list) if rng.next() >= profile.hang => list
                    .iter()
                    .find(|(m, _)| *m == mv)
                    .map_or(score, |&(_, s)| s),
                _ => {
                    // No reply considered at all: how pieces get hung.
                    pos.make_move(mv);
                    let q = -f64::from(evaluate(pos));
                    pos.unmake_move();
                    q
                }
            };
            if quick > judged || judged.abs() >= f64::from(MATE_BOUND) {
                judged = quick;
            }
        }
        // `gaussian(rng)`, with the draws counted.
        let draw = rng.draws;
        let mut u = 0.0;
        while u == 0.0 {
            u = rng.next();
        }
        let g = box_muller(u, rng.next());
        let value = judged
            + g * profile.noise * noise_scale
            + opening_bonus(pos, mv) * profile.opening_bias;
        if let Some(t) = trace.as_deref_mut() {
            t.push(CandidateTrace {
                mv,
                score,
                judged,
                gaussian: g,
                gaussian_draw: draw,
                value,
            });
        }
        if value > best_value {
            best_value = value;
            best_move = mv;
            best_score = score;
        }
    }
    HumanChoice {
        mv: best_move,
        score: best_score,
        depth: reached,
        nodes,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn js_round_and_to_uint32() {
        assert_eq!(js_round(2.5), 3.0);
        assert_eq!(js_round(-2.5), -2.0);
        assert_eq!(js_round(0.499_999_999_999_999_94), 0.0);
        assert_eq!(to_uint32(-1.0), 4_294_967_295);
        assert_eq!(to_uint32(4_294_967_297.5), 1);
        assert_eq!(to_uint32(f64::NAN), 0);
    }
}

//! Static evaluation, a port of `src/lib/engines/daro/eval.ts` with
//! integer-identical results (B1b): centipawns from the side to move.
//!
//! Base: PeSTO piece values and piece-square tables (Ronald Friederich,
//! published on the Chess Programming Wiki), tapered between middlegame and
//! endgame by remaining material. On top, small hand-set terms:
//! - mobility for knights, bishops, rooks and queens
//! - doubled, isolated and passed pawns
//! - king shelter (pawns in front of a castled king) and open files near it
//! - bishop pair
//!
//! Every term is an integer sum in the same order as TS; the one division,
//! the taper, uses `Math.round` there, reproduced exactly with integers.

use crate::board::{
    file_of, occupied_squares, piece_color, piece_type, rank_of, Position, BISHOP, KING, KNIGHT,
    KNIGHT_OFFSETS, PAWN, ROOK, WHITE,
};

/// Indexed by piece type (0 unused, then P N B R Q K).
pub const MG_VALUE: [i32; 7] = [0, 82, 337, 365, 477, 1025, 0];
pub const EG_VALUE: [i32; 7] = [0, 94, 281, 297, 512, 936, 0];
const PHASE_INC: [i32; 8] = [0, 0, 1, 1, 2, 4, 0, 0];
const MAX_PHASE: i32 = 24;

// PeSTO tables, written from White's point of view with a8 first.
#[rustfmt::skip]
const MG_PAWN: [i32; 64] = [
       0,    0,    0,    0,    0,    0,    0,    0,
      98,  134,   61,   95,   68,  126,   34,  -11,
      -6,    7,   26,   31,   65,   56,   25,  -20,
     -14,   13,    6,   21,   23,   12,   17,  -23,
     -27,   -2,   -5,   12,   17,    6,   10,  -25,
     -26,   -4,   -4,  -10,    3,    3,   33,  -12,
     -35,   -1,  -20,  -23,  -15,   24,   38,  -22,
       0,    0,    0,    0,    0,    0,    0,    0,
];
#[rustfmt::skip]
const EG_PAWN: [i32; 64] = [
       0,    0,    0,    0,    0,    0,    0,    0,
     178,  173,  158,  134,  147,  132,  165,  187,
      94,  100,   85,   67,   56,   53,   82,   84,
      32,   24,   13,    5,   -2,    4,   17,   17,
      13,    9,   -3,   -7,   -7,   -8,    3,   -1,
       4,    7,   -6,    1,    0,   -5,   -1,   -8,
      13,    8,    8,   10,   13,    0,    2,   -7,
       0,    0,    0,    0,    0,    0,    0,    0,
];
#[rustfmt::skip]
const MG_KNIGHT: [i32; 64] = [
    -167,  -89,  -34,  -49,   61,  -97,  -15, -107,
     -73,  -41,   72,   36,   23,   62,    7,  -17,
     -47,   60,   37,   65,   84,  129,   73,   44,
      -9,   17,   19,   53,   37,   69,   18,   22,
     -13,    4,   16,   13,   28,   19,   21,   -8,
     -23,   -9,   12,   10,   19,   17,   25,  -16,
     -29,  -53,  -12,   -3,   -1,   18,  -14,  -19,
    -105,  -21,  -58,  -33,  -17,  -28,  -19,  -23,
];
#[rustfmt::skip]
const EG_KNIGHT: [i32; 64] = [
     -58,  -38,  -13,  -28,  -31,  -27,  -63,  -99,
     -25,   -8,  -25,   -2,   -9,  -25,  -24,  -52,
     -24,  -20,   10,    9,   -1,   -9,  -19,  -41,
     -17,    3,   22,   22,   22,   11,    8,  -18,
     -18,   -6,   16,   25,   16,   17,    4,  -18,
     -23,   -3,   -1,   15,   10,   -3,  -20,  -22,
     -42,  -20,  -10,   -5,   -2,  -20,  -23,  -44,
     -29,  -51,  -23,  -15,  -22,  -18,  -50,  -64,
];
#[rustfmt::skip]
const MG_BISHOP: [i32; 64] = [
     -29,    4,  -82,  -37,  -25,  -42,    7,   -8,
     -26,   16,  -18,  -13,   30,   59,   18,  -47,
     -16,   37,   43,   40,   35,   50,   37,   -2,
      -4,    5,   19,   50,   37,   37,    7,   -2,
      -6,   13,   13,   26,   34,   12,   10,    4,
       0,   15,   15,   15,   14,   27,   18,   10,
       4,   15,   16,    0,    7,   21,   33,    1,
     -33,   -3,  -14,  -21,  -13,  -12,  -39,  -21,
];
#[rustfmt::skip]
const EG_BISHOP: [i32; 64] = [
     -14,  -21,  -11,   -8,   -7,   -9,  -17,  -24,
      -8,   -4,    7,  -12,   -3,  -13,   -4,  -14,
       2,   -8,    0,   -1,   -2,    6,    0,    4,
      -3,    9,   12,    9,   14,   10,    3,    2,
      -6,    3,   13,   19,    7,   10,   -3,   -9,
     -12,   -3,    8,   10,   13,    3,   -7,  -15,
     -14,  -18,   -7,   -1,    4,   -9,  -15,  -27,
     -23,   -9,  -23,   -5,   -9,  -16,   -5,  -17,
];
#[rustfmt::skip]
const MG_ROOK: [i32; 64] = [
      32,   42,   32,   51,   63,    9,   31,   43,
      27,   32,   58,   62,   80,   67,   26,   44,
      -5,   19,   26,   36,   17,   45,   61,   16,
     -24,  -11,    7,   26,   24,   35,   -8,  -20,
     -36,  -26,  -12,   -1,    9,   -7,    6,  -23,
     -45,  -25,  -16,  -17,    3,    0,   -5,  -33,
     -44,  -16,  -20,   -9,   -1,   11,   -6,  -71,
     -19,  -13,    1,   17,   16,    7,  -37,  -26,
];
#[rustfmt::skip]
const EG_ROOK: [i32; 64] = [
      13,   10,   18,   15,   12,   12,    8,    5,
      11,   13,   13,   11,   -3,    3,    8,    3,
       7,    7,    7,    5,    4,   -3,   -5,   -3,
       4,    3,   13,    1,    2,    1,   -1,    2,
       3,    5,    8,    4,   -5,   -6,   -8,  -11,
      -4,    0,   -5,   -1,   -7,  -12,   -8,  -16,
      -6,   -6,    0,    2,   -9,   -9,  -11,   -3,
      -9,    2,    3,   -1,   -5,  -13,    4,  -20,
];
#[rustfmt::skip]
const MG_QUEEN: [i32; 64] = [
     -28,    0,   29,   12,   59,   44,   43,   45,
     -24,  -39,   -5,    1,  -16,   57,   28,   54,
     -13,  -17,    7,    8,   29,   56,   47,   57,
     -27,  -27,  -16,  -16,   -1,   17,   -2,    1,
      -9,  -26,   -9,  -10,   -2,   -4,    3,   -3,
     -14,    2,  -11,   -2,   -5,    2,   14,    5,
     -35,   -8,   11,    2,    8,   15,   -3,    1,
      -1,  -18,   -9,   10,  -15,  -25,  -31,  -50,
];
#[rustfmt::skip]
const EG_QUEEN: [i32; 64] = [
      -9,   22,   22,   27,   27,   19,   10,   20,
     -17,   20,   32,   41,   58,   25,   30,    0,
     -20,    6,    9,   49,   47,   35,   19,    9,
       3,   22,   24,   45,   57,   40,   57,   36,
     -18,   28,   19,   47,   31,   34,   39,   23,
     -16,  -27,   15,    6,    9,   17,   10,    5,
     -22,  -23,  -30,  -16,  -16,  -23,  -36,  -32,
     -33,  -28,  -22,  -43,   -5,  -32,  -20,  -41,
];
#[rustfmt::skip]
const MG_KING: [i32; 64] = [
     -65,   23,   16,  -15,  -56,  -34,    2,   13,
      29,   -1,  -20,   -7,   -8,   -4,  -38,  -29,
      -9,   24,    2,  -16,  -20,    6,   22,  -22,
     -17,  -20,  -12,  -27,  -30,  -25,  -14,  -36,
     -49,   -1,  -27,  -39,  -46,  -44,  -33,  -51,
     -14,  -14,  -22,  -46,  -44,  -30,  -15,  -27,
       1,    7,   -8,  -64,  -43,  -16,    9,    8,
     -15,   36,   12,  -54,    8,  -28,   24,   14,
];
#[rustfmt::skip]
const EG_KING: [i32; 64] = [
     -74,  -35,  -18,  -18,  -11,   15,    4,  -17,
     -12,   17,   14,   17,   17,   38,   23,   11,
      10,   17,   23,   15,   20,   45,   44,   13,
      -8,   22,   24,   27,   26,   33,   26,    3,
     -18,   -4,   21,   24,   27,   23,    9,  -11,
     -19,   -3,   11,   21,   23,   16,    7,   -9,
     -27,  -11,    4,   13,   14,    4,   -5,  -17,
     -53,  -34,  -21,  -11,  -28,  -14,  -24,  -43,
];

const MG_TABLES: [&[i32; 64]; 7] = [
    &[0; 64], &MG_PAWN, &MG_KNIGHT, &MG_BISHOP, &MG_ROOK, &MG_QUEEN, &MG_KING,
];
const EG_TABLES: [&[i32; 64]; 7] = [
    &[0; 64], &EG_PAWN, &EG_KNIGHT, &EG_BISHOP, &EG_ROOK, &EG_QUEEN, &EG_KING,
];

/// Value plus table per piece code and 0x88 square, for one phase
/// (`MG_PST`/`EG_PST` in TS).
const fn build_pst(values: &[i32; 7], tables: &[&[i32; 64]; 7]) -> [i32; 16 * 128] {
    let mut pst = [0i32; 16 * 128];
    let mut kind = PAWN as usize;
    while kind <= KING as usize {
        let mut rank = 0;
        while rank < 8 {
            let mut file = 0;
            while file < 8 {
                let sq = rank * 16 + file;
                let white_index = (7 - rank) * 8 + file;
                let black_index = rank * 8 + file;
                pst[kind * 128 + sq] = values[kind] + tables[kind][white_index];
                pst[(8 | kind) * 128 + sq] = values[kind] + tables[kind][black_index];
                file += 1;
            }
            rank += 1;
        }
        kind += 1;
    }
    pst
}

static MG_PST: [i32; 16 * 128] = build_pst(&MG_VALUE, &MG_TABLES);
static EG_PST: [i32; 16 * 128] = build_pst(&EG_VALUE, &EG_TABLES);

// Mobility weight per piece type, per reachable square, centred on a typical
// count so a normal position scores near zero.
const MOB_MG: [i32; 7] = [0, 0, 4, 4, 2, 1, 0];
const MOB_EG: [i32; 7] = [0, 0, 4, 4, 4, 2, 0];
const MOB_CENTER: [i32; 7] = [0, 0, 4, 6, 6, 12, 0];

const DOUBLED_MG: i32 = -10;
const DOUBLED_EG: i32 = -20;
const ISOLATED_MG: i32 = -10;
const ISOLATED_EG: i32 = -12;
/// Passed pawn bonus by relative rank (0 = own back rank).
const PASSED_MG: [i32; 8] = [0, 5, 8, 14, 25, 45, 70, 0];
const PASSED_EG: [i32; 8] = [0, 10, 15, 25, 45, 75, 120, 0];
const BISHOP_PAIR_MG: i32 = 30;
const BISHOP_PAIR_EG: i32 = 50;
const SHELTER_PAWN: i32 = 12;
const OPEN_FILE_NEAR_KING: i32 = -15;

// ---- bitboards ----------------------------------------------------------------
//
// The evaluation reads the board through 64-bit sets of squares (bit
// rank * 8 + file): mobility and pawn structure become a few mask operations.
// Every term is the same integer as the square-by-square loops of eval.ts
// (see the comments), and the terms are summed, so the order of the work does
// not matter.

/// 0x88 square to its bit index.
#[inline(always)]
const fn bit_index(sq: usize) -> usize {
    (sq + (sq & 7)) >> 1
}

const fn file_mask(file: usize) -> u64 {
    0x0101_0101_0101_0101u64 << file
}

/// Squares reached from each square by the 0x88 `offsets`, as bitboards.
const fn leaper_table(offsets: &[isize; 8]) -> [u64; 64] {
    let mut t = [0u64; 64];
    let mut s = 0;
    while s < 64 {
        let sq = ((s / 8) * 16 + s % 8) as isize;
        let mut i = 0;
        while i < 8 {
            let to = sq + offsets[i];
            if to >= 0 && to & 0x88 == 0 {
                t[s] |= 1u64 << bit_index(to as usize);
            }
            i += 1;
        }
        s += 1;
    }
    t
}

/// Ray directions: the first four grow the bit index (first blocker = lowest
/// bit), the last four shrink it (first blocker = highest bit).
const RAY_DIRS: [isize; 8] = [16, 1, 17, 15, -16, -1, -17, -15];

/// Squares from each square along each ray, to the board edge.
const RAYS: [[u64; 64]; 8] = {
    let mut t = [[0u64; 64]; 8];
    let mut d = 0;
    while d < 8 {
        let mut s = 0;
        while s < 64 {
            let mut sq = ((s / 8) * 16 + s % 8) as isize + RAY_DIRS[d];
            while sq >= 0 && sq & 0x88 == 0 {
                t[d][s] |= 1u64 << bit_index(sq as usize);
                sq += RAY_DIRS[d];
            }
            s += 1;
        }
        d += 1;
    }
    t
};

const KNIGHT_ATTACKS: [u64; 64] = leaper_table(&KNIGHT_OFFSETS);

/// For a pawn of each colour on each square: the squares strictly ahead of
/// it on its own and the adjacent files (any enemy pawn there stops it from
/// being passed), and those on its own file only (an own pawn there makes it
/// the rear pawn of a doubled pair).
const fn pawn_spans(adjacent: bool) -> [[u64; 64]; 2] {
    let mut t = [[0u64; 64]; 2];
    let mut s = 0;
    while s < 64 {
        let rank = s / 8;
        let file = s % 8;
        let mut files = file_mask(file);
        if adjacent && file > 0 {
            files |= file_mask(file - 1);
        }
        if adjacent && file < 7 {
            files |= file_mask(file + 1);
        }
        let mut r = 0;
        while r < 8 {
            let row = 0xffu64 << (r * 8);
            if r > rank {
                t[0][s] |= files & row;
            }
            if r < rank {
                t[1][s] |= files & row;
            }
            r += 1;
        }
        s += 1;
    }
    t
}
const PASSED_SPAN: [[u64; 64]; 2] = pawn_spans(true);
const FRONT_FILE: [[u64; 64]; 2] = pawn_spans(false);

const ADJACENT_FILES: [u64; 8] = {
    let mut t = [0u64; 8];
    let mut f = 0;
    while f < 8 {
        if f > 0 {
            t[f] |= file_mask(f - 1);
        }
        if f < 7 {
            t[f] |= file_mask(f + 1);
        }
        f += 1;
    }
    t
};

/// Squares a slider on bit `s` reaches along ray `d`, up to and including
/// the first occupied square.
#[inline(always)]
fn ray_attacks(occupied: u64, s: usize, d: usize) -> u64 {
    let ray = RAYS[d][s];
    let blockers = ray & occupied;
    if blockers == 0 {
        return ray;
    }
    let first = if d < 4 {
        blockers.trailing_zeros()
    } else {
        63 - blockers.leading_zeros()
    };
    ray ^ RAYS[d][first as usize & 63]
}

/// Static evaluation in centipawns from the side to move (`evaluate`).
pub fn evaluate(pos: &Position) -> i32 {
    let b = &pos.board;
    let mut mg = 0i32;
    let mut eg = 0i32;
    let mut phase = 0i32;
    let mut bishops = [0i32; 2];
    let mut occupied_by = [0u64; 2];
    let mut pawns = [0u64; 2];
    // Knights, bishops, rooks and queens: (bit index, piece) for mobility.
    let mut pieces = [(0usize, 0u8); 64];
    let mut piece_count = 0;

    // Material and tables, and the sets of squares.
    let mut list = [0u8; 64];
    let n = occupied_squares(b, &mut list);
    for &sq in &list[..n] {
        let sq = usize::from(sq);
        let p = b[sq];
        let kind = piece_type(p);
        let color = piece_color(p) as usize & 1;
        let sign = if color == WHITE as usize { 1 } else { -1 };
        let i = (p as usize * 128 + sq) & (16 * 128 - 1);
        mg += sign * MG_PST[i];
        eg += sign * EG_PST[i];
        phase += PHASE_INC[kind as usize];
        let s = bit_index(sq);
        occupied_by[color] |= 1u64 << s;
        if kind == PAWN {
            pawns[color] |= 1u64 << s;
        } else if kind != KING && kind != 0 {
            if kind == BISHOP {
                bishops[color] += 1;
            }
            pieces[piece_count & 63] = (s, p);
            piece_count += 1;
        }
    }
    let occupied = occupied_by[0] | occupied_by[1];

    // Mobility: squares reached that are empty or hold an enemy piece (the
    // first piece of each ray stops it).
    for &(s, p) in &pieces[..piece_count] {
        let kind = piece_type(p);
        let color = piece_color(p) as usize & 1;
        let sign = if color == WHITE as usize { 1 } else { -1 };
        let k = kind as usize;
        let attacks = match kind {
            KNIGHT => KNIGHT_ATTACKS[s],
            BISHOP => {
                ray_attacks(occupied, s, 2)
                    | ray_attacks(occupied, s, 3)
                    | ray_attacks(occupied, s, 6)
                    | ray_attacks(occupied, s, 7)
            }
            ROOK => {
                ray_attacks(occupied, s, 0)
                    | ray_attacks(occupied, s, 1)
                    | ray_attacks(occupied, s, 4)
                    | ray_attacks(occupied, s, 5)
            }
            _ => {
                let mut a = 0;
                let mut d = 0;
                while d < 8 {
                    a |= ray_attacks(occupied, s, d);
                    d += 1;
                }
                a
            }
        };
        let count = (attacks & !occupied_by[color]).count_ones() as i32;
        mg += sign * MOB_MG[k] * (count - MOB_CENTER[k]);
        eg += sign * MOB_EG[k] * (count - MOB_CENTER[k]);
    }

    // Pawn structure.
    for color in 0..2usize {
        let sign = if color == WHITE as usize { 1 } else { -1 };
        let own = pawns[color];
        let enemy = pawns[color ^ 1];
        let mut set = own;
        while set != 0 {
            let s = set.trailing_zeros() as usize & 63;
            set &= set - 1;
            // Isolated: no own pawn on an adjacent file.
            if own & ADJACENT_FILES[s & 7] == 0 {
                mg += sign * ISOLATED_MG;
                eg += sign * ISOLATED_EG;
            }
            // Passed: no enemy pawn strictly ahead on this or an adjacent
            // file (eval.ts: 7 - least advanced enemy rank <= ours); only the
            // front pawn of a doubled pair counts.
            if enemy & PASSED_SPAN[color][s] == 0 && own & FRONT_FILE[color][s] == 0 {
                let rank = s >> 3;
                let rel = if color == WHITE as usize {
                    rank
                } else {
                    7 - rank
                };
                mg += sign * PASSED_MG[rel];
                eg += sign * PASSED_EG[rel];
            }
        }
        // Doubled pawns: every pawn beyond the first on a file.
        for f in 0..8 {
            let extra = (own & file_mask(f)).count_ones() as i32 - 1;
            if extra > 0 {
                mg += sign * DOUBLED_MG * extra;
                eg += sign * DOUBLED_EG * extra;
            }
        }
        // Bishop pair.
        if bishops[color] >= 2 {
            mg += sign * BISHOP_PAIR_MG;
            eg += sign * BISHOP_PAIR_EG;
        }
    }

    // King safety (middlegame only): pawn shelter and open files near the king.
    for (c, &ksq) in pos.kings.iter().enumerate() {
        let sign = if c == WHITE as usize { 1 } else { -1 };
        let kf = file_of(ksq) as isize;
        if relative_rank(ksq, c) > 1 {
            continue;
        }
        let mut safety = 0;
        let up: isize = if c == WHITE as usize { 16 } else { -16 };
        let own_pawn = ((c as u8) << 3) | PAWN;
        for df in -1isize..=1 {
            let f = kf + df;
            if !(0..=7).contains(&f) {
                continue;
            }
            let s1 = ksq as isize + df + up;
            let s2 = s1 + up;
            if s1 >= 0 && s1 & 0x88 == 0 && b[s1 as usize & 127] == own_pawn {
                safety += SHELTER_PAWN;
            } else if s2 >= 0 && s2 & 0x88 == 0 && b[s2 as usize & 127] == own_pawn {
                safety += SHELTER_PAWN / 2;
            }
            if pawns[c & 1] & file_mask(f as usize) == 0 {
                safety += OPEN_FILE_NEAR_KING;
            }
        }
        mg += sign * safety;
    }

    if phase > MAX_PHASE {
        phase = MAX_PHASE;
    }
    let score = js_round_div(mg * phase + eg * (MAX_PHASE - phase), MAX_PHASE);
    if pos.side == WHITE {
        score
    } else {
        -score
    }
}

/// Rank from the point of view of `color` (0 = its back rank).
#[inline]
fn relative_rank(sq: usize, color: usize) -> i32 {
    if color == WHITE as usize {
        rank_of(sq) as i32
    } else {
        7 - rank_of(sq) as i32
    }
}

/// `Math.round(n / d)` for integers and `d > 0`: halves round up (towards
/// positive infinity), as in JS. Exact: `n / d` is never within float error
/// of a half unless it is one.
#[inline]
pub fn js_round_div(n: i32, d: i32) -> i32 {
    (2 * n + d).div_euclid(2 * d)
}

/// Material only, from White's point of view, used by the human model
/// (`materialBalance`).
pub fn material_balance(pos: &Position) -> i32 {
    let mut total = 0;
    for sq in 0..128usize {
        if sq & 0x88 != 0 {
            continue;
        }
        let p = pos.board[sq];
        if p == 0 {
            continue;
        }
        let v = MG_VALUE[piece_type(p) as usize];
        total += if piece_color(p) == WHITE { v } else { -v };
    }
    total
}

/// Remaining material on the 0 to 24 phase scale (`gamePhase`).
pub fn game_phase(pos: &Position) -> i32 {
    let mut phase = 0;
    for sq in 0..128usize {
        if sq & 0x88 != 0 {
            continue;
        }
        phase += PHASE_INC[piece_type(pos.board[sq]) as usize];
    }
    phase.min(MAX_PHASE)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rounds_like_math_round() {
        for n in -100..100 {
            let expected = (f64::from(n) / 24.0 + 0.5).floor() as i32;
            assert_eq!(js_round_div(n, 24), expected, "{n}");
        }
        assert_eq!(js_round_div(-12, 24), 0);
        assert_eq!(js_round_div(12, 24), 1);
    }
}

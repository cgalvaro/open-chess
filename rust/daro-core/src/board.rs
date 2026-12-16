//! Board representation, move generation and game rules, a port of
//! `src/lib/engines/daro/board.ts` with identical behaviour (B1a):
//!
//! - 0x88 mailbox: square = rank * 16 + file, a1 = 0, h8 = 119; off-board
//!   squares satisfy `sq & 0x88 != 0`.
//! - Pieces: type in the low 3 bits, colour in bit 3.
//! - Moves packed into one integer: from | to << 7 | promo << 14 | flags << 17.
//! - Zobrist keys in two 32-bit halves (`hash_lo` indexes the transposition
//!   table, `hash_hi` verifies), drawn from the same mulberry32 stream as the
//!   TS tables (seed `0x5eed_da70`, same draw order), so every key is equal.
//! - Hash history for repetition, the fifty-move rule, insufficient material,
//!   game status and null moves, as in TS.
//! - Pseudo-legal moves come out in the same order as `generate()` in TS, so
//!   legal move lists, perft and later the search see moves in the same order.
//!
//! Where the TS code depends on JS number quirks for malformed input, this
//! port documents the difference instead of copying it: FEN move counters are
//! read as integers (TS keeps "1.5" as a float), and an en passant field of
//! one character is "no square" (TS stores NaN, which an undo turns into a1).
//! Neither comes from chess.js or the app.

use crate::rng::mulberry32_step;
use std::fmt;

pub const WHITE: u8 = 0;
pub const BLACK: u8 = 1;

pub const PAWN: u8 = 1;
pub const KNIGHT: u8 = 2;
pub const BISHOP: u8 = 3;
pub const ROOK: u8 = 4;
pub const QUEEN: u8 = 5;
pub const KING: u8 = 6;

pub const EMPTY: u8 = 0;

pub const FLAG_CAPTURE: u32 = 1;
pub const FLAG_DOUBLE: u32 = 2;
pub const FLAG_EP: u32 = 4;
pub const FLAG_CASTLE: u32 = 8;

pub const CASTLE_WK: u8 = 1;
pub const CASTLE_WQ: u8 = 2;
pub const CASTLE_BK: u8 = 4;
pub const CASTLE_BQ: u8 = 8;

pub const START_FEN: &str = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/// A packed move, as in the TS engine.
pub type Move = u32;

#[inline]
pub const fn make_piece(color: u8, kind: u8) -> u8 {
    (color << 3) | kind
}
#[inline]
pub const fn piece_type(piece: u8) -> u8 {
    piece & 7
}
#[inline]
pub const fn piece_color(piece: u8) -> u8 {
    piece >> 3
}

#[inline]
pub const fn encode_move(from: usize, to: usize, promo: u8, flags: u32) -> Move {
    (from as u32) | ((to as u32) << 7) | ((promo as u32) << 14) | (flags << 17)
}
#[inline]
pub const fn move_from(m: Move) -> usize {
    (m & 127) as usize
}
#[inline]
pub const fn move_to(m: Move) -> usize {
    ((m >> 7) & 127) as usize
}
#[inline]
pub const fn move_promo(m: Move) -> u8 {
    ((m >> 14) & 7) as u8
}
#[inline]
pub const fn move_flags(m: Move) -> u32 {
    m >> 17
}

#[inline]
pub const fn rank_of(sq: usize) -> usize {
    sq >> 4
}
#[inline]
pub const fn file_of(sq: usize) -> usize {
    sq & 7
}
/// On the board: not negative and no 0x88 bit (for the small offsets used
/// here this is the same test as `!(sq & 0x88)` on JS numbers).
#[inline]
pub const fn on_board(sq: isize) -> bool {
    sq >= 0 && (sq & 0x88) == 0
}

pub fn square_name(sq: usize) -> String {
    let file = (b'a' + file_of(sq) as u8) as char;
    let rank = (b'1' + rank_of(sq) as u8) as char;
    format!("{file}{rank}")
}

/// Parses "e4" into a 0x88 square. Like `parseSquare` in TS, only the first
/// two UTF-16 units are read ("e3x" is e3).
pub fn parse_square(name: &str) -> Option<usize> {
    let units: Vec<u16> = name.encode_utf16().take(2).collect();
    parse_square_units(&units)
}

fn parse_square_units(units: &[u16]) -> Option<usize> {
    if units.len() < 2 {
        return None;
    }
    let file = i32::from(units[0]) - 97;
    let rank = i32::from(units[1]) - 49;
    if !(0..=7).contains(&file) || !(0..=7).contains(&rank) {
        return None;
    }
    Some(rank as usize * 16 + file as usize)
}

const PROMO_CHARS: [&str; 6] = ["", "", "n", "b", "r", "q"];

pub fn move_to_uci(m: Move) -> String {
    let promo = move_promo(m) as usize;
    format!(
        "{}{}{}",
        square_name(move_from(m)),
        square_name(move_to(m)),
        PROMO_CHARS.get(promo).copied().unwrap_or("")
    )
}

pub const KNIGHT_OFFSETS: [isize; 8] = [33, 31, 18, 14, -14, -18, -31, -33];
pub const KING_OFFSETS: [isize; 8] = [1, -1, 16, -16, 15, 17, -15, -17];
pub const BISHOP_DIRS: [isize; 4] = [15, 17, -15, -17];
pub const ROOK_DIRS: [isize; 4] = [1, -1, 16, -16];
/// Bishop directions then rook directions: the queen's order in TS.
const QUEEN_DIRS: [isize; 8] = [15, 17, -15, -17, 1, -1, 16, -16];

/// For a 0x88 difference `from - king`, the unit step from the king towards
/// `from` when both lie on one rank, file or diagonal, else 0.
const LINE_STEP: [isize; 239] = {
    let mut t = [0isize; 239];
    let mut i = 0;
    while i < 8 {
        let d = QUEEN_DIRS[i];
        let mut k = 1;
        while k < 8 {
            t[(d * k + 119) as usize] = d;
            k += 1;
        }
        i += 1;
    }
    t
};

/// 0x88 differences `target - from` from which a knight or a king attacks.
const KNIGHT_DELTA: [bool; 239] = delta_table(&KNIGHT_OFFSETS);
const KING_DELTA: [bool; 239] = delta_table(&KING_OFFSETS);

const fn delta_table(offsets: &[isize; 8]) -> [bool; 239] {
    let mut t = [false; 239];
    let mut i = 0;
    while i < 8 {
        t[(offsets[i] + 119) as usize] = true;
        i += 1;
    }
    t
}

/// The occupied squares of `board` in ascending order, written to `out`;
/// returns how many. Reads one 8-byte word per rank, so empty squares cost
/// nothing.
#[inline(always)]
pub fn occupied_squares(board: &[u8; 128], out: &mut [u8; 64]) -> usize {
    let mut n = 0;
    for rank in 0..8 {
        let base = rank * 16;
        let mut bytes = [0u8; 8];
        bytes.copy_from_slice(&board[base..base + 8]);
        let mut word = u64::from_le_bytes(bytes);
        while word != 0 {
            let byte = (word.trailing_zeros() / 8) as usize;
            out[n & 63] = (base + byte) as u8;
            n += 1;
            word &= !(0xffu64 << (byte * 8));
        }
    }
    n
}

/// Castling rights kept when a piece moves from or to a square.
const CASTLE_MASK: [u8; 128] = {
    let mut m = [15u8; 128];
    m[0] = 15 & !CASTLE_WQ;
    m[4] = 15 & !(CASTLE_WK | CASTLE_WQ);
    m[7] = 15 & !CASTLE_WK;
    m[112] = 15 & !CASTLE_BQ;
    m[116] = 15 & !(CASTLE_BK | CASTLE_BQ);
    m[119] = 15 & !CASTLE_BK;
    m
};

/// Zobrist keys, split into two 32-bit halves, as `Z_*` in board.ts.
pub struct Zobrist {
    pub piece_lo: [i32; 16 * 128],
    pub piece_hi: [i32; 16 * 128],
    pub castle_lo: [i32; 16],
    pub castle_hi: [i32; 16],
    pub ep_lo: [i32; 8],
    pub ep_hi: [i32; 8],
    pub side_lo: i32,
    pub side_hi: i32,
}

/// Seed of the Zobrist stream (`createRng(0x5eed_da70)` in board.ts).
pub const ZOBRIST_SEED: u32 = 0x5eed_da70;

/// The TS tables are filled in this order: for each piece-square index a low
/// then a high key, then the 16 castling pairs, the 8 en passant pairs and
/// the side pair. `rand32()` there is the raw mulberry32 output as an int32.
const fn build_zobrist() -> Zobrist {
    let mut z = Zobrist {
        piece_lo: [0; 16 * 128],
        piece_hi: [0; 16 * 128],
        castle_lo: [0; 16],
        castle_hi: [0; 16],
        ep_lo: [0; 8],
        ep_hi: [0; 8],
        side_lo: 0,
        side_hi: 0,
    };
    let mut state = ZOBRIST_SEED;
    let mut i = 0;
    while i < 16 * 128 {
        let (s, lo) = mulberry32_step(state);
        let (s, hi) = mulberry32_step(s);
        state = s;
        z.piece_lo[i] = lo as i32;
        z.piece_hi[i] = hi as i32;
        i += 1;
    }
    i = 0;
    while i < 16 {
        let (s, lo) = mulberry32_step(state);
        let (s, hi) = mulberry32_step(s);
        state = s;
        z.castle_lo[i] = lo as i32;
        z.castle_hi[i] = hi as i32;
        i += 1;
    }
    i = 0;
    while i < 8 {
        let (s, lo) = mulberry32_step(state);
        let (s, hi) = mulberry32_step(s);
        state = s;
        z.ep_lo[i] = lo as i32;
        z.ep_hi[i] = hi as i32;
        i += 1;
    }
    let (s, lo) = mulberry32_step(state);
    let (_, hi) = mulberry32_step(s);
    z.side_lo = lo as i32;
    z.side_hi = hi as i32;
    z
}

pub static ZOBRIST: Zobrist = build_zobrist();

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FenError(pub String);

impl fmt::Display for FenError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Invalid FEN: {}", self.0)
    }
}

impl std::error::Error for FenError {}

/// One undo entry, the `u*` arrays of board.ts. `halfmove` is an i16 because
/// TS keeps it in an `Int16Array` (a counter above 32767 wraps on unmake there
/// and here alike).
#[derive(Clone, Copy, Debug)]
struct Undo {
    mv: Move,
    captured: u8,
    castling: u8,
    ep: Option<usize>,
    halfmove: i16,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum GameStatus {
    Ongoing,
    Checkmate,
    Stalemate,
    Insufficient,
    Threefold,
    Fifty,
}

impl GameStatus {
    /// The `GameStatus` string of board.ts.
    pub const fn as_str(self) -> &'static str {
        match self {
            GameStatus::Ongoing => "ongoing",
            GameStatus::Checkmate => "checkmate",
            GameStatus::Stalemate => "stalemate",
            GameStatus::Insufficient => "insufficient",
            GameStatus::Threefold => "threefold",
            GameStatus::Fifty => "fifty",
        }
    }
}

#[derive(Clone, Debug)]
pub struct Position {
    pub board: [u8; 128],
    pub side: u8,
    pub castling: u8,
    pub ep: Option<usize>,
    pub halfmove: i32,
    pub fullmove: i32,
    pub kings: [usize; 2],
    pub hash_lo: i32,
    pub hash_hi: i32,
    undo: Vec<Undo>,
    /// Hash of every position reached, current position last
    /// (`histLo`/`histHi` in TS): always `ply() + 1` entries.
    hist: Vec<(i32, i32)>,
}

/// JS `\s` and `String.prototype.trim` whitespace.
const fn is_js_space(c: char) -> bool {
    matches!(
        c,
        '\t' | '\n' | '\u{0b}' | '\u{0c}' | '\r' | ' ' | '\u{a0}' | '\u{1680}' | '\u{2000}'
            ..='\u{200a}'
                | '\u{2028}'
                | '\u{2029}'
                | '\u{202f}'
                | '\u{205f}'
                | '\u{3000}'
                | '\u{feff}'
    )
}

/// `Number(text) || fallback` for a FEN move counter, for the integer forms
/// JS accepts: optional sign, decimal digits, an optional `.0…` fraction and
/// exponent (`1e2` is 100), and `0x`/`0o`/`0b` literals. Anything JS would
/// read as NaN or 0 gives `fallback`; non-integers are truncated (see the
/// module comment).
fn js_counter(text: Option<&str>, fallback: i32) -> i32 {
    let Some(text) = text else {
        return fallback;
    };
    let lower = text.to_ascii_lowercase();
    let radix = [("0x", 16), ("0o", 8), ("0b", 2)]
        .iter()
        .find(|(p, _)| lower.starts_with(p));
    let value = if let Some(&(prefix, radix)) = radix {
        let digits = &lower[prefix.len()..];
        if digits.is_empty() {
            None
        } else {
            i64::from_str_radix(digits, radix).ok().map(|v| v as f64)
        }
    } else if lower.is_empty()
        || !lower
            .bytes()
            .all(|b| b.is_ascii_digit() || matches!(b, b'+' | b'-' | b'.' | b'e'))
    {
        None
    } else {
        lower.parse::<f64>().ok()
    };
    match value {
        Some(v) if v.is_finite() && v != 0.0 => {
            v.trunc().clamp(i32::MIN as f64, i32::MAX as f64) as i32
        }
        _ => fallback,
    }
}

impl Position {
    pub fn start() -> Position {
        Position::from_fen(START_FEN).expect("start FEN is valid")
    }

    pub fn from_fen(fen: &str) -> Result<Position, FenError> {
        let err = || FenError(fen.to_string());
        let parts: Vec<&str> = fen
            .trim_matches(is_js_space)
            .split(is_js_space)
            .filter(|s| !s.is_empty())
            .collect();
        if parts.len() < 4 {
            return Err(err());
        }
        let mut board = [EMPTY; 128];
        let mut kings: [Option<usize>; 2] = [None, None];
        let rows: Vec<&str> = parts[0].split('/').collect();
        if rows.len() != 8 {
            return Err(err());
        }
        for (r, row) in rows.iter().enumerate() {
            let rank = 7 - r;
            let mut file = 0usize;
            for ch in row.chars() {
                if ('1'..='8').contains(&ch) {
                    file += ch as usize - '0' as usize;
                    continue;
                }
                // `"pnbrqk".indexOf(ch.toLowerCase())`: the lower case form
                // must be exactly one of these letters (the Kelvin sign is a
                // "k" for JS and for Rust alike).
                let lower: String = ch.to_lowercase().collect();
                let kind = match lower.as_str() {
                    "p" => PAWN,
                    "n" => KNIGHT,
                    "b" => BISHOP,
                    "r" => ROOK,
                    "q" => QUEEN,
                    "k" => KING,
                    _ => return Err(err()),
                };
                if file > 7 {
                    return Err(err());
                }
                let mut buf = [0u8; 4];
                let color = if *lower == *ch.encode_utf8(&mut buf) {
                    BLACK
                } else {
                    WHITE
                };
                let sq = rank * 16 + file;
                board[sq] = make_piece(color, kind);
                if kind == KING {
                    kings[color as usize] = Some(sq);
                }
                file += 1;
            }
            if file != 8 {
                return Err(err());
            }
        }
        let (Some(wk), Some(bk)) = (kings[0], kings[1]) else {
            return Err(FenError(format!("{fen} (missing king)")));
        };
        let side = match parts[1] {
            "w" => WHITE,
            "b" => BLACK,
            _ => return Err(err()),
        };
        let mut castling = 0u8;
        if parts[2] != "-" {
            for ch in parts[2].chars() {
                castling |= match ch {
                    'K' => CASTLE_WK,
                    'Q' => CASTLE_WQ,
                    'k' => CASTLE_BK,
                    'q' => CASTLE_BQ,
                    _ => 0,
                };
            }
        }
        // Drop rights that the piece placement makes impossible.
        let (wking, wrook) = (make_piece(WHITE, KING), make_piece(WHITE, ROOK));
        let (bking, brook) = (make_piece(BLACK, KING), make_piece(BLACK, ROOK));
        if board[4] != wking || board[7] != wrook {
            castling &= !CASTLE_WK;
        }
        if board[4] != wking || board[0] != wrook {
            castling &= !CASTLE_WQ;
        }
        if board[116] != bking || board[119] != brook {
            castling &= !CASTLE_BK;
        }
        if board[116] != bking || board[112] != brook {
            castling &= !CASTLE_BQ;
        }
        let mut pos = Position {
            board,
            side,
            castling,
            ep: None,
            halfmove: js_counter(parts.get(4).copied(), 0),
            fullmove: js_counter(parts.get(5).copied(), 1),
            kings: [wk, bk],
            hash_lo: 0,
            hash_hi: 0,
            undo: Vec::with_capacity(256),
            hist: Vec::with_capacity(257),
        };
        if parts[3] != "-" {
            let ep = parse_square(parts[3]);
            pos.ep = ep.filter(|&sq| pos.ep_capturable(sq, side));
        }
        pos.compute_hash();
        pos.hist.push((pos.hash_lo, pos.hash_hi));
        Ok(pos)
    }

    /// A fresh position from this one's FEN, as `clone()` in TS: the move
    /// history (and so repetition) is not copied. `Clone` copies everything.
    pub fn clone_from_fen(&self) -> Position {
        Position::from_fen(&self.fen()).expect("own FEN is valid")
    }

    /// Moves made since the FEN was set (`ply` in TS).
    #[inline]
    pub fn ply(&self) -> usize {
        self.undo.len()
    }

    /// True when a pawn of `side` stands next to the double-pushed pawn, so an
    /// en passant capture is at least pseudo legal. Matches chess.js FEN output.
    fn ep_capturable(&self, ep_sq: usize, side: u8) -> bool {
        let pawn_sq = if side == WHITE {
            ep_sq as isize - 16
        } else {
            ep_sq as isize + 16
        };
        let ours = make_piece(side, PAWN);
        let left = pawn_sq - 1;
        let right = pawn_sq + 1;
        (on_board(left) && self.board[left as usize] == ours)
            || (on_board(right) && self.board[right as usize] == ours)
    }

    fn compute_hash(&mut self) {
        let z = &ZOBRIST;
        let mut lo = 0i32;
        let mut hi = 0i32;
        for sq in 0..128usize {
            if sq & 0x88 != 0 {
                continue;
            }
            let p = self.board[sq] as usize;
            if p != 0 {
                lo ^= z.piece_lo[p * 128 + sq];
                hi ^= z.piece_hi[p * 128 + sq];
            }
        }
        lo ^= z.castle_lo[self.castling as usize];
        hi ^= z.castle_hi[self.castling as usize];
        if let Some(ep) = self.ep {
            lo ^= z.ep_lo[file_of(ep)];
            hi ^= z.ep_hi[file_of(ep)];
        }
        if self.side == BLACK {
            lo ^= z.side_lo;
            hi ^= z.side_hi;
        }
        self.hash_lo = lo;
        self.hash_hi = hi;
    }

    pub fn fen(&self) -> String {
        let mut out = String::with_capacity(90);
        for rank in (0..8).rev() {
            let mut empty = 0;
            for file in 0..8 {
                let p = self.board[rank * 16 + file];
                if p == EMPTY {
                    empty += 1;
                    continue;
                }
                if empty > 0 {
                    out.push_str(&empty.to_string());
                    empty = 0;
                }
                let ch = b" pnbrqk"[piece_type(p) as usize] as char;
                out.push(if piece_color(p) == WHITE {
                    ch.to_ascii_uppercase()
                } else {
                    ch
                });
            }
            if empty > 0 {
                out.push_str(&empty.to_string());
            }
            if rank > 0 {
                out.push('/');
            }
        }
        let mut castle = String::new();
        for (flag, ch) in [
            (CASTLE_WK, 'K'),
            (CASTLE_WQ, 'Q'),
            (CASTLE_BK, 'k'),
            (CASTLE_BQ, 'q'),
        ] {
            if self.castling & flag != 0 {
                castle.push(ch);
            }
        }
        if castle.is_empty() {
            castle.push('-');
        }
        format!(
            "{out} {} {castle} {} {} {}",
            if self.side == WHITE { "w" } else { "b" },
            self.ep.map(square_name).unwrap_or_else(|| "-".to_string()),
            self.halfmove,
            self.fullmove
        )
    }

    pub fn is_square_attacked(&self, sq: usize, by: u8) -> bool {
        let b = &self.board;
        let s = sq as isize;
        if by == WHITE {
            let wp = make_piece(WHITE, PAWN);
            if on_board(s - 15) && b[(s - 15) as usize] == wp {
                return true;
            }
            if on_board(s - 17) && b[(s - 17) as usize] == wp {
                return true;
            }
        } else {
            let bp = make_piece(BLACK, PAWN);
            if on_board(s + 15) && b[(s + 15) as usize] == bp {
                return true;
            }
            if on_board(s + 17) && b[(s + 17) as usize] == bp {
                return true;
            }
        }
        let knight = make_piece(by, KNIGHT);
        for &d in &KNIGHT_OFFSETS {
            let t = s + d;
            if on_board(t) && b[t as usize] == knight {
                return true;
            }
        }
        let king = make_piece(by, KING);
        for &d in &KING_OFFSETS {
            let t = s + d;
            if on_board(t) && b[t as usize] == king {
                return true;
            }
        }
        let bishop = make_piece(by, BISHOP);
        let rook = make_piece(by, ROOK);
        let queen = make_piece(by, QUEEN);
        for &d in &BISHOP_DIRS {
            let mut t = s + d;
            while on_board(t) {
                let p = b[t as usize];
                if p != EMPTY {
                    if p == bishop || p == queen {
                        return true;
                    }
                    break;
                }
                t += d;
            }
        }
        for &d in &ROOK_DIRS {
            let mut t = s + d;
            while on_board(t) {
                let p = b[t as usize];
                if p != EMPTY {
                    if p == rook || p == queen {
                        return true;
                    }
                    break;
                }
                t += d;
            }
        }
        false
    }

    #[inline]
    pub fn in_check(&self) -> bool {
        self.is_square_attacked(self.kings[self.side as usize], self.side ^ 1)
    }

    /// Appends the pseudo-legal moves of the side to move to `list`, in the
    /// order of `generate()` in TS. With `noisy_only`, only captures and
    /// queen promotions (and no castling).
    pub fn generate(&self, list: &mut Vec<Move>, noisy_only: bool) {
        self.generate_known_check(list, noisy_only, None);
    }

    /// `generate` for a caller that knows whether the side to move is in
    /// check (`in_check` must equal `self.in_check()`), which castling needs.
    #[inline]
    pub fn generate_known_check(
        &self,
        list: &mut Vec<Move>,
        noisy_only: bool,
        in_check: Option<bool>,
    ) {
        let b = &self.board;
        let us = self.side;
        let them = us ^ 1;
        let up: isize = if us == WHITE { 16 } else { -16 };
        let start_rank = if us == WHITE { 1 } else { 6 };
        let last_rank = if us == WHITE { 7 } else { 0 };

        let mut squares = [0u8; 64];
        let n = occupied_squares(b, &mut squares);
        for &sq in &squares[..n] {
            let sq = usize::from(sq);
            let p = b[sq];
            if piece_color(p) != us {
                continue;
            }
            let s = sq as isize;
            match piece_type(p) {
                PAWN => {
                    let to = s + up;
                    if on_board(to) && b[to as usize] == EMPTY {
                        let t = to as usize;
                        if rank_of(t) == last_rank {
                            list.push(encode_move(sq, t, QUEEN, 0));
                            if !noisy_only {
                                list.push(encode_move(sq, t, ROOK, 0));
                                list.push(encode_move(sq, t, BISHOP, 0));
                                list.push(encode_move(sq, t, KNIGHT, 0));
                            }
                        } else if !noisy_only {
                            list.push(encode_move(sq, t, 0, 0));
                            let two = to + up;
                            if rank_of(sq) == start_rank && b[two as usize] == EMPTY {
                                list.push(encode_move(sq, two as usize, 0, FLAG_DOUBLE));
                            }
                        }
                    }
                    for side in [-1isize, 1] {
                        let t = to + side;
                        if !on_board(t) {
                            continue;
                        }
                        let t = t as usize;
                        let target = b[t];
                        if target != EMPTY && piece_color(target) == them {
                            if rank_of(t) == last_rank {
                                list.push(encode_move(sq, t, QUEEN, FLAG_CAPTURE));
                                if !noisy_only {
                                    list.push(encode_move(sq, t, ROOK, FLAG_CAPTURE));
                                    list.push(encode_move(sq, t, BISHOP, FLAG_CAPTURE));
                                    list.push(encode_move(sq, t, KNIGHT, FLAG_CAPTURE));
                                }
                            } else {
                                list.push(encode_move(sq, t, 0, FLAG_CAPTURE));
                            }
                        } else if Some(t) == self.ep {
                            list.push(encode_move(sq, t, 0, FLAG_CAPTURE | FLAG_EP));
                        }
                    }
                }
                kind @ (KNIGHT | KING) => {
                    let offsets = if kind == KNIGHT {
                        &KNIGHT_OFFSETS
                    } else {
                        &KING_OFFSETS
                    };
                    for &d in offsets {
                        let t = s + d;
                        if !on_board(t) {
                            continue;
                        }
                        let target = b[t as usize];
                        if target == EMPTY {
                            if !noisy_only {
                                list.push(encode_move(sq, t as usize, 0, 0));
                            }
                        } else if piece_color(target) == them {
                            list.push(encode_move(sq, t as usize, 0, FLAG_CAPTURE));
                        }
                    }
                }
                kind => {
                    let dirs: &[isize] = match kind {
                        BISHOP => &BISHOP_DIRS,
                        ROOK => &ROOK_DIRS,
                        _ => &QUEEN_DIRS,
                    };
                    for &d in dirs {
                        let mut t = s + d;
                        while on_board(t) {
                            let target = b[t as usize];
                            if target == EMPTY {
                                if !noisy_only {
                                    list.push(encode_move(sq, t as usize, 0, 0));
                                }
                            } else {
                                if piece_color(target) == them {
                                    list.push(encode_move(sq, t as usize, 0, FLAG_CAPTURE));
                                }
                                break;
                            }
                            t += d;
                        }
                    }
                }
            }
        }
        if !noisy_only {
            self.generate_castling(list, in_check);
        }
    }

    fn generate_castling(&self, list: &mut Vec<Move>, in_check: Option<bool>) {
        let b = &self.board;
        let (k_flag, q_flag, king, them) = if self.side == WHITE {
            (CASTLE_WK, CASTLE_WQ, 4usize, BLACK)
        } else {
            (CASTLE_BK, CASTLE_BQ, 116usize, WHITE)
        };
        if self.castling & (k_flag | q_flag) == 0 || in_check.unwrap_or_else(|| self.in_check()) {
            return;
        }
        if self.castling & k_flag != 0
            && b[king + 1] == EMPTY
            && b[king + 2] == EMPTY
            && !self.is_square_attacked(king + 1, them)
            && !self.is_square_attacked(king + 2, them)
        {
            list.push(encode_move(king, king + 2, 0, FLAG_CASTLE));
        }
        if self.castling & q_flag != 0
            && b[king - 1] == EMPTY
            && b[king - 2] == EMPTY
            && b[king - 3] == EMPTY
            && !self.is_square_attacked(king - 1, them)
            && !self.is_square_attacked(king - 2, them)
        {
            list.push(encode_move(king, king - 2, 0, FLAG_CASTLE));
        }
    }

    /// Makes a pseudo-legal move. Returns false (and leaves the position
    /// unchanged) if it would leave the mover's king in check.
    pub fn make_move(&mut self, m: Move) -> bool {
        self.make_move_impl(m, None)
    }

    /// `make_move` for a caller that knows whether the side to move is in
    /// check (`in_check` must equal `self.in_check()` before the move). Same
    /// result; when not in check, a move other than a king move or an en
    /// passant capture can only expose the king along the line through its
    /// from-square, so only that line is scanned (used by the search).
    #[inline]
    pub fn make_move_known_check(&mut self, m: Move, in_check: bool) -> bool {
        self.make_move_impl(m, Some(in_check))
    }

    /// Whether a slider of `by` attacks `king` along the line from `king`
    /// through `from` (`from` already vacated).
    #[inline]
    fn discovered_attack(&self, king: usize, from: usize, by: u8) -> bool {
        let step = LINE_STEP[(from as isize - king as isize + 119) as usize];
        if step == 0 {
            return false;
        }
        let diagonal = matches!(step, 15 | 17 | -15 | -17);
        let slider = make_piece(by, if diagonal { BISHOP } else { ROOK });
        let queen = make_piece(by, QUEEN);
        let mut t = king as isize + step;
        while on_board(t) {
            let p = self.board[t as usize];
            if p != EMPTY {
                return p == slider || p == queen;
            }
            t += step;
        }
        false
    }

    /// Whether `piece` standing on `sq` attacks `target`, on this board.
    #[inline]
    fn piece_attacks(&self, piece: u8, sq: usize, target: usize) -> bool {
        let delta = target as isize - sq as isize;
        let i = (delta + 119) as usize;
        match piece_type(piece) {
            PAWN => {
                if piece_color(piece) == WHITE {
                    delta == 15 || delta == 17
                } else {
                    delta == -15 || delta == -17
                }
            }
            KNIGHT => KNIGHT_DELTA[i],
            KING => KING_DELTA[i],
            kind => {
                let step = LINE_STEP[i];
                if step == 0 {
                    return false;
                }
                let diagonal = matches!(step, 15 | 17 | -15 | -17);
                if (kind == BISHOP && !diagonal) || (kind == ROOK && diagonal) {
                    return false;
                }
                let mut t = sq as isize + step;
                while t != target as isize {
                    if self.board[t as usize] != EMPTY {
                        return false;
                    }
                    t += step;
                }
                true
            }
        }
    }

    /// Whether the side to move is in check, right after `make_move(m)`
    /// succeeded, for a caller that knows that the side to move was not in
    /// check before `m` (true in every position reached by a legal move or
    /// a null move from a position not in check, so everywhere in a search
    /// below the root). Then only the moved piece and a slider behind its
    /// from-square can give check; en passant and castling are scanned in
    /// full. Same answer as `in_check()`.
    #[inline]
    pub fn gives_check_after(&self, m: Move) -> bool {
        let them = self.side;
        let us = them ^ 1;
        let king = self.kings[them as usize];
        if move_flags(m) & (FLAG_EP | FLAG_CASTLE) != 0 {
            return self.is_square_attacked(king, us);
        }
        let to = move_to(m);
        self.piece_attacks(self.board[to], to, king)
            || self.discovered_attack(king, move_from(m), us)
    }

    #[inline(always)]
    fn make_move_impl(&mut self, m: Move, in_check: Option<bool>) -> bool {
        let z = &ZOBRIST;
        let from = move_from(m);
        let to = move_to(m);
        let promo = move_promo(m);
        let flags = move_flags(m);
        let us = self.side;
        let them = us ^ 1;
        let piece = self.board[from];

        let mut lo = self.hash_lo;
        let mut hi = self.hash_hi;
        if let Some(ep) = self.ep {
            lo ^= z.ep_lo[file_of(ep)];
            hi ^= z.ep_hi[file_of(ep)];
        }
        lo ^= z.castle_lo[self.castling as usize];
        hi ^= z.castle_hi[self.castling as usize];

        let captured;
        if flags & FLAG_EP != 0 {
            let cap_sq = if us == WHITE { to - 16 } else { to + 16 };
            captured = self.board[cap_sq];
            self.board[cap_sq] = EMPTY;
            lo ^= z.piece_lo[captured as usize * 128 + cap_sq];
            hi ^= z.piece_hi[captured as usize * 128 + cap_sq];
        } else {
            captured = self.board[to];
            if captured != EMPTY {
                lo ^= z.piece_lo[captured as usize * 128 + to];
                hi ^= z.piece_hi[captured as usize * 128 + to];
            }
        }
        self.undo.push(Undo {
            mv: m,
            captured,
            castling: self.castling,
            ep: self.ep,
            halfmove: self.halfmove as i16,
        });

        let placed = if promo != 0 {
            make_piece(us, promo)
        } else {
            piece
        };
        self.board[from] = EMPTY;
        self.board[to] = placed;
        lo ^= z.piece_lo[piece as usize * 128 + from] ^ z.piece_lo[placed as usize * 128 + to];
        hi ^= z.piece_hi[piece as usize * 128 + from] ^ z.piece_hi[placed as usize * 128 + to];

        if flags & FLAG_CASTLE != 0 {
            let rook = make_piece(us, ROOK) as usize;
            let (r_from, r_to) = if to > from {
                (to + 1, to - 1)
            } else {
                (to - 2, to + 1)
            };
            self.board[r_from] = EMPTY;
            self.board[r_to] = rook as u8;
            lo ^= z.piece_lo[rook * 128 + r_from] ^ z.piece_lo[rook * 128 + r_to];
            hi ^= z.piece_hi[rook * 128 + r_from] ^ z.piece_hi[rook * 128 + r_to];
        }

        if piece_type(piece) == KING {
            self.kings[us as usize] = to;
        }

        self.castling &= CASTLE_MASK[from] & CASTLE_MASK[to];
        lo ^= z.castle_lo[self.castling as usize];
        hi ^= z.castle_hi[self.castling as usize];

        self.ep = None;
        if flags & FLAG_DOUBLE != 0 {
            let ep_sq = (from + to) >> 1;
            if self.ep_capturable(ep_sq, them) {
                self.ep = Some(ep_sq);
                lo ^= z.ep_lo[file_of(ep_sq)];
                hi ^= z.ep_hi[file_of(ep_sq)];
            }
        }

        self.halfmove = if captured != EMPTY || piece_type(piece) == PAWN {
            0
        } else {
            self.halfmove.wrapping_add(1)
        };
        if us == BLACK {
            self.fullmove = self.fullmove.wrapping_add(1);
        }
        self.side = them;
        lo ^= z.side_lo;
        hi ^= z.side_hi;
        self.hash_lo = lo;
        self.hash_hi = hi;
        self.hist.push((lo, hi));

        let king = self.kings[us as usize];
        let exposed = match in_check {
            Some(false) if piece_type(piece) != KING && flags & FLAG_EP == 0 => {
                self.discovered_attack(king, from, them)
            }
            _ => self.is_square_attacked(king, them),
        };
        if exposed {
            self.unmake_move();
            return false;
        }
        true
    }

    pub fn unmake_move(&mut self) {
        let Some(u) = self.undo.pop() else {
            return;
        };
        self.hist.pop();
        let from = move_from(u.mv);
        let to = move_to(u.mv);
        let flags = move_flags(u.mv);
        let them = self.side;
        let us = them ^ 1;
        self.side = us;

        let moved = self.board[to];
        self.board[from] = if move_promo(u.mv) != 0 {
            make_piece(us, PAWN)
        } else {
            moved
        };
        self.board[to] = EMPTY;
        if flags & FLAG_EP != 0 {
            let cap_sq = if us == WHITE { to - 16 } else { to + 16 };
            self.board[cap_sq] = u.captured;
        } else {
            self.board[to] = u.captured;
        }
        if flags & FLAG_CASTLE != 0 {
            let rook = make_piece(us, ROOK);
            if to > from {
                self.board[to + 1] = rook;
                self.board[to - 1] = EMPTY;
            } else {
                self.board[to - 2] = rook;
                self.board[to + 1] = EMPTY;
            }
        }
        if piece_type(moved) == KING {
            self.kings[us as usize] = from;
        }
        self.castling = u.castling;
        self.ep = u.ep;
        self.halfmove = i32::from(u.halfmove);
        if us == BLACK {
            self.fullmove = self.fullmove.wrapping_sub(1);
        }
        let (lo, hi) = self.hist[self.hist.len() - 1];
        self.hash_lo = lo;
        self.hash_hi = hi;
    }

    /// Passes the turn, used by null-move pruning in the search.
    pub fn make_null(&mut self) {
        let z = &ZOBRIST;
        self.undo.push(Undo {
            mv: 0,
            captured: EMPTY,
            castling: self.castling,
            ep: self.ep,
            halfmove: self.halfmove as i16,
        });
        let mut lo = self.hash_lo ^ z.side_lo;
        let mut hi = self.hash_hi ^ z.side_hi;
        if let Some(ep) = self.ep {
            lo ^= z.ep_lo[file_of(ep)];
            hi ^= z.ep_hi[file_of(ep)];
        }
        self.ep = None;
        self.halfmove = self.halfmove.wrapping_add(1);
        self.side ^= 1;
        self.hash_lo = lo;
        self.hash_hi = hi;
        self.hist.push((lo, hi));
    }

    pub fn unmake_null(&mut self) {
        let Some(u) = self.undo.pop() else {
            return;
        };
        self.hist.pop();
        self.side ^= 1;
        self.ep = u.ep;
        self.halfmove = i32::from(u.halfmove);
        let (lo, hi) = self.hist[self.hist.len() - 1];
        self.hash_lo = lo;
        self.hash_hi = hi;
    }

    /// Legal moves of the side to move, in generation order.
    pub fn legal_moves(&mut self) -> Vec<Move> {
        let mut list = Vec::with_capacity(64);
        self.generate(&mut list, false);
        list.retain(|&m| {
            let ok = self.make_move(m);
            if ok {
                self.unmake_move();
            }
            ok
        });
        list
    }

    pub fn has_legal_move(&mut self) -> bool {
        let mut list = Vec::with_capacity(64);
        self.generate(&mut list, false);
        for m in list {
            if self.make_move(m) {
                self.unmake_move();
                return true;
            }
        }
        false
    }

    /// Finds the legal move matching a UCI string such as "e2e4" or "e7e8q".
    /// Also accepts the king-takes-rook castling form ("e1h1"). Reads the
    /// text as `parseUci` in TS does: UTF-16 units after trim and lower case;
    /// a fifth character that is not a promotion letter is ignored, but "p"
    /// or "k" there matches nothing.
    pub fn parse_uci(&mut self, uci: &str) -> Option<Move> {
        let text: Vec<u16> = uci
            .trim_matches(is_js_space)
            .to_lowercase()
            .encode_utf16()
            .collect();
        if text.len() < 4 {
            return None;
        }
        let from = parse_square_units(&text[0..2])?;
        let mut to = parse_square_units(&text[2..4])?;
        // `" pnbrqk".indexOf(text[4])`, then `promo > 0 ? promo : 0`.
        let promo: u8 = match text.get(4).map(|&u| char::from_u32(u32::from(u))) {
            Some(Some('p')) => 1,
            Some(Some('n')) => KNIGHT,
            Some(Some('b')) => BISHOP,
            Some(Some('r')) => ROOK,
            Some(Some('q')) => QUEEN,
            Some(Some('k')) => KING,
            _ => 0,
        };
        if piece_type(self.board[from]) == KING && self.board[to] == make_piece(self.side, ROOK) {
            to = if to > from { from + 2 } else { from - 2 };
        }
        self.legal_moves()
            .into_iter()
            .find(|&m| move_from(m) == from && move_to(m) == to && move_promo(m) == promo)
    }

    /// Plays a UCI move; errors if it is not legal here.
    pub fn play_uci(&mut self, uci: &str) -> Result<Move, String> {
        let m = self
            .parse_uci(uci)
            .ok_or_else(|| format!("Illegal move {uci} in {}", self.fen()))?;
        self.make_move(m);
        Ok(m)
    }

    /// First history index the repetition scans look at:
    /// `max(0, ply - halfmove)`.
    fn repetition_stop(&self) -> isize {
        (self.ply() as isize - self.halfmove as isize).max(0)
    }

    /// Number of earlier positions in the game equal to the current one.
    pub fn repetition_count(&self) -> u32 {
        let mut count = 0;
        let current = (self.hash_lo, self.hash_hi);
        let stop = self.repetition_stop();
        let mut i = self.ply() as isize - 2;
        while i >= stop {
            if self.hist[i as usize] == current {
                count += 1;
            }
            i -= 2;
        }
        count
    }

    /// True if the current position already occurred since the last
    /// irreversible move. Used by the search, where one repeat is a draw.
    pub fn is_repetition(&self) -> bool {
        let current = (self.hash_lo, self.hash_hi);
        let stop = self.repetition_stop();
        let mut i = self.ply() as isize - 4;
        while i >= stop {
            if self.hist[i as usize] == current {
                return true;
            }
            i -= 2;
        }
        false
    }

    pub fn is_threefold_repetition(&self) -> bool {
        self.repetition_count() >= 2
    }

    pub fn is_insufficient_material(&self) -> bool {
        let mut minors = 0;
        let mut knights = 0;
        let mut bishop_colors = 0;
        for sq in 0..128usize {
            if sq & 0x88 != 0 {
                continue;
            }
            let kind = piece_type(self.board[sq]);
            if kind == EMPTY || kind == KING {
                continue;
            }
            if kind == PAWN || kind == ROOK || kind == QUEEN {
                return false;
            }
            minors += 1;
            if kind == KNIGHT {
                knights += 1;
            } else {
                bishop_colors |= 1 << ((rank_of(sq) + file_of(sq)) & 1);
            }
        }
        if minors <= 1 {
            return true;
        }
        // Only bishops, all on squares of one colour.
        knights == 0 && bishop_colors != 3
    }

    pub fn is_checkmate(&mut self) -> bool {
        self.in_check() && !self.has_legal_move()
    }

    pub fn is_stalemate(&mut self) -> bool {
        !self.in_check() && !self.has_legal_move()
    }

    pub fn is_fifty_moves(&self) -> bool {
        self.halfmove >= 100
    }

    pub fn is_draw(&mut self) -> bool {
        self.is_stalemate()
            || self.is_insufficient_material()
            || self.is_threefold_repetition()
            || (self.is_fifty_moves() && !self.is_checkmate())
    }

    pub fn is_game_over(&mut self) -> bool {
        self.is_checkmate() || self.is_draw()
    }

    /// `gameStatus(pos)` of board.ts.
    pub fn game_status(&mut self) -> GameStatus {
        if !self.has_legal_move() {
            return if self.in_check() {
                GameStatus::Checkmate
            } else {
                GameStatus::Stalemate
            };
        }
        if self.is_insufficient_material() {
            return GameStatus::Insufficient;
        }
        if self.is_threefold_repetition() {
            return GameStatus::Threefold;
        }
        if self.is_fifty_moves() {
            return GameStatus::Fifty;
        }
        GameStatus::Ongoing
    }
}

/// Leaf nodes of the legal move tree to `depth`.
pub fn perft(pos: &mut Position, depth: u32) -> u64 {
    if depth == 0 {
        return 1;
    }
    let mut list = Vec::with_capacity(64);
    pos.generate(&mut list, false);
    let mut nodes = 0;
    for m in list {
        if !pos.make_move(m) {
            continue;
        }
        nodes += if depth == 1 { 1 } else { perft(pos, depth - 1) };
        pos.unmake_move();
    }
    nodes
}

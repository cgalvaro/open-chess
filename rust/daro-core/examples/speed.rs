//! Native speed of the board and evaluation, to compare with the TS engine
//! in Node (an early indicator for B1f, which measures the WebAssembly build
//! in headless Chrome).
//!
//!   cargo run --release --example speed -- [fens.txt]
//!
//! Perft: leaf nodes per second on the board.test.ts positions. Evaluation:
//! positions per second over the FENs of `fens.txt` (one per line), or over
//! the perft positions when no file is given.

use daro_core::board::{perft, Position, START_FEN};
use daro_core::evaluate;
use std::time::Instant;

const PERFT: &[(&str, u32)] = &[
    (START_FEN, 5),
    (
        "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
        4,
    ),
    ("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", 5),
    (
        "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
        4,
    ),
];

fn main() {
    let mut nodes = 0;
    let start = Instant::now();
    for &(fen, depth) in PERFT {
        let mut pos = Position::from_fen(fen).unwrap();
        nodes += perft(&mut pos, depth);
    }
    let secs = start.elapsed().as_secs_f64();
    println!(
        "perft: {nodes} leaf nodes in {secs:.3} s, {:.0} nodes/s",
        nodes as f64 / secs
    );

    let fens: Vec<String> = match std::env::args().nth(1) {
        Some(path) => std::fs::read_to_string(path)
            .unwrap()
            .lines()
            .map(str::to_string)
            .collect(),
        None => PERFT.iter().map(|(f, _)| f.to_string()).collect(),
    };
    let positions: Vec<Position> = fens
        .iter()
        .map(|f| Position::from_fen(f).unwrap())
        .collect();
    let rounds = (2_000_000 / positions.len()).max(1);
    let mut sum = 0i64;
    let start = Instant::now();
    for _ in 0..rounds {
        for pos in &positions {
            sum += i64::from(evaluate(std::hint::black_box(pos)));
        }
    }
    let secs = start.elapsed().as_secs_f64();
    let count = rounds * positions.len();
    println!(
        "eval: {count} evaluations in {secs:.3} s, {:.0} positions/s (checksum {sum})",
        count as f64 / secs
    );
}

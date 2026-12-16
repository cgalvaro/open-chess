//! Nodes per second of the search on the positions of a file (one FEN per
//! line), with the workload of `npm run bench:daro`: per position, a cleared
//! 2^19 table, a new searcher and a node cap, no time limit.
//!
//!   cargo run --release --example search_bench -- fens.txt [nodes] [runs]
use daro_core::search::{SearchLimits, Searcher, TranspositionTable};
use daro_core::Position;
use std::time::Instant;

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let text = std::fs::read_to_string(&args[1]).expect("a file of FENs");
    let nodes: f64 = args.get(2).map_or(100_000.0, |n| n.parse().unwrap());
    let runs: usize = args.get(3).map_or(3, |n| n.parse().unwrap());
    let fens: Vec<&str> = text.lines().filter(|l| !l.trim().is_empty()).collect();
    let mut table = TranspositionTable::new(TranspositionTable::DEFAULT_BITS);
    for run in 0..runs {
        let mut total = 0u64;
        let mut checksum = 0u64;
        let started = Instant::now();
        for fen in &fens {
            let mut pos = Position::from_fen(fen).unwrap();
            table.clear();
            let r = Searcher::new(&mut pos, &mut table).search(&SearchLimits {
                depth: None,
                nodes: Some(nodes),
                time_ms: None,
            });
            total += r.info.nodes;
            checksum = checksum
                .wrapping_mul(31)
                .wrapping_add(u64::from(r.best_move));
        }
        let secs = started.elapsed().as_secs_f64();
        println!(
            "run {run}: {total} nodes in {:.0} ms, {:.0} nodes/s (checksum {checksum})",
            secs * 1000.0,
            total as f64 / secs
        );
    }
}

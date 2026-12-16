//! The Rust search against search.ts on a sample of FX-POS:
//! `data/search_reference.tsv`, written by scripts/wasm/ts-reference.ts
//! (removed with search.ts in B1f: the file is frozen).
//! With a fresh table and the same node cap, the best move, depth reached,
//! score, mate, node count, PV and every iteration must be equal; and
//! `score_root_moves` must give the same scores (as JS numbers: the f64
//! search with an integer and a fractional margin, and the i32 search with
//! the integer margin). The full gate is `npm run parity -- b1c`.

use daro_core::board::{move_to_uci, Position};
use daro_core::search::{SearchInfo, SearchLimits, Searcher, TranspositionTable};

const DATA: &str = include_str!("data/search_reference.tsv");

fn open(fen: &str, moves: &str) -> Position {
    let mut pos = Position::from_fen(fen).unwrap();
    for m in moves.split(' ').filter(|m| !m.is_empty()) {
        pos.play_uci(m).unwrap();
    }
    pos
}

fn pv_text(pv: &[u32]) -> String {
    pv.iter()
        .map(|&m| move_to_uci(m))
        .collect::<Vec<_>>()
        .join(" ")
}

fn iteration_text(it: &SearchInfo) -> String {
    let mate = it.mate.map_or("-".to_string(), |m| m.to_string());
    format!(
        "{}:{}:{}:{}:{}",
        it.depth,
        it.score,
        mate,
        it.nodes,
        pv_text(&it.pv)
    )
}

/// JS `String(number)` for the values a search returns.
fn js_number(v: f64) -> String {
    if v == v.trunc() && v.abs() < 1e15 {
        format!("{}", v as i64)
    } else {
        format!("{v}")
    }
}

#[test]
fn search_matches_typescript() {
    let mut table = TranspositionTable::new(TranspositionTable::DEFAULT_BITS);
    let mut checked = 0;
    for line in DATA.lines().filter(|l| l.starts_with("search\t")) {
        let c: Vec<&str> = line.split('\t').collect();
        assert_eq!(c.len(), 12, "{line}");
        let mut pos = open(c[1], c[2]);
        let depth: i32 = c[3].parse().unwrap();
        let nodes: f64 = c[4].parse().unwrap();
        table.reset();
        let r = Searcher::new(&mut pos, &mut table).search(&SearchLimits {
            depth: Some(depth),
            nodes: Some(nodes),
            time_ms: None,
        });
        let at = format!("{} depth {depth}", c[1]);
        let best = if r.best_move == 0 {
            "-".to_string()
        } else {
            move_to_uci(r.best_move)
        };
        assert_eq!(best, c[5], "best move at {at}");
        assert_eq!(r.info.depth.to_string(), c[6], "depth at {at}");
        assert_eq!(r.info.score.to_string(), c[7], "score at {at}");
        let mate = r.info.mate.map_or("-".to_string(), |m| m.to_string());
        assert_eq!(mate, c[8], "mate at {at}");
        assert_eq!(r.info.nodes.to_string(), c[9], "nodes at {at}");
        assert_eq!(pv_text(&r.info.pv), c[10], "pv at {at}");
        let its: Vec<String> = r.iterations.iter().map(iteration_text).collect();
        assert_eq!(its.join("|"), c[11], "iterations at {at}");
        assert_eq!(
            pos.fen(),
            open(c[1], c[2]).fen(),
            "position restored at {at}"
        );
        checked += 1;
    }
    assert!(checked >= 300, "{checked}");
}

#[test]
fn score_root_moves_matches_typescript() {
    let mut table = TranspositionTable::new(TranspositionTable::DEFAULT_BITS);
    let mut checked = 0;
    for line in DATA.lines().filter(|l| l.starts_with("root\t")) {
        let c: Vec<&str> = line.split('\t').collect();
        assert_eq!(c.len(), 9, "{line}");
        let max_depth: i32 = c[3].parse().unwrap();
        let limits = SearchLimits {
            depth: None,
            nodes: Some(c[4].parse().unwrap()),
            time_ms: None,
        };
        let margin: f64 = c[5].parse().unwrap();
        let at = format!("{} margin {margin}", c[1]);

        let mut pos = open(c[1], c[2]);
        let legal = pos.legal_moves();
        table.reset();
        let mut searcher = Searcher::new(&mut pos, &mut table);
        let (scores, depth) = searcher.score_root_moves(&legal, max_depth, margin, &limits);
        let nodes = searcher.nodes;
        let text: Vec<String> = scores
            .iter()
            .map(|s| format!("{}={}", move_to_uci(s.mv), js_number(s.score)))
            .collect();
        assert_eq!(depth.to_string(), c[6], "depth at {at}");
        assert_eq!(nodes.to_string(), c[7], "nodes at {at}");
        assert_eq!(text.join(" "), c[8], "scores at {at}");

        if margin == margin.trunc() {
            table.reset();
            let mut searcher = Searcher::new(&mut pos, &mut table);
            let (scores, depth) =
                searcher.score_root_moves(&legal, max_depth, margin as i32, &limits);
            let text: Vec<String> = scores
                .iter()
                .map(|s| format!("{}={}", move_to_uci(s.mv), s.score))
                .collect();
            assert_eq!(depth.to_string(), c[6], "i32 depth at {at}");
            assert_eq!(text.join(" "), c[8], "i32 scores at {at}");
        }
        checked += 1;
    }
    assert!(checked >= 50, "{checked}");
}

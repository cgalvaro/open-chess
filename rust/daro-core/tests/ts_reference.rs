//! The Rust board and evaluation against the TypeScript engine on a sample
//! of FX-POS (every 10th position and every edge position):
//! `data/ts_reference.tsv`, written from board.ts and eval.ts by
//! scripts/wasm/ts-reference.ts (both removed in B1f: the file is frozen,
//! see docs/cleanroom/README.md). FEN, Zobrist keys, status, repetition, legal moves in
//! generation order, perft to depth 3, evaluation from both sides, material,
//! phase and the null-move keys must all be equal.

use daro_core::board::{move_to_uci, perft, Position};
use daro_core::{evaluate, game_phase, material_balance};

const DATA: &str = include_str!("data/ts_reference.tsv");

#[test]
fn matches_the_typescript_engine() {
    let mut checked = 0;
    for line in DATA.lines().filter(|l| !l.starts_with('#')) {
        let c: Vec<&str> = line.split('\t').collect();
        assert_eq!(c.len(), 15, "{line}");
        let mut pos = Position::from_fen(c[0]).unwrap();
        for m in c[1].split(' ').filter(|m| !m.is_empty()) {
            pos.play_uci(m).unwrap();
        }
        let at = c[0];
        assert_eq!(pos.fen(), c[2], "fen at {at}");
        assert_eq!(pos.hash_lo.to_string(), c[3], "hash_lo at {at}");
        assert_eq!(pos.hash_hi.to_string(), c[4], "hash_hi at {at}");
        assert_eq!(pos.game_status().as_str(), c[5], "status at {at}");
        assert_eq!(
            pos.repetition_count().to_string(),
            c[6],
            "repetition at {at}"
        );
        let legal: Vec<String> = pos.legal_moves().into_iter().map(move_to_uci).collect();
        assert_eq!(legal.join(" "), c[7], "legal moves at {at}");
        let counts: Vec<String> = (1..=3).map(|d| perft(&mut pos, d).to_string()).collect();
        assert_eq!(counts.join(","), c[8], "perft at {at}");
        assert_eq!(evaluate(&pos).to_string(), c[9], "eval at {at}");
        assert_eq!(
            material_balance(&pos).to_string(),
            c[11],
            "material at {at}"
        );
        assert_eq!(game_phase(&pos).to_string(), c[12], "phase at {at}");
        pos.make_null();
        assert_eq!(evaluate(&pos).to_string(), c[10], "eval after null at {at}");
        assert_eq!(pos.hash_lo.to_string(), c[13], "null hash_lo at {at}");
        assert_eq!(pos.hash_hi.to_string(), c[14], "null hash_hi at {at}");
        pos.unmake_null();
        assert_eq!(pos.fen(), c[2], "unmake_null at {at}");
        checked += 1;
    }
    assert!(checked >= 400, "{checked}");
}

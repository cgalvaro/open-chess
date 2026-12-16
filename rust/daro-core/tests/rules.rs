//! The rule tests of src/lib/engines/daro/board.test.ts (B1a), plus the
//! deeper perft counts, null moves and the hash history.

use daro_core::board::{move_to_uci, perft, GameStatus, Position, START_FEN};

fn uci_moves(pos: &mut Position) -> Vec<String> {
    pos.legal_moves().into_iter().map(move_to_uci).collect()
}

#[test]
fn perft_to_the_depths_of_board_test_ts() {
    // The full depths need an optimised build (`cargo test --release`, as in
    // `npm run wasm:check`); debug builds stop one ply earlier.
    let full = !cfg!(debug_assertions);
    let cases: &[(&str, u32, u64)] = &[
        (START_FEN, 4, 197_281),
        (
            "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
            4,
            4_085_603,
        ),
        ("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", 5, 674_624),
        (
            "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
            4,
            422_333,
        ),
        (
            "r2q1rk1/pP1p2pp/Q4n2/bbp1p3/Np6/1B3NBn/pPPP1PPP/R3K2R b KQ - 0 1",
            4,
            422_333,
        ),
    ];
    for &(fen, depth, count) in cases {
        if !full {
            continue;
        }
        let mut pos = Position::from_fen(fen).unwrap();
        assert_eq!(perft(&mut pos, depth), count, "{fen}");
        assert_eq!(pos.fen(), fen);
    }
}

#[test]
fn parses_castling_promotion_and_king_takes_rook() {
    let mut pos = Position::from_fen("r3k2r/1P6/8/8/8/8/8/R3K2R w KQkq - 0 1").unwrap();
    assert!(pos.parse_uci("e1g1").is_some());
    assert_eq!(pos.parse_uci("e1h1"), pos.parse_uci("e1g1"));
    assert!(pos.parse_uci("b7a8n").is_some());
    assert_eq!(pos.parse_uci("b7b8"), None);
    assert_eq!(pos.parse_uci("e1e3"), None);
    // As in TS: "p" or "k" as a fifth letter matches nothing, any other
    // fifth character is ignored.
    assert_eq!(pos.parse_uci("b7b8p"), None);
    assert_eq!(pos.parse_uci("b7b8k"), None);
    let mut start = Position::start();
    assert_eq!(start.parse_uci("e2e4x"), start.parse_uci("e2e4"));
    assert_eq!(start.parse_uci(" E2E4 "), start.parse_uci("e2e4"));
    pos.play_uci("e1c1").unwrap();
    assert_eq!(pos.fen(), "r3k2r/1P6/8/8/8/8/8/2KR3R b kq - 1 1");
}

#[test]
fn ep_square_from_a_double_push() {
    let mut ep = Position::from_fen("4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1").unwrap();
    ep.play_uci("e2e4").unwrap();
    assert_eq!(ep.fen(), "4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 1");
    assert!(uci_moves(&mut ep).contains(&"d4e3".to_string()));
}

#[test]
fn forbids_castling_out_of_through_or_into_check() {
    let out = uci_moves(&mut Position::from_fen("4k3/8/8/8/8/8/4r3/R3K2R w KQ - 0 1").unwrap());
    assert!(!out.contains(&"e1g1".into()) && !out.contains(&"e1c1".into()));
    let through = uci_moves(&mut Position::from_fen("4k3/8/8/8/8/5r2/8/R3K2R w KQ - 0 1").unwrap());
    assert!(!through.contains(&"e1g1".into()) && through.contains(&"e1c1".into()));
    let into = uci_moves(&mut Position::from_fen("4k3/6r1/8/8/8/8/8/R3K2R w KQ - 0 1").unwrap());
    assert!(!into.contains(&"e1g1".into()));
    let both = uci_moves(&mut Position::from_fen("4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1").unwrap());
    assert!(both.contains(&"e1g1".into()) && both.contains(&"e1c1".into()));
    let b1 = uci_moves(&mut Position::from_fen("1r2k3/8/8/8/8/8/8/R3K3 w Q - 0 1").unwrap());
    assert!(b1.contains(&"e1c1".into()));
}

#[test]
fn detects_checkmate_stalemate_and_insufficient_material() {
    let mut mate = Position::from_fen("k7/1Q6/1K6/8/8/8/8/8 b - - 0 1").unwrap();
    assert_eq!(mate.game_status(), GameStatus::Checkmate);
    let mut stale = Position::from_fen("k7/8/1Q6/8/8/8/8/7K b - - 0 1").unwrap();
    assert_eq!(stale.game_status(), GameStatus::Stalemate);
    for (fen, expected) in [
        ("8/8/4k3/8/8/3K4/8/8 w - - 0 1", true),
        ("8/8/4k3/8/8/3KN3/8/8 w - - 0 1", true),
        ("8/8/4kb2/8/8/3KB3/8/8 w - - 0 1", true),
        ("8/5b2/4k3/8/8/3KB3/8/8 w - - 0 1", false),
        ("8/8/4k3/8/8/3KNN2/8/8 w - - 0 1", false),
        ("8/8/4k3/8/8/3KP3/8/8 w - - 0 1", false),
    ] {
        assert_eq!(
            Position::from_fen(fen).unwrap().is_insufficient_material(),
            expected,
            "{fen}"
        );
    }
}

#[test]
fn detects_threefold_repetition_and_the_fifty_move_rule() {
    let mut pos = Position::start();
    let shuffle = ["g1f3", "g8f6", "f3g1", "f6g8"];
    for m in shuffle {
        pos.play_uci(m).unwrap();
    }
    assert!(!pos.is_threefold_repetition());
    assert_eq!(pos.repetition_count(), 1);
    assert!(pos.is_repetition());
    for m in shuffle {
        pos.play_uci(m).unwrap();
    }
    assert!(pos.is_threefold_repetition());
    assert_eq!(pos.game_status(), GameStatus::Threefold);
    assert_eq!(pos.game_status().as_str(), "threefold");

    let mut fifty = Position::from_fen("8/8/4k3/8/8/3K4/8/7R w - - 99 80").unwrap();
    assert_eq!(fifty.game_status(), GameStatus::Ongoing);
    fifty.play_uci("h1h2").unwrap();
    assert_eq!(fifty.game_status(), GameStatus::Fifty);
    assert!(fifty.is_draw() && fifty.is_game_over());
}

#[test]
fn keeps_the_hash_consistent_through_make_unmake_and_null_moves() {
    let fen = "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1";
    let mut pos = Position::from_fen(fen).unwrap();
    let start = (pos.hash_lo, pos.hash_hi);
    for m in pos.legal_moves() {
        assert!(pos.make_move(m));
        let fresh = Position::from_fen(&pos.fen()).unwrap();
        assert_eq!((pos.hash_lo, pos.hash_hi), (fresh.hash_lo, fresh.hash_hi));
        pos.make_null();
        let fresh = Position::from_fen(&pos.fen()).unwrap();
        assert_eq!((pos.hash_lo, pos.hash_hi), (fresh.hash_lo, fresh.hash_hi));
        pos.unmake_null();
        pos.unmake_move();
    }
    assert_eq!((pos.hash_lo, pos.hash_hi), start);
    assert_eq!(pos.ply(), 0);
    assert_eq!(pos.fen(), fen);
}

#[test]
fn noisy_generation_is_captures_and_queen_promotions() {
    let pos = Position::from_fen("1r5k/P7/8/8/8/8/8/K7 w - - 0 1").unwrap();
    let mut noisy = Vec::new();
    pos.generate(&mut noisy, true);
    let uci: Vec<String> = noisy.into_iter().map(move_to_uci).collect();
    assert_eq!(uci, vec!["a7a8q", "a7b8q"]);
}

#[test]
fn reads_move_counters_like_js_number() {
    let fen = |h: &str, f: &str| {
        Position::from_fen(&format!("4k3/8/8/8/8/8/8/4K3 w - - {h} {f}"))
            .unwrap()
            .fen()
    };
    assert_eq!(fen("007", "+12"), "4k3/8/8/8/8/8/8/4K3 w - - 7 12");
    assert_eq!(fen("0", "0"), "4k3/8/8/8/8/8/8/4K3 w - - 0 1");
    assert_eq!(fen("-5", "-3"), "4k3/8/8/8/8/8/8/4K3 w - - -5 -3");
    assert_eq!(fen("abc", "xyz"), "4k3/8/8/8/8/8/8/4K3 w - - 0 1");
    assert_eq!(fen("1e2", "0x10"), "4k3/8/8/8/8/8/8/4K3 w - - 100 16");
}

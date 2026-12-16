//! Perft against the Chess Programming Wiki reference counts (the same cases
//! as src/lib/engines/daro/board.test.ts, shallower where the TS test is slow
//! in debug builds), FEN round trips and the answers of `get_daro_move` that need no search.

use daro_core::board::{perft, Position, START_FEN};
use daro_core::engine::{build_position, get_daro_move, Evaluation, MoveRequest};
use daro_core::search::TranspositionTable;

const CASES: &[(&str, &str, &[u64])] = &[
    ("start", START_FEN, &[20, 400, 8902, 197281]),
    (
        "kiwipete",
        "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
        &[48, 2039, 97862],
    ),
    (
        "position 3",
        "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1",
        &[14, 191, 2812, 43238],
    ),
    (
        "position 4",
        "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
        &[6, 264, 9467],
    ),
    (
        "position 4 mirrored",
        "r2q1rk1/pP1p2pp/Q4n2/bbp1p3/Np6/1B3NBn/pPPP1PPP/R3K2R b KQ - 0 1",
        &[6, 264, 9467],
    ),
    (
        "position 5",
        "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",
        &[44, 1486, 62379],
    ),
    (
        "position 6",
        "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10",
        &[46, 2079, 89890],
    ),
];

#[test]
fn perft_matches_reference_counts() {
    for (name, fen, counts) in CASES {
        let mut pos = Position::from_fen(fen).unwrap();
        for (i, &expected) in counts.iter().enumerate() {
            assert_eq!(
                perft(&mut pos, i as u32 + 1),
                expected,
                "{name} depth {}",
                i + 1
            );
        }
        assert_eq!(
            pos.fen(),
            Position::from_fen(fen).unwrap().fen(),
            "{name} restored"
        );
    }
}

#[test]
fn fen_round_trips() {
    for (_, fen, _) in CASES {
        assert_eq!(Position::from_fen(fen).unwrap().fen(), *fen);
    }
}

#[test]
fn en_passant_square_only_when_capturable() {
    let mut pos = Position::start();
    pos.play_uci("e2e4").unwrap();
    assert_eq!(
        pos.fen(),
        "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
    );
    for m in ["d7d5", "e4e5", "f7f5"] {
        pos.play_uci(m).unwrap();
    }
    assert_eq!(
        pos.fen(),
        "rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3"
    );
}

#[test]
fn invalid_input_is_an_error() {
    assert!(Position::from_fen("not a fen").is_err());
    assert!(Position::from_fen("8/8/8/8/8/8/8/8 w - - 0 1").is_err());
    let mut pos = Position::start();
    assert!(pos.play_uci("e2e5").is_err());
}

#[test]
fn castling_in_king_takes_rook_form() {
    let fen = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
    let mut pos = Position::from_fen(fen).unwrap();
    pos.play_uci("e1h1").unwrap();
    assert_eq!(pos.fen(), "r3k2r/8/8/8/8/8/8/R4RK1 b kq - 1 1");
}

#[test]
fn finished_games_and_bad_requests() {
    let mut tt = TranspositionTable::new(10);
    let moves: Vec<String> = ["f2f3", "e7e5", "g2g4", "d8h4"]
        .iter()
        .map(|s| s.to_string())
        .collect();
    assert_eq!(
        build_position(None, &moves).unwrap().fen(),
        "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3"
    );
    let req = |fen: Option<&str>, moves: &[String], elo: Option<f64>| MoveRequest {
        fen: fen.map(str::to_string),
        moves: moves.to_vec(),
        elo,
        seed: Some(1.0),
        ..MoveRequest::default()
    };
    let mated = get_daro_move(&req(None, &moves, None), &mut tt, None).unwrap();
    assert_eq!(mated.mv, None);
    assert_eq!(mated.evaluation, Evaluation::Mate(0));
    assert_eq!(mated.elo, 2350);

    let stalemate = get_daro_move(
        &req(Some("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"), &[], Some(1.0)),
        &mut tt,
        None,
    )
    .unwrap();
    assert_eq!(stalemate.mv, None);
    assert_eq!(stalemate.evaluation, Evaluation::Cp(0.0));
    assert_eq!(stalemate.elo, 375);

    assert!(get_daro_move(&req(None, &["e2e5".to_string()], None), &mut tt, None).is_err());
    assert!(get_daro_move(&req(Some("bad"), &[], None), &mut tt, None).is_err());
}

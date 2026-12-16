//! The tests of search.test.ts on the Rust search and `get_daro_move`.

use daro_core::board::{move_to_uci, Position};
use daro_core::engine::{get_daro_move, Evaluation, MoveRequest};
use daro_core::search::{is_mate_score, mate_in, SearchLimits, Searcher, TranspositionTable, MATE};
use daro_core::{evaluate, DARO_MAX_ELO};

fn table() -> TranspositionTable {
    TranspositionTable::new(TranspositionTable::DEFAULT_BITS)
}

fn request(fen: &str, nodes: Option<f64>) -> MoveRequest {
    MoveRequest {
        fen: Some(fen.to_string()),
        nodes,
        ..MoveRequest::default()
    }
}

fn delivers_mate(fen: &str, uci: &str) -> bool {
    let mut pos = Position::from_fen(fen).unwrap();
    pos.play_uci(uci).unwrap();
    pos.is_checkmate()
}

fn limits(depth: Option<i32>, nodes: Option<f64>, time_ms: Option<f64>) -> SearchLimits {
    SearchLimits {
        depth,
        nodes,
        time_ms,
    }
}

const MATE_IN_ONE: [&str; 5] = [
    "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
    "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
    "k7/8/1K6/8/8/8/8/7R w - - 0 1",
    "k7/2P5/1K6/8/8/8/8/8 w - - 0 1",
];

// Mate in two, checked with Stockfish 17 (search.test.ts).
const MATE_IN_TWO: [(&str, &str); 4] = [
    (
        "r2qkb1r/pp2nppp/3p4/2pNN1B1/2BnP3/3P4/PPP2PPP/R2bK2R w KQkq - 1 1",
        "d5f6",
    ),
    (
        "1rb4r/pkPp3p/1b1P3n/1Q6/N3Pp2/8/P1P3PP/7K w - - 1 1",
        "b5d5",
    ),
    (
        "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 1",
        "b3b8",
    ),
    ("6k1/pp4p1/2p5/2bp4/8/P5Pb/1P3rrP/2BRRN1K b - - 0 1", "g2g1"),
];

#[test]
fn finds_mate_in_one() {
    let mut tt = table();
    for fen in MATE_IN_ONE {
        let r = get_daro_move(&request(fen, Some(200_000.0)), &mut tt, None).unwrap();
        let mv = r.mv.clone().expect(fen);
        assert!(delivers_mate(fen, &mv), "{fen} {mv}");
        let white = fen.split(' ').nth(1) == Some("w");
        assert_eq!(
            r.evaluation,
            Evaluation::Mate(if white { 1 } else { -1 }),
            "{fen}"
        );
        assert_eq!(r.elo, DARO_MAX_ELO);
    }
}

#[test]
fn finds_mate_in_two() {
    for (fen, first) in MATE_IN_TWO {
        let mut pos = Position::from_fen(fen).unwrap();
        let mut tt = table();
        let r = Searcher::new(&mut pos, &mut tt).search(&limits(None, Some(2_000_000.0), None));
        assert_eq!(move_to_uci(r.best_move), first, "{fen}");
        assert_eq!(r.info.mate, Some(2), "{fen}");
        assert_eq!(r.info.score, MATE - 3, "{fen}");
    }
}

#[test]
fn wins_material_in_a_simple_tactic() {
    let mut pos = Position::from_fen("q3k3/8/8/3N4/8/8/8/4K3 w - - 0 1").unwrap();
    let mut tt = table();
    let r = Searcher::new(&mut pos, &mut tt).search(&limits(Some(5), None, None));
    assert_eq!(move_to_uci(r.best_move), "d5c7");
    let hanging = "4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1";
    let r = get_daro_move(&request(hanging, Some(50_000.0)), &mut tt, None).unwrap();
    assert_eq!(r.mv.as_deref(), Some("d2d5"));
}

#[test]
fn respects_node_and_time_limits() {
    let mut pos = Position::start();
    let start_fen = pos.fen();
    let mut tt = table();
    let mut searcher = Searcher::new(&mut pos, &mut tt);
    let by_nodes = searcher.search(&limits(None, Some(20_000.0), None));
    assert!(by_nodes.info.nodes < 25_000, "{}", by_nodes.info.nodes);
    assert_ne!(by_nodes.best_move, 0);
    // The partial iteration's work is counted.
    assert!(by_nodes.info.nodes >= 20_000);

    let started = std::time::Instant::now();
    let by_time = searcher.search(&limits(None, None, Some(150.0)));
    assert!(started.elapsed().as_millis() < 1000);
    assert!(by_time.info.depth > 1);

    // Without a clock a time limit never hits; a node cap still does, at the
    // first check (every 1024 nodes, as in TS).
    let mut no_clock = searcher.with_clock(None);
    let r = no_clock.search(&limits(Some(12), Some(1.0), Some(0.0)));
    assert!(r.info.depth > 1 && r.info.depth < 12, "{}", r.info.depth);
    assert_eq!(r.info.nodes, 1024);
    drop(no_clock);
    assert_eq!(pos.fen(), start_fen);
}

#[test]
fn depth_one_always_completes() {
    let mut pos = Position::start();
    let mut tt = table();
    // A zero node cap still completes depth 1, then stops at the first check.
    let r = Searcher::new(&mut pos, &mut tt).search(&limits(Some(12), Some(0.0), None));
    assert!(r.info.depth >= 1 && r.info.depth < 12);
    assert_eq!(r.info.nodes, 1024);
    assert!(pos.legal_moves().contains(&r.best_move));
    let mut tt = table();
    let r = Searcher::new(&mut pos, &mut tt).search(&limits(Some(0), None, None));
    assert_eq!(r.info.depth, 0);
    assert_eq!(r.best_move, pos.legal_moves()[0]);
    assert_eq!(r.info.pv, vec![r.best_move]);
}

#[test]
fn reports_draws_and_finished_games() {
    let mut tt = table();
    let mated = get_daro_move(
        &request("k7/1Q6/1K6/8/8/8/8/8 b - - 0 1", None),
        &mut tt,
        None,
    )
    .unwrap();
    assert_eq!(mated.mv, None);
    assert_eq!(mated.evaluation, Evaluation::Mate(0));
    let stalemate = get_daro_move(
        &request("k7/8/1Q6/8/8/8/8/7K b - - 0 1", None),
        &mut tt,
        None,
    )
    .unwrap();
    assert_eq!(stalemate.mv, None);
    assert_eq!(stalemate.evaluation, Evaluation::Cp(0.0));
    // Insufficient material is over too (gameStatus in engine.ts).
    let bare = get_daro_move(
        &request("4k3/8/8/8/8/8/8/4K3 w - - 0 1", None),
        &mut tt,
        None,
    )
    .unwrap();
    assert_eq!(bare.mv, None);
    assert_eq!(bare.evaluation, Evaluation::Cp(0.0));
    // The searcher itself on a position without moves.
    let mut pos = Position::from_fen("k7/1Q6/1K6/8/8/8/8/8 b - - 0 1").unwrap();
    let r = Searcher::new(&mut pos, &mut tt).search(&SearchLimits::default());
    assert_eq!(
        (r.best_move, r.info.score, r.info.mate),
        (0, -MATE, Some(0))
    );
    assert!(r.info.pv.is_empty());
}

#[test]
fn reports_evaluations_from_whites_point_of_view() {
    let mut tt = table();
    for fen in [
        "4k3/8/8/3q4/8/8/8/4K3 w - - 0 1",
        "4k3/8/8/3q4/8/8/8/4K3 b - - 0 1",
    ] {
        let r = get_daro_move(&request(fen, Some(20_000.0)), &mut tt, None).unwrap();
        match r.evaluation {
            Evaluation::Cp(cp) => assert!(cp < -500.0, "{fen} {cp}"),
            Evaluation::Mate(m) => panic!("{fen} mate {m}"),
        }
    }
}

#[test]
fn scores_the_start_position_near_zero_and_symmetrically() {
    assert!(evaluate(&Position::start()).abs() < 30);
    let a = Position::from_fen("r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3")
        .unwrap();
    let mirrored =
        Position::from_fen("rnbqkb1r/pppp1ppp/5n2/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR b KQkq - 2 3")
            .unwrap();
    assert_eq!(evaluate(&a), evaluate(&mirrored));
}

#[test]
fn converts_mate_scores_to_moves() {
    assert_eq!(mate_in(MATE - 1), Some(1));
    assert_eq!(mate_in(MATE - 3), Some(2));
    assert_eq!(mate_in(-(MATE - 2)), Some(-1));
    assert_eq!(mate_in(-(MATE - 3)), Some(-2));
    assert_eq!(mate_in(150), None);
    assert!(is_mate_score(MATE - 511) && !is_mate_score(MATE - 513));
}

#[test]
fn shared_table_and_clear_keep_results_sane() {
    // The table clear of TS only resets the flags; a cleared table must give
    // the same search as a fresh one.
    let fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
    let run = |tt: &mut TranspositionTable| {
        let mut pos = Position::from_fen(fen).unwrap();
        Searcher::new(&mut pos, tt).search(&limits(Some(5), Some(50_000.0), None))
    };
    let mut fresh = table();
    let a = run(&mut fresh);
    let mut used = table();
    let mut other = Position::start();
    Searcher::new(&mut other, &mut used).search(&limits(Some(5), None, None));
    used.clear();
    let mut b = run(&mut used);
    b.info.time_ms = a.info.time_ms;
    for (x, y) in b.iterations.iter_mut().zip(&a.iterations) {
        x.time_ms = y.time_ms;
    }
    assert_eq!(a, b);
}

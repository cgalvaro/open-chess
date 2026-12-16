//! The human model (human.rs) against values computed with the TS engine
//! (`profileForElo` and `getDaroMove` of human.ts and engine.ts under tsx),
//! plus the properties `levels.test.ts` checks, on the native build.

use daro_core::board::Position;
use daro_core::engine::{get_daro_move, get_daro_move_traced, Evaluation, MoveRequest};
use daro_core::human::{
    clamp_elo, opening_bonus, profile_for_elo, StrengthProfile, ANCHORS, MATE_GUARD_ELO,
};
use daro_core::rng::{gaussian, hash_string, Rng};
use daro_core::search::TranspositionTable;
use daro_core::{DARO_MAX_ELO, DARO_MIN_ELO};

fn table() -> TranspositionTable {
    TranspositionTable::new(TranspositionTable::DEFAULT_BITS)
}

fn request(fen: Option<&str>, moves: &[&str], elo: f64, seed: f64) -> MoveRequest {
    MoveRequest {
        fen: fen.map(str::to_string),
        moves: moves.iter().map(|m| m.to_string()).collect(),
        elo: Some(elo),
        seed: Some(seed),
        ..MoveRequest::default()
    }
}

#[allow(clippy::too_many_arguments)]
fn profile(
    elo: i32,
    depth: f64,
    nodes: f64,
    noise: f64,
    overlook: f64,
    hang: f64,
    opening_bias: f64,
    mate_guard: bool,
) -> StrengthProfile {
    StrengthProfile {
        elo,
        full: false,
        depth,
        nodes,
        noise,
        overlook,
        hang,
        opening_bias,
        mate_guard,
    }
}

#[test]
fn profiles_are_the_ts_profiles_bit_for_bit() {
    // JSON.stringify(profileForElo(elo)) in Node.
    let cases = [
        (
            375.0,
            profile(375, 1.0, 3000.0, 420.0, 0.7, 1.0, 1.2, false),
        ),
        (
            400.0,
            profile(
                400,
                1.0,
                3000.0,
                375.0,
                0.649_999_999_999_999_9,
                1.0,
                1.15,
                false,
            ),
        ),
        (
            1000.0,
            profile(1000, 2.0, 10000.0, 60.0, 0.13, 0.3, 0.9, true),
        ),
        (
            1575.0,
            profile(1575, 3.425, 38000.0, 26.5, 0.044, 0.0065, 0.5, true),
        ),
        (
            2000.0,
            profile(
                2000,
                5.333_333_333_333_333,
                146_667.0,
                8.75,
                0.011_666_666_666_666_667,
                0.0,
                0.175,
                true,
            ),
        ),
        (
            2349.0,
            profile(
                2349,
                6.496_666_666_666_666,
                239_733.0,
                0.025_000_000_000_000_355,
                0.000_033_333_333_333_333_13,
                0.0,
                0.000_500_000_000_000_000_4,
                true,
            ),
        ),
        (
            f64::NAN,
            profile(375, 1.0, 3000.0, 420.0, 0.7, 1.0, 1.2, false),
        ),
        (
            374.5,
            profile(375, 1.0, 3000.0, 420.0, 0.7, 1.0, 1.2, false),
        ),
        (
            1999.5,
            profile(
                2000,
                5.333_333_333_333_333,
                146_667.0,
                8.75,
                0.011_666_666_666_666_667,
                0.0,
                0.175,
                true,
            ),
        ),
    ];
    for (elo, want) in cases {
        let got = profile_for_elo(elo);
        assert_eq!(got, want, "{elo}");
        for (a, b) in [
            (got.depth, want.depth),
            (got.noise, want.noise),
            (got.overlook, want.overlook),
            (got.hang, want.hang),
            (got.opening_bias, want.opening_bias),
        ] {
            assert_eq!(a.to_bits(), b.to_bits(), "{elo}");
        }
    }
    let full = profile_for_elo(2350.0);
    assert!(full.full && full.mate_guard && full.nodes.is_infinite());
    assert_eq!(profile_for_elo(5000.0).elo, DARO_MAX_ELO);
    assert_eq!(clamp_elo(100.0), DARO_MIN_ELO);
    assert_eq!(clamp_elo(f64::INFINITY), DARO_MIN_ELO);
}

#[test]
fn maps_elo_to_knobs_monotonically() {
    // levels.test.ts: "maps Elo to knobs monotonically and clamps the range".
    let mut previous = profile_for_elo(f64::from(DARO_MIN_ELO));
    let mut elo = DARO_MIN_ELO + 50;
    while elo < DARO_MAX_ELO {
        let p = profile_for_elo(f64::from(elo));
        assert!(!p.full);
        assert!(p.depth >= previous.depth, "{elo}");
        assert!(p.noise <= previous.noise, "{elo}");
        assert!(p.overlook <= previous.overlook, "{elo}");
        assert_eq!(p.mate_guard, elo >= MATE_GUARD_ELO);
        previous = p;
        elo += 50;
    }
    assert_eq!(ANCHORS[0].elo, DARO_MIN_ELO);
}

#[test]
fn opening_bonus_rewards_natural_moves() {
    let mut pos = Position::start();
    let bonus = |pos: &mut Position, uci: &str| {
        let m = pos.parse_uci(uci).unwrap();
        opening_bonus(pos, m)
    };
    assert_eq!(bonus(&mut pos, "e2e4"), 30.0);
    assert_eq!(bonus(&mut pos, "e2e3"), 20.0);
    assert_eq!(bonus(&mut pos, "c2c4"), 8.0);
    assert_eq!(bonus(&mut pos, "f2f3"), -15.0);
    assert_eq!(bonus(&mut pos, "a2a3"), -10.0);
    assert_eq!(bonus(&mut pos, "g1f3"), 30.0);
    assert_eq!(bonus(&mut pos, "g1h3"), -5.0);
    let mut later =
        Position::from_fen("r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 10")
            .unwrap();
    // Move 10 fades to 3/5; the king walk is -45.
    assert_eq!(bonus(&mut later, "e1e2"), -45.0 * 3.0 / 5.0);
    let mut late = Position::from_fen("8/8/8/8/8/8/4K3/7k w - - 0 13").unwrap();
    assert_eq!(bonus(&mut late, "e2e3"), 0.0);
}

/// fen, moves, elo, seed, then the TS move, evaluation, depth and nodes.
type Case<'a> = (
    Option<&'a str>,
    &'a [&'a str],
    f64,
    f64,
    &'a str,
    Evaluation,
    i32,
    u64,
);

#[test]
fn moves_equal_the_ts_engine() {
    // getDaroMove of engine.ts (timeMs left out).
    let mut tt = table();
    let cases: [Case; 6] = [
        (
            None,
            &["e2e4"],
            800.0,
            3.0,
            "b8c6",
            Evaluation::Cp(50.0),
            2,
            781,
        ),
        (None, &[], 400.0, 7.0, "g1h3", Evaluation::Cp(9.0), 1, 20),
        (
            Some("r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4"),
            &[],
            600.0,
            1.0,
            "h5f7",
            Evaluation::Mate(1),
            1,
            0,
        ),
        (
            Some("r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4"),
            &[],
            375.0,
            2.0,
            "h5f7",
            Evaluation::Mate(1),
            1,
            198,
        ),
        (
            Some("r2q1rk1/pp2bppp/2n1bn2/3p4/3P4/2NBBN2/PP3PPP/R2Q1RK1 w - - 4 11"),
            &[],
            1500.0,
            11.0,
            "d1e2",
            Evaluation::Cp(0.0),
            2,
            35141,
        ),
        (
            Some("8/5pk1/6p1/8/3R4/6P1/5PKP/2r5 b - - 0 40"),
            &[],
            2000.0,
            5.0,
            "c1c2",
            Evaluation::Cp(83.0),
            5,
            19852,
        ),
    ];
    for (fen, moves, elo, seed, mv, evaluation, depth, nodes) in cases {
        let r = get_daro_move(&request(fen, moves, elo, seed), &mut tt, None).unwrap();
        assert_eq!(r.mv.as_deref(), Some(mv), "{fen:?} {elo}");
        assert_eq!(r.pv, vec![mv.to_string()]);
        assert_eq!(r.evaluation, evaluation, "{fen:?} {elo}");
        assert_eq!((r.depth, r.nodes, r.elo), (depth, nodes, elo as i32));
    }
}

#[test]
fn is_deterministic_for_a_seed_and_varies_between_seeds() {
    let mut tt = table();
    let fen = Some("r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3");
    for elo in [400.0, 800.0, 1200.0] {
        let a = get_daro_move(&request(fen, &[], elo, 42.0), &mut tt, None).unwrap();
        // A search in between must not change the next answer (table cleared).
        let full = MoveRequest {
            nodes: Some(20_000.0),
            ..MoveRequest::default()
        };
        get_daro_move(&full, &mut tt, None).unwrap();
        let b = get_daro_move(&request(fen, &[], elo, 42.0), &mut tt, None).unwrap();
        assert_eq!(a, b);
    }
    let moves: std::collections::HashSet<_> = (0..20)
        .map(|seed| {
            get_daro_move(&request(fen, &[], 500.0, f64::from(seed)), &mut tt, None)
                .unwrap()
                .mv
        })
        .collect();
    assert!(moves.len() > 1);
}

#[test]
fn never_misses_mate_in_one_from_the_guard_level() {
    let mut tt = table();
    let fens = [
        "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
        "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
        "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
    ];
    let mut missed_at_min = 0;
    for fen in fens {
        for seed in 0..30 {
            for elo in [MATE_GUARD_ELO, 900, 1300] {
                let mv = get_daro_move(
                    &request(Some(fen), &[], f64::from(elo), f64::from(seed)),
                    &mut tt,
                    None,
                )
                .unwrap()
                .mv
                .unwrap();
                let mut pos = Position::from_fen(fen).unwrap();
                pos.play_uci(&mv).unwrap();
                assert!(pos.is_checkmate(), "{fen} {elo} {seed}");
            }
            let low = get_daro_move(
                &request(Some(fen), &[], f64::from(DARO_MIN_ELO), f64::from(seed)),
                &mut tt,
                None,
            )
            .unwrap()
            .mv
            .unwrap();
            let mut pos = Position::from_fen(fen).unwrap();
            pos.play_uci(&low).unwrap();
            if !pos.is_checkmate() {
                missed_at_min += 1;
            }
        }
    }
    assert!(missed_at_min > 0 && missed_at_min < 45, "{missed_at_min}");
}

#[test]
fn prefers_natural_developing_moves_in_the_opening() {
    let mut tt = table();
    let natural = ["e2e4", "d2d4", "g1f3", "b1c3", "c2c4", "e2e3", "d2d3"];
    let count = (0..40)
        .filter(|&seed| {
            let mv = get_daro_move(&request(None, &[], 600.0, f64::from(seed)), &mut tt, None)
                .unwrap()
                .mv
                .unwrap();
            natural.contains(&mv.as_str())
        })
        .count();
    assert!(count >= 30, "{count}");
}

#[test]
fn trace_holds_every_candidate_and_the_seeded_stream() {
    let mut tt = table();
    let req = request(None, &["e2e4"], 800.0, 3.0);
    let mut trace = Vec::new();
    let r = get_daro_move_traced(&req, &mut tt, None, Some(&mut trace)).unwrap();
    assert_eq!(trace.len(), 20);
    // The chosen move has the highest value.
    let best = trace.iter().fold(
        f64::NEG_INFINITY,
        |acc, c| if c.value > acc { c.value } else { acc },
    );
    let chosen = trace.iter().find(|c| c.value == best).unwrap();
    assert_eq!(Some(daro_core::move_to_uci(chosen.mv)), r.mv);
    // Each sample is gaussian() of the seeded stream at its recorded draw.
    let mut pos = Position::start();
    pos.play_uci("e2e4").unwrap();
    let seed = hash_string(&pos.fen(), 3);
    for c in &trace {
        let mut rng = Rng::new(seed);
        for _ in 0..c.gaussian_draw {
            rng.next_u32();
        }
        assert_eq!(gaussian(&mut rng).to_bits(), c.gaussian.to_bits());
    }
}

#[test]
fn hangs_material_far_more_at_the_lowest_level() {
    // levels.test.ts: positions from a game between two 900 players, then
    // the share of moves losing 200 or more against a depth-3 search.
    use daro_core::search::{SearchLimits, Searcher};
    let mut tt = table();
    let mut moves: Vec<String> = Vec::new();
    let mut fens = Vec::new();
    let mut pos = Position::start();
    for ply in 0..80 {
        if fens.len() >= 40 || !pos.has_legal_move() || pos.is_draw() {
            break;
        }
        let seed = if ply % 2 == 0 { 1.0 } else { 2.0 } + moves.len() as f64;
        let req = MoveRequest {
            moves: moves.clone(),
            elo: Some(900.0),
            seed: Some(seed),
            ..MoveRequest::default()
        };
        let mv = get_daro_move(&req, &mut tt, None).unwrap().mv.unwrap();
        pos.play_uci(&mv).unwrap();
        moves.push(mv);
        if ply >= 6 && pos.has_legal_move() && !pos.is_draw() {
            fens.push(pos.fen());
        }
    }
    let mut blunder_rate = |elo: f64| {
        let mut blunders = 0;
        for (i, fen) in fens.iter().enumerate() {
            let mut p = Position::from_fen(fen).unwrap();
            let mut t = table();
            let best = Searcher::new(&mut p, &mut t).search(&SearchLimits {
                depth: Some(3),
                ..SearchLimits::default()
            });
            let mv = get_daro_move(&request(Some(fen), &[], elo, i as f64), &mut tt, None)
                .unwrap()
                .mv
                .unwrap();
            let mut after = Position::from_fen(fen).unwrap();
            after.play_uci(&mv).unwrap();
            let mut t = table();
            let reply = Searcher::new(&mut after, &mut t).search(&SearchLimits {
                depth: Some(2),
                ..SearchLimits::default()
            });
            if best.info.score + reply.info.score >= 200 {
                blunders += 1;
            }
        }
        f64::from(blunders) / fens.len() as f64
    };
    let low = blunder_rate(f64::from(DARO_MIN_ELO));
    let high = blunder_rate(1300.0);
    assert!(low > 0.08 && low > high * 2.0, "{low} {high}");
}

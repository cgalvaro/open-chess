# Reference outputs for Maia-2 rapid from the MIT CSSLab/maia2 code: its
# board_to_tensor, get_all_possible_moves, create_elo_dict, map_to_category
# and mirror_move (maia2/utils.py) and the masked softmax and value mapping
# of maia2/inference.py, with onnxruntime in place of torch. torch is
# replaced by a tiny numpy stand-in so board_to_tensor runs unchanged.
# Writes src/lib/bots/maia/maia2.reference.json, which the TypeScript
# encoding must reproduce (encoding.test.ts, model.test.ts).
#
# Usage (python-chess, numpy and onnxruntime installed):
#   curl -O https://raw.githubusercontent.com/CSSLab/maia2/f2a55e6d616907c092aad73cde7db9fbcb863515/maia2/utils.py
#   python3 -I scripts/maia/reference-maia2.py <dir with utils.py> \
#     public/maia/maia2-rapid.onnx src/lib/bots/maia/maia2.reference.json
import sys, types, json, hashlib
import numpy as np
SRC = sys.argv[1]; MODEL = sys.argv[2]; OUT = sys.argv[3]
fake = types.ModuleType("torch"); fake.float32 = np.float32
fake.zeros = lambda shape, dtype=None: np.zeros(shape, dtype=dtype)
sys.modules["torch"] = fake
for m in ("pyzstd", "yaml"): sys.modules[m] = types.ModuleType(m)
import importlib.util
spec = importlib.util.spec_from_file_location("maia2utils", SRC + "/utils.py")
u = importlib.util.module_from_spec(spec); spec.loader.exec_module(u)
import chess, onnxruntime as ort

all_moves = u.get_all_possible_moves()
moves_dict = {m: i for i, m in enumerate(all_moves)}
elo_dict = u.create_elo_dict()
sess = ort.InferenceSession(MODEL)

POSITIONS = [
  ("start", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"),
  ("after 1.e4", "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"),
  ("white castling", "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 6 8"),
  ("black castling", "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R b KQkq - 6 8"),
  ("white promotes", "8/P7/8/8/8/8/6k1/4K3 w - - 0 60"),
  ("black promotes", "8/8/8/8/8/4k3/7p/1K6 b - - 0 60"),
  ("white en passant", "rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3"),
  ("black en passant", "rnbqkbnr/pppp1ppp/8/8/3PpP2/8/PPP1P1PP/RNBQKBNR b KQkq f3 0 3"),
  ("mate in one", "r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4"),
  ("hanging queen", "rnb1kbnr/ppp2ppp/8/3qp3/8/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 4"),
  ("giuoco piano", "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7"),
  ("black middlegame", "r2q1rk1/pp2bppp/2n1bn2/3p4/3P4/2NBBN2/PP3PPP/R2Q1RK1 b - - 5 11"),
]
ELOS = [800, 1500, 2200]
cases = []
for name, fen in POSITIONS:
  for elo in ELOS:
    black = fen.split(" ")[1] == "b"
    board = chess.Board(fen).mirror() if black else chess.Board(fen)
    planes = u.board_to_tensor(board).astype(np.float32)[None]
    bucket = u.map_to_category(elo, elo_dict)
    res = sess.run(None, {"boards": planes, "elo_self": np.array([bucket], np.int64), "elo_oppo": np.array([bucket], np.int64)})
    r = dict(zip([o.name for o in sess.get_outputs()], res))
    logits = r["logits_maia"][0].astype(np.float64)
    idx = [moves_dict[m.uci()] for m in board.legal_moves]
    l = logits[idx]; e = np.exp(l - l.max()); p = e / e.sum()
    pol = sorted(((u.mirror_move(all_moves[i]) if black else all_moves[i], float(pp)) for i, pp in zip(idx, p)), key=lambda x: -x[1])
    v = float(np.clip(r["logits_value"].reshape(-1)[0] / 2 + 0.5, 0, 1))
    win = 1 - v if black else v
    cases.append({"name": name, "fen": fen, "elo": elo, "bucket": bucket, "whiteWin": round(win, 6), "policy": [[m, round(q, 7)] for m, q in pol]})
    print(f"{name:18s} {elo}  {pol[0][0]} {pol[0][1]:.4f}  {pol[1][0]} {pol[1][1]:.4f}  win {win:.3f}")
out = {
  "source": "scripts/maia/reference-maia2.py: CSSLab/maia2 f2a55e6 maia2/utils.py (encoding, vocabulary, Elo buckets) and the masked softmax of maia2/inference.py, onnxruntime " + ort.__version__ + " (Python, CPU), model public/maia/maia2-rapid.onnx sha256 027ddb8c...ccfc9",
  "vocabularySha256": hashlib.sha256("\n".join(all_moves).encode()).hexdigest(),
  "vocabularyCount": len(all_moves),
  "cases": cases,
}
open(OUT, "w").write(json.dumps(out, separators=(",", ":")) + "\n")
print(len(all_moves), "moves")

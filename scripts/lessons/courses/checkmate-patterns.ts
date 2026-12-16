import type { CourseSource } from "../../../src/lib/lessons/build";

export const checkmatePatterns: CourseSource = {
  id: "checkmate-patterns",
  title: "Checkmate patterns",
  summary:
    "Four mating nets worth knowing by heart: the smothered mate, Anastasia's mate, the Arabian mate and Boden's mate. Recognise the shape and the attack nearly plays itself.",
  group: "tactics",
  level: "beginner",
  order: 2,
  lessons: [
    {
      slug: "smothered",
      title: "Smothered mate: the knight in the corner",
      goal: "Learn the smothered mate. When a king sits in the corner behind its own rook and pawns, a knight check cannot be answered. You will sacrifice the queen to force the rook into the corner and finish with the knight.",
      side: "white",
      startFen: "4r2k/6pp/8/6N1/8/1Q6/6PP/6K1 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Check, double check, queen sacrifice",
          moves: [
            {
              move: "Nf7+",
              text: "A knight check that the king cannot answer by capturing: the queen on b3 guards f7. The king has one square, g8.",
              arrows: "g5f7:best b3f7",
              squares: "h8:key",
              mistakes: [
                {
                  move: "Qg8+",
                  why: "The queen is given away too soon. Nothing guards g8 yet, so the king simply takes it.",
                  refutation: "Kxg8",
                },
              ],
            },
            { move: "Kg8", text: "The only legal move." },
            {
              move: "Nh6+",
              text: "A double check: the knight and the queen both give check, so the king must move. It can only go back to h8 (or to f8, which allows Qf7#).",
              arrows: "h6g8:best b3g8:best",
              squares: "h8:hint f8:hint",
            },
            { move: "Kh8", text: "The king goes back to the corner." },
            {
              move: "Qg8+",
              text: "The queen sacrifice! The knight on h6 guards g8, so the king cannot take. Only the rook can capture.",
              arrows: "b3g8:best h6g8",
              squares: "g8:key",
            },
            { move: "Rxg8", text: "Forced. The rook now blocks its own king." },
            {
              move: "Nf7#",
              text: "Smothered mate! The king is boxed in by its own rook and pawns, and nothing can capture the knight.",
              arrows: "h6f7:best",
              squares: "h8:bad g8:bad g7:bad h7:bad",
            },
          ],
        },
      ],
      takeaways: [
        "A smothered mate is a knight check against a king boxed in by its own pieces.",
        "Sacrifice the queen on g8 to drag the rook next to its king.",
        "Look for it when the king sits in the corner behind pawns on g7 and h7.",
      ],
    },
    {
      slug: "anastasia",
      title: "Anastasia's mate: knight and rook",
      goal: "Learn Anastasia's mate. A knight takes away the squares next to the king, the king's own pawn blocks another, and a rook finishes on an open file. You will play it against a king that castled on the kingside.",
      side: "white",
      startFen: "5rk1/5pp1/8/3N4/8/8/6K1/R7 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Ne7+ and Rh1",
          moves: [
            {
              move: "Ne7+",
              text: "Check. The knight on e7 also covers g6 and g8, two squares the king would like to use. The rook on f8 blocks f8.",
              arrows: "d5e7:best e7g6 e7g8",
              squares: "g6:key g8:key",
              mistakes: [
                {
                  move: "Nf6+",
                  why: "A check that gives the knight away: the pawn on g7 simply takes it.",
                  refutation: "gxf6",
                },
              ],
            },
            {
              move: "Kh8",
              text: "The king goes to the corner. Kh7 loses to the same mate.",
            },
            {
              move: "Rh1#",
              text: "Checkmate! The rook uses the open h-file. The knight guards g8 and g6, and the king's own pawn on g7 takes the last square.",
              arrows: "a1h1:best",
              squares: "g7:bad g8:bad h7:bad",
            },
          ],
        },
      ],
      takeaways: [
        "Anastasia's mate needs a knight, a rook and an open h-file (or a-file).",
        "The king's own pawn on g7 helps to trap it.",
        "Check with the knight first, then bring the rook to the open file.",
      ],
    },
    {
      slug: "arabian",
      title: "The Arabian mate: rook and knight in the corner",
      goal: "Learn the Arabian mate. A king in the corner is mated by a rook next to it, supported by a knight two squares away. You will play the knight first, so that the rook's check on h7 cannot be taken.",
      side: "white",
      startFen: "7k/3R4/6p1/8/4N3/8/8/6K1 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Knight to f6, rook to h7",
          moves: [
            {
              move: "Nf6",
              text: "A quiet move. The knight now guards h7 and g8. The rook on d7 already takes g7, so the king has no squares at all.",
              arrows: "e4f6:best f6h7 f6g8 d7g7",
              squares: "h7:key g8:key g7:key",
              mistakes: [
                {
                  move: "Rh7+",
                  why: "The rook is not guarded yet, so the king takes it. The knight must go to f6 first.",
                  refutation: "Kxh7",
                },
              ],
            },
            {
              move: "g5",
              text: "Black has no king move, so a pawn must move.",
            },
            {
              move: "Rh7#",
              text: "Checkmate! The rook on h7 is guarded by the knight, so the king cannot take it. g8 is covered by the knight and g7 by the rook.",
              arrows: "d7h7:best f6h7",
              squares: "g8:bad g7:bad",
            },
          ],
        },
      ],
      takeaways: [
        "The Arabian mate: rook on h7 next to the king, knight on f6 guarding it.",
        "Play the knight first, then give the rook check.",
        "A rook on the 7th rank takes squares away from a king in the corner.",
      ],
    },
    {
      slug: "boden",
      title: "Boden's mate: two crossing bishops",
      goal: "Learn Boden's mate. Two bishops on crossing diagonals mate a king on the queenside, once its own pieces block the escape squares. You will sacrifice the queen to open the diagonal for the second bishop.",
      side: "white",
      startFen: "2kr4/pp1n1ppp/2p5/8/4QB2/8/5PPP/5BK1 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Queen sacrifice on c6",
          moves: [
            {
              move: "Qxc6+",
              text: "Sacrifice the queen on c6! The b7 pawn is the only piece that can take, and when it does it leaves b7 empty for the bishop's check.",
              arrows: "e4c6:best f1a6 f4c7 f4b8",
              squares: "b7:key c7:key b8:key",
            },
            {
              move: "bxc6",
              text: "Black has to take. The bishop on f4 already covers c7 and b8.",
            },
            {
              move: "Ba6#",
              text: "Boden's mate! The bishop on a6 checks along the diagonal. The other bishop covers c7 and b8, and the knight and rook block d7 and d8.",
              arrows: "f1a6:best f4b8:best",
              squares: "b8:bad c7:bad d7:bad d8:bad b7:bad",
            },
          ],
        },
      ],
      takeaways: [
        "Boden's mate uses two bishops on crossing diagonals.",
        "The king's own pieces on d7 and d8 take away its last squares.",
        "A queen sacrifice that pulls the b7 pawn away opens the diagonal.",
      ],
    },
  ],
};

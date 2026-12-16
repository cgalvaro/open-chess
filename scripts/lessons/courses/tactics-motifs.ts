import type { CourseSource } from "../../../src/lib/lessons/build";

export const tacticsMotifs: CourseSource = {
  id: "tactics-motifs",
  title: "More tactical motifs",
  summary:
    "Four ideas that win material or mate: deflection, overloaded defenders, the in-between move and the x-ray. Each lesson shows one clear example to learn the shape.",
  group: "tactics",
  level: "intermediate",
  order: 3,
  lessons: [
    {
      slug: "deflection",
      title: "Deflection: drag the defender away",
      goal: "Learn deflection: force a guarding piece to leave its post so that the square, or the piece, it protected falls. You will play as Black and use a rook sacrifice to pull a knight away from the back rank.",
      side: "black",
      startFen: "4r3/pp2r1k1/6p1/3Q1b2/5b2/P4N2/1PP2P2/4RK2 b - - 1 1",
      lines: [
        {
          id: "main",
          title: "Check, then the rook sacrifice",
          moves: [
            {
              move: "Bh3+",
              text: "First a check that pushes the king off f1. The bishop on h3 now covers f1 and g2, so the king has one square.",
              arrows: "f5h3:best h3f1",
              squares: "g1:hint",
              mistakes: [
                {
                  move: "Rxe1+",
                  why: "Taking at once fails: the king is still on f1. White takes with the knight and Black has just lost a rook.",
                  refutation: "Nxe1",
                },
              ],
            },
            {
              move: "Kg1",
              text: "The only square. Ke2 is covered by the rooks and f1 by the bishop.",
            },
            {
              move: "Rxe1+",
              text: "The deflection. The knight on f3 is the only piece guarding e1, so offer it a rook. It has to take.",
              arrows: "e7e1:best f3e1",
              squares: "e1:key",
            },
            {
              move: "Nxe1",
              text: "Forced. The king cannot capture, and h2 is covered by the bishop on f4.",
            },
            {
              move: "Rxe1#",
              text: "Checkmate! The knight left f3, so e1 has no defender. The bishops cover f1, g2 and h2, and the rook covers the rest.",
              arrows: "e8e1:best",
              squares: "f1:bad g2:bad h2:bad h1:bad",
            },
          ],
        },
      ],
      takeaways: [
        "Deflection: force a defender to leave the square it guards.",
        "Find the one piece that guards a key square, then offer it something it must take.",
        "A check first can take escape squares away before the sacrifice.",
      ],
    },
    {
      slug: "overloading",
      title: "Overloaded defenders: one piece, two jobs",
      goal: "Learn to spot an overloaded piece: a defender with two jobs, which cannot do both. Take one of the things it guards and the other job fails. You will win a rook because a knight guards a queen and shields a rook.",
      side: "white",
      startFen: "3r2k1/6pp/1q3p2/p1rn4/8/PQ1R2P1/1P3P1P/R5K1 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Take the queen, win the rook",
          moves: [
            {
              move: "Qxb6",
              text: "Offer a queen trade. The knight on d5 guards b6, but it also stands between my rook on d3 and the black rook on d8. It has two jobs.",
              arrows: "b3b6:best d3d8 d5b6",
              squares: "d5:key d8:key",
              mistakes: [
                {
                  move: "Rxd5",
                  why: "My queen on b3 is not protected. Black takes it, and the rook on d5 is not enough payment.",
                  refutation: "Qxb3",
                },
              ],
            },
            {
              move: "Nxb6",
              text: "Black recaptures with the knight. That is the only way to keep material level, but the knight has left d5.",
            },
            {
              move: "Rxd8+",
              text: "The knight no longer blocks the file, and nothing guards d8. The rook takes with check.",
              arrows: "d3d8:best",
              squares: "d8:key",
            },
            { move: "Kf7", text: "The king steps out of check." },
            {
              move: "Rdd1",
              text: "Keep the rook safe and keep the extra rook. White is a full rook up and can trade pieces from here.",
              arrows: "d8d1",
            },
          ],
        },
      ],
      takeaways: [
        "An overloaded piece guards two things. Take one and the other falls.",
        "Ask of every defender: what else does it protect, or block?",
        "A trade offer is often the way to start the combination.",
      ],
    },
    {
      slug: "zwischenzug",
      title: "The in-between move: capture with check first",
      goal: "Learn the zwischenzug, a German word for an in-between move: instead of the obvious reply, you play a stronger forcing move first, and the original idea is still waiting afterwards. Here a check wins a queen before the bishop is taken.",
      side: "white",
      startFen: "r4q1k/pp4p1/2p3p1/8/2QP4/P7/1P2b1PP/5RK1 w - - 0 2",
      lines: [
        {
          id: "main",
          title: "Take the queen with check first",
          moves: [
            {
              move: "Rxf8+",
              text: "The bishop on e2 attacks my queen and my rook. Before I touch it, I take Black's queen with check. Black must answer the check.",
              arrows: "f1f8:best e2c4 e2f1",
              squares: "e2:key f8:key",
              mistakes: [
                {
                  move: "Qxe2",
                  why: "Taking the bishop at once lets the black queen leave the f-file and the game stays level.",
                  refutation: "Qd6",
                },
              ],
            },
            {
              move: "Rxf8",
              text: "Black has to recapture, and has no time for anything else.",
            },
            {
              move: "Qxe2",
              text: "Now the queen takes the bishop, which has nothing left to protect it. White has won a queen and a bishop for a rook.",
              arrows: "c4e2:best",
              squares: "e2:key",
            },
          ],
        },
      ],
      takeaways: [
        "Before you recapture, ask: is there a check or a capture I can play first?",
        "A forcing move gives the opponent no time to react to your real idea.",
        "The original threat stays on the board while you cash in the extra move.",
      ],
    },
    {
      slug: "x-ray",
      title: "The x-ray: a piece that sees through a piece",
      goal: "Learn the x-ray: a long-range piece that stands behind another piece on the same line. When the front piece is traded off, the one behind takes over at once. You will sacrifice a rook because the queen behind it recaptures with check.",
      side: "black",
      startFen: "3r2k1/5ppp/8/4P3/5Q2/8/6PP/q1R4K b - - 1 1",
      lines: [
        {
          id: "main",
          title: "Rook sacrifice, queen recaptures",
          moves: [
            {
              move: "Rd1+",
              text: "Look at the queen on a1: through White's rook on c1 it already eyes d1. After a rook trade on d1, the queen takes over with check.",
              arrows: "d8d1:best a1d1",
              squares: "c1:key d1:key",
              mistakes: [
                {
                  move: "Qxc1+",
                  why: "Taking the rook with the queen loses it: the queen on f4 recaptures on c1.",
                  refutation: "Qxc1",
                },
              ],
            },
            {
              move: "Rxd1",
              text: "White has to take; nothing else answers the check.",
            },
            {
              move: "Qxd1+",
              text: "The queen recaptures along the first rank. Check!",
              arrows: "a1d1:best",
              squares: "d1:key",
            },
            {
              move: "Qf1",
              text: "The queen blocks the check. It is the only way to stop mate.",
            },
            {
              move: "Qxf1#",
              text: "Checkmate! The back rank has no escape and the g2 and h2 pawns box the king in.",
              arrows: "d1f1:best",
              squares: "h1:bad g1:bad",
            },
          ],
        },
      ],
      takeaways: [
        "An x-ray is a piece looking through another piece on the same line.",
        "A rook sacrifice can open the line for the queen behind it.",
        "Before a trade, check which of your pieces stand behind the trading piece.",
      ],
    },
  ],
};

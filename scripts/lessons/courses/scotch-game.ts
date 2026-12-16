import type { CourseSource } from "../../../src/lib/lessons/build";

export const scotchGame: CourseSource = {
  id: "scotch-game",
  title: "Scotch Game and the open centre",
  summary:
    "White opens the centre at once with 3.d4. The main recaptures, Black's usual replies, tactics on e5 and f2, and why open positions reward fast development.",
  group: "openings",
  level: "beginner",
  order: 5,
  openingTags: ["Scotch_Game"],
  lessons: [
    {
      slug: "idea",
      title: "3.d4: open the centre",
      goal: "Learn the idea of the Scotch: after 1.e4 e5 2.Nf3 Nc6 you strike at once with 3.d4. You take back on d4 with the knight, not the queen, and develop quickly against 4...Nf6 with Nc3, Nxc6, Bd3 and castling.",
      side: "white",
      openingTags: ["Scotch_Game"],
      lines: [
        {
          id: "main",
          title: "Nxd4, Nc3 and Bd3",
          moves: [
            { move: "e4", text: "Take the centre with the king's pawn." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            {
              move: "d4",
              text: "This is the Scotch. Strike in the centre at once: the pawn attacks e5 and opens lines for your pieces.",
              squares: "e5:key",
              alternatives: [
                { move: "Bc4", note: "The Italian Game is also good." },
                { move: "Bb5", note: "The Ruy Lopez is also good." },
              ],
            },
            {
              move: "exd4",
              text: "Black takes. This is Black's best: e5 could not be held.",
            },
            {
              move: "Nxd4",
              text: "Take back with the knight. It stands in the centre and you keep your e4 pawn.",
              squares: "d4:good",
              mistakes: [
                {
                  move: "Qxd4",
                  why: "The knight on c6 attacks d4. After Nxd4 you get only a knight for your queen.",
                  refutation: "Nxd4",
                },
              ],
            },
            { move: "Nf6", text: "Black develops and attacks e4." },
            {
              move: "Nc3",
              text: "Defend e4 with a knight and develop at the same time.",
              squares: "e4:key",
              alternatives: [
                {
                  move: "Nxc6",
                  note: "Nxc6 first, then e5, is the sharp main line.",
                },
              ],
            },
            {
              move: "Bb4",
              text: "The bishop pins your knight: if it moves, your king is in check. Now e4 is in danger.",
            },
            {
              move: "Nxc6",
              text: "Trade knights first. Black takes back toward the centre with the b-pawn.",
            },
            { move: "bxc6", text: "Black takes back." },
            {
              move: "Bd3",
              text: "Develop and defend e4 a second time. Next you castle.",
              squares: "e4:key",
            },
            { move: "d5", text: "Black hits your e4 pawn again." },
            {
              move: "exd5",
              text: "Take the pawn. This opens lines for both sides, and you are ready to castle.",
            },
            { move: "cxd5", text: "Black takes back." },
            {
              move: "O-O",
              text: "Castle. Your king is safe before the centre opens more.",
            },
            { move: "O-O", text: "Black castles too." },
            {
              move: "Bg5",
              text: "Pin the knight on f6. The game is equal; plan Qf3, then Ne2 or Na4 and pressure on d5.",
              arrows: "d1f3",
              squares: "d5:key f6:key",
              alternatives: [
                { move: "h3", note: "h3 is also good." },
                { move: "Qf3", note: "Qf3 at once is also good." },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "3.d4 opens the centre at once.",
        "Take back on d4 with the knight, never the queen while a knight is on c6.",
        "Develop fast: Nc3, Bd3, castle, Bg5.",
      ],
    },
    {
      slug: "replies",
      title: "Against 4...Bc5 and 4...Nxd4",
      goal: "Learn what to do against Black's two other main replies after 4.Nxd4. Against 4...Bc5 you trade on c6 and meet the threat on f2. Against 4...Nxd4 your queen takes back and stands in the centre.",
      side: "white",
      startMoves: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4",
      openingTags: ["Scotch_Game", "Scotch_Game_Classical_Variation"],
      lines: [
        {
          id: "bc5",
          title: "4...Bc5: Nxc6 and Qd2",
          moves: [
            {
              move: "Bc5",
              text: "Black attacks your knight on d4 and aims at f2.",
            },
            {
              move: "Nxc6",
              text: "Trade the knights. Your knight was attacked, and now Black must take back.",
              alternatives: [
                { move: "Be3", note: "Defending with Be3 is also good." },
                { move: "Nb3", note: "Nb3 is also good." },
              ],
            },
            {
              move: "Qf6",
              text: "Black threatens Qxf2 mate: queen and bishop both hit f2.",
              arrows: "c5f2",
              squares: "f2:bad",
            },
            {
              move: "Qd2",
              text: "Stop the mate. The queen defends f2 along the second rank.",
              squares: "f2:key",
              alternatives: [
                {
                  move: "Qf3",
                  note: "Qf3 also stops the mate and offers a trade.",
                },
                { move: "Qe2", note: "Qe2 is also good." },
              ],
            },
            { move: "dxc6", text: "Black takes back on c6." },
            {
              move: "Nc3",
              text: "Develop the last knight. It also defends e4.",
            },
            { move: "Be6", text: "Black develops." },
            {
              move: "Na4",
              text: "Attack the bishop on c5. Black would like to keep it on the diagonal to f2.",
              squares: "c5:key",
            },
            { move: "Rd8", text: "The rook attacks your queen on the d-file." },
            {
              move: "Bd3",
              text: "Block with the bishop. It develops, and your queen stays safe behind it.",
            },
            {
              move: "Bd4",
              text: "The bishop finds a strong square in the centre.",
            },
            {
              move: "O-O",
              text: "Castle. Plan: c3 to chase the bishop from d4, then f4 with your pawns.",
              arrows: "c2c3:idea",
            },
          ],
        },
        {
          id: "nxd4",
          title: "4...Nxd4: the queen in the centre",
          moves: [
            { move: "Nxd4", text: "Black trades knights." },
            {
              move: "Qxd4",
              text: "Take back with the queen. No black knight on c6 can hit it now, so the queen is safe in the centre.",
              squares: "d4:good",
            },
            {
              move: "Qf6",
              text: "Black's queen attacks yours along the diagonal.",
              squares: "d4:key",
            },
            {
              move: "e5",
              text: "Gain space and kick the queen away.",
              squares: "f6:key",
              alternatives: [
                {
                  move: "Qc4",
                  note: "Avoiding the queen trade with Qc4 is also good.",
                },
              ],
              mistakes: [
                {
                  move: "Nc3",
                  why: "Your queen on d4 is attacked by the queen on f6. Black takes it for nothing.",
                  refutation: "Qxd4",
                },
              ],
            },
            { move: "Qb6", text: "Black offers to trade queens." },
            {
              move: "Qxb6",
              text: "Trade queens. Black's pawns on b6 and b7 are doubled.",
            },
            { move: "axb6", text: "Black takes back." },
            {
              move: "Nc3",
              text: "Develop. You have more space thanks to e5, and plans like Nd5 and Bf4.",
              squares: "d5:key",
            },
          ],
        },
      ],
      takeaways: [
        "Against 4...Bc5, trade on c6 and stop the threat on f2.",
        "Against 4...Nxd4, take back with the queen.",
        "Always check what the black queen attacks.",
      ],
    },
    {
      slug: "tactics",
      title: "Typical tactics on e5 and f2",
      goal: "Learn three tactics that come up again and again in the Scotch. A pawn push to d5 or e5 kicks a knight and wins a pawn or more, and a bishop sacrifice on f2 for one pawn does not work for Black.",
      side: "white",
      openingTags: ["Scotch_Game"],
      lines: [
        {
          id: "d5-push",
          title: "If Black ignores e5",
          minEndEval: 100,
          moves: [
            { move: "e4", text: "Take the centre." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            { move: "d4", text: "Strike in the centre.", squares: "e5:key" },
            {
              move: "Nf6",
              text: "Black attacks e4 but forgets about e5.",
              opponentMistake: true,
            },
            {
              move: "d5",
              text: "Push past. The pawn attacks the knight on c6, the only defender of e5.",
              squares: "e5:key c6:key",
              alternatives: [
                { move: "dxe5", note: "Taking on e5 is also strong." },
              ],
            },
            { move: "Ne7", text: "The knight steps away." },
            {
              move: "Nxe5",
              text: "Take the e5 pawn. Your knight is strong in the centre and Black is behind in development.",
              squares: "e5:good",
            },
          ],
        },
        {
          id: "e5-push",
          title: "Kick the knight with e5",
          startMoves: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4",
          minEndEval: 150,
          moves: [
            { move: "Nxd4", text: "Black trades knights." },
            {
              move: "Qxd4",
              text: "Take back with the queen. It is safe now: the knight on c6 is gone.",
            },
            {
              move: "Nf6",
              text: "Black develops, but the knight can be kicked. A small error, not a blunder.",
              opponentMistake: { minLoss: 50 },
            },
            {
              move: "e5",
              text: "Kick the knight. Your queen covers d5 and g4, so the knight has no good square.",
              arrows: "d4d5 d4g4",
              squares: "d5:bad g4:bad f6:key",
            },
            {
              move: "c5",
              text: "Black attacks your queen first.",
            },
            {
              move: "Qe3",
              text: "Step back to e3, still guarding e5. The knight must move again while you develop.",
              squares: "e5:key",
            },
          ],
        },
        {
          id: "f2-trick",
          title: "Bxf2+ for one pawn fails",
          startMoves: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5",
          minEndEval: 300,
          moves: [
            {
              move: "Nxc6",
              text: "Trade the knights. Your knight on d4 was attacked.",
            },
            {
              move: "Bxf2+",
              text: "Black gives the bishop on f2 to drag your king out.",
              opponentMistake: true,
            },
            {
              move: "Kxf2",
              text: "Take the bishop. A bishop is worth three pawns; Black got only one.",
            },
            {
              move: "Qh4+",
              text: "Black gives check and hopes to win something back.",
            },
            {
              move: "Kg1",
              text: "Step to g1, out of the checks. You are still a piece up for a pawn.",
            },
            { move: "dxc6", text: "Black takes back the knight." },
            {
              move: "Nc3",
              text: "Develop. You are a piece up for a pawn: bring out every piece and trade queens when you can.",
            },
          ],
        },
      ],
      takeaways: [
        "A pawn push that kicks a defender can win the pawn it defended.",
        "Before you play e5, check where the knight on f6 can go.",
        "A bishop for one pawn on f2 or f7 is usually a bad trade.",
      ],
    },
    {
      slug: "development",
      title: "Why open positions reward development",
      goal: "Learn why fast development matters most when the centre is open. Black's queen grabs the e4 pawn, but you gain time by chasing it, keep Black's king in the centre, and get a strong position for the pawn.",
      side: "white",
      openingTags: ["Scotch_Game"],
      lines: [
        {
          id: "main",
          title: "A pawn for time against 4...Qh4",
          moves: [
            { move: "e4", text: "Take the centre." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            { move: "d4", text: "Open the centre.", squares: "e5:key" },
            { move: "exd4", text: "Black takes." },
            { move: "Nxd4", text: "Take back with the knight." },
            {
              move: "Qh4",
              text: "The queen comes out early and attacks e4.",
              squares: "e4:key",
            },
            {
              move: "Nc3",
              text: "Develop and defend e4. Bring out pieces before you worry about the queen.",
              squares: "e4:key",
              alternatives: [
                { move: "Nb5", note: "Nb5, aiming at c7, is also good." },
              ],
            },
            {
              move: "Bb4",
              text: "The bishop pins your knight to the king. Now e4 is attacked twice.",
            },
            {
              move: "Be2",
              text: "Develop and let Black take e4. You give a pawn to gain time and get your king castled.",
            },
            { move: "Qxe4", text: "Black grabs the pawn." },
            {
              move: "Nb5",
              text: "Threat: Nxc7+, a fork of the king and the rook on a8. Black must spend another move on defence.",
              squares: "c7:key a8:key",
            },
            {
              move: "Bxc3+",
              text: "Black trades the bishop with check to break up your pawns.",
            },
            {
              move: "bxc3",
              text: "Take back toward the centre. Your pawns are split, but your pieces are fast.",
            },
            {
              move: "Kd8",
              text: "The king defends c7. Now Black can never castle.",
            },
            {
              move: "O-O",
              text: "Castle. Your king is safe; Black's king is stuck in the middle.",
            },
            { move: "Nf6", text: "Black develops." },
            {
              move: "Bf3",
              text: "Attack the queen with the bishop. Black is a pawn up, but you are better: plan Rb1, Re1 and Bg5 against the king on d8.",
              squares: "d8:key e4:key",
            },
          ],
        },
      ],
      takeaways: [
        "In open positions every move counts: develop first.",
        "An early queen can be chased to gain time.",
        "A king stuck in the centre is a target for your rooks.",
      ],
    },
  ],
};

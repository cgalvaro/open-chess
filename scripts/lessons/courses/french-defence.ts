import type { CourseSource } from "../../../src/lib/lessons/build";

export const frenchDefence: CourseSource = {
  id: "french-defence",
  title: "French Defence",
  summary:
    "A solid answer to 1.e4 with 1...e6 and 2...d5. The pawn chain, the Advance from both sides, the Exchange, the Rubinstein and the bad bishop.",
  group: "openings",
  level: "beginner",
  order: 8,
  openingTags: ["French_Defense"],
  lessons: [
    {
      slug: "idea",
      title: "The pawn chain: attack its base",
      goal: "Learn the core idea of the French: after 3.e5 the pawns form a chain, and you attack its base on d4 with ...c5, ...Nc6, ...Qb6 and ...Nf5. You will also avoid the most famous trap on d4.",
      side: "black",
      openingTags: ["French_Defense", "French_Defense_Advance_Variation"],
      lines: [
        {
          id: "main",
          title: "Pile up on d4",
          moves: [
            { move: "e4", text: "White takes the centre." },
            {
              move: "e6",
              text: "This is the French. The e6 pawn gets ready to support d5 next move.",
              squares: "d5:key",
            },
            { move: "d4", text: "White takes more of the centre." },
            {
              move: "d5",
              text: "Challenge e4 at once. The d5 pawn is backed by e6, so it is safe.",
              squares: "e4:key",
            },
            {
              move: "e5",
              text: "The Advance: White pushes past. Now White's pawns on d4 and e5 form a chain, and so do yours on e6 and d5.",
            },
            {
              move: "c5",
              text: "Attack the base of the chain. A chain is strong at the front and weak at the back: d4 holds up e5, so hit d4.",
              squares: "d4:key",
            },
            { move: "c3", text: "White defends d4 with a pawn." },
            {
              move: "Nc6",
              text: "Add a second attacker on d4.",
              squares: "d4:key",
            },
            { move: "Nf3", text: "White adds a defender on d4." },
            {
              move: "Qb6",
              text: "The queen joins the attack on d4 and also hits b2.",
              squares: "d4:key b2:key",
              alternatives: [
                { move: "Bd7", note: "5...Bd7 first is just as good." },
              ],
            },
            { move: "Bd3", text: "White develops the bishop and sets a trap." },
            {
              move: "cxd4",
              text: "Trade pawns. Now White can only take back with the c-pawn.",
            },
            { move: "cxd4", text: "White takes back." },
            {
              move: "Bd7",
              text: "Develop and wait. d4 looks loose, but taking it now walks into a trap. Bd7 also covers b5.",
              squares: "b5:key",
              mistakes: [
                {
                  move: "Nxd4",
                  why: "A famous trap. After Nxd4 Nxd4 you are a knight down, and Qxd4 is worse: Bb5+ uncovers White's queen on d1 and wins yours.",
                  refutation: "Nxd4 Qxd4 Bb5+",
                },
              ],
            },
            {
              move: "Be2",
              text: "White's bishop steps back so the queen guards d4.",
            },
            {
              move: "Nge7",
              text: "The knight heads for f5, where it hits d4 again.",
              squares: "f5:key",
            },
            { move: "Nc3", text: "White develops." },
            {
              move: "Nf5",
              text: "Now three pieces attack d4 (c6, f5 and the queen) and two defend it. White must be careful, or d4 falls.",
              arrows: "c6d4 b6d4",
              squares: "d4:key",
            },
          ],
        },
      ],
      takeaways: [
        "Attack the base of the chain: hit d4 with c5, Nc6, Qb6 and Nf5.",
        "After cxd4 cxd4 with White's bishop on d3, do not take d4: Bb5+ wins your queen.",
        "Count attackers and defenders before you take a pawn.",
      ],
    },
    {
      slug: "advance-white",
      title: "Meeting the French with the Advance",
      goal: "Learn to play the Advance Variation as White: hold d4, keep the e5 pawn, and finish development. You will also learn to spring the trap on d4 if Black grabs the pawn.",
      side: "white",
      openingTags: ["French_Defense", "French_Defense_Advance_Variation"],
      startMoves: "e4 e6 d4 d5",
      lines: [
        {
          id: "main",
          title: "Hold d4 and develop",
          moves: [
            {
              move: "e5",
              text: "Push past. The e5 pawn takes space and keeps the black knight away from f6.",
              squares: "f6:key",
              alternatives: [
                {
                  move: "Nc3",
                  note: "3.Nc3 is the main line; this lesson is about the Advance.",
                },
              ],
            },
            { move: "c5", text: "Black attacks d4, the base of your chain." },
            {
              move: "c3",
              text: "Defend d4 with a pawn, so that after cxd4 you can take back with a pawn.",
              squares: "d4:key",
            },
            { move: "Nc6", text: "Black adds pressure on d4." },
            {
              move: "Nf3",
              text: "Develop and defend d4 again.",
              squares: "d4:key",
            },
            { move: "Qb6", text: "The queen hits d4 and b2." },
            {
              move: "Be2",
              text: "Develop and prepare to castle. On e2 the bishop does not block your queen's guard of d4.",
              arrows: "d1d4",
              alternatives: [
                {
                  move: "a3",
                  note: "6.a3, planning b4, is a good option too.",
                },
              ],
            },
            { move: "cxd4", text: "Black trades pawns." },
            {
              move: "cxd4",
              text: "Take back with the pawn. Your chain d4 and e5 stays together.",
              mistakes: [
                {
                  move: "Nxd4",
                  why: "The f3 knight was the only guard of e5. If it takes on d4, Black takes e5 for free and your chain is gone.",
                  refutation: "Nxe5",
                },
              ],
            },
            { move: "Nge7", text: "Black's knight heads for f5 to hit d4." },
            {
              move: "Na3",
              text: "The knight goes to a3 on its way to c2, where it will guard d4.",
              squares: "c2:key d4:key",
            },
            { move: "Nf5", text: "Now three black pieces attack d4." },
            {
              move: "Nc2",
              text: "Guard d4 a third time. Count before you castle: three attackers need three defenders.",
              arrows: "f3d4 d1d4",
              squares: "d4:key",
              mistakes: [
                {
                  move: "O-O",
                  why: "d4 is attacked three times and guarded only twice. Black wins it at once.",
                  refutation: "Nfxd4 Nxd4 Nxd4",
                },
              ],
            },
            { move: "Bd7", text: "Black develops." },
            {
              move: "O-O",
              text: "Castle. d4 is safe and you have more space. Plan: kick the f5 knight with g4 or Bd3 later, and keep the e5 pawn.",
              alternatives: [
                {
                  move: "h4",
                  note: "h4, gaining space on the kingside, is also good.",
                },
              ],
            },
          ],
        },
        {
          id: "trap",
          title: "The trap on d4",
          minEndEval: 400,
          moves: [
            { move: "e5", text: "Push past and build the chain." },
            { move: "c5", text: "Black attacks d4." },
            { move: "c3", text: "Defend d4 with a pawn." },
            { move: "Nc6", text: "Black adds pressure." },
            { move: "Nf3", text: "Defend d4 again." },
            { move: "Qb6", text: "The queen joins the attack." },
            {
              move: "Bd3",
              text: "Develop toward the king's side. This also sets a trap on d4.",
              squares: "b5:key",
            },
            { move: "cxd4", text: "Black trades." },
            { move: "cxd4", text: "Take back with the pawn." },
            {
              move: "Nxd4",
              text: "Black grabs the pawn. It looks free, but it is a mistake.",
              opponentMistake: true,
            },
            {
              move: "Nxd4",
              text: "Take the knight. If the queen takes back on d4, it stands on the open d-file in front of your queen.",
              arrows: "d1d4",
            },
            {
              move: "Qxd4",
              text: "Black takes back and falls into the trap.",
              opponentMistake: true,
            },
            {
              move: "Bb5+",
              text: "Check! The bishop moves with check and uncovers your queen's attack on d4. Black must answer the check.",
              arrows: "d1d4:best",
              squares: "e8:key",
            },
            { move: "Bd7", text: "Black blocks the check." },
            {
              move: "Bxd7+",
              text: "Trade with check, so Black has no time to save the queen.",
            },
            { move: "Kxd7", text: "The king takes back." },
            {
              move: "Qxd4",
              text: "Win the queen. You are a queen up for a pawn. Plan: develop, castle, and trade pieces.",
            },
          ],
        },
      ],
      takeaways: [
        "In the Advance, keep the chain: defend d4 with c3, Nf3 and later Nc2.",
        "Count attackers and defenders on d4 before you castle.",
        "With Bd3, after cxd4 cxd4 Nxd4? Nxd4 Qxd4, Bb5+ wins the queen.",
      ],
    },
    {
      slug: "exchange",
      title: "The Exchange Variation: 3.exd5",
      goal: "Learn what to do when White swaps on d5. The pawns become symmetrical and your c8 bishop is free. You will develop quickly, castle, and avoid placing your queen on the open e-file.",
      side: "black",
      openingTags: ["French_Defense", "French_Defense_Exchange_Variation"],
      startMoves: "e4 e6 d4 d5",
      lines: [
        {
          id: "main",
          title: "Develop and castle",
          moves: [
            { move: "exd5", text: "White swaps pawns." },
            {
              move: "exd5",
              text: "Take back with the pawn. Your c8 bishop is now free: no pawn on e6 blocks it any more.",
              arrows: "c8g4",
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "Nf6",
              text: "Develop the knight to its best square.",
              alternatives: [
                { move: "Bd6", note: "4...Bd6 first is just as good." },
                { move: "Nc6", note: "4...Nc6 is also fine." },
              ],
            },
            { move: "Bd3", text: "White develops." },
            {
              move: "Bd6",
              text: "Develop the bishop to an active square and get ready to castle.",
              alternatives: [
                {
                  move: "c5",
                  note: "5...c5, for a more open game, is also good.",
                },
              ],
            },
            { move: "O-O", text: "White castles." },
            {
              move: "O-O",
              text: "Castle too. With the e-file open, the king must leave the middle fast.",
              mistakes: [
                {
                  move: "Qe7",
                  why: "The queen stands on the open e-file in front of your king. Re1 pins it: if it moves, your king is in check.",
                  refutation: "Re1 Be6 c4",
                },
              ],
            },
            { move: "Bg5", text: "White pins your f6 knight to the queen." },
            {
              move: "Bg4",
              text: "Do the same: pin the f3 knight. Your bishop is active, not bad, in this structure.",
              squares: "f3:key",
              alternatives: [{ move: "Be6", note: "7...Be6 is also good." }],
            },
            { move: "Nbd2", text: "White develops." },
            {
              move: "Nbd7",
              text: "Develop the last minor piece. It also guards the f6 knight.",
              squares: "f6:key",
              alternatives: [{ move: "c5", note: "8...c5 is also good." }],
            },
            { move: "c3", text: "White supports d4." },
            {
              move: "c6",
              text: "Support d5 the same way. The game is equal. Plan: Qc7, rooks to e8 and the open e-file.",
              squares: "d5:key",
              alternatives: [
                {
                  move: "h6",
                  note: "9...h6, asking the g5 bishop, is also good.",
                },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "After 3.exd5 exd5, your c8 bishop is free: develop it actively.",
        "Castle quickly: the e-file is open.",
        "Do not put your queen on e7 in front of your king: Re1 pins it.",
      ],
    },
    {
      slug: "rubinstein",
      title: "Against 3.Nc3 or 3.Nd2: the Rubinstein",
      goal: "Learn one simple system against both 3.Nc3 and 3.Nd2: take on e4, trade a pair of knights, then free your game with ...c5 and fianchetto your light bishop with ...b6 and ...Bb7.",
      side: "black",
      openingTags: ["French_Defense", "French_Defense_Rubinstein_Variation"],
      startMoves: "e4 e6 d4 d5",
      lines: [
        {
          id: "main",
          title: "Take, trade, free your game",
          moves: [
            {
              move: "Nc3",
              text: "White defends e4 with the knight. Against 3.Nd2 you play the same way.",
            },
            {
              move: "dxe4",
              text: "Take on e4. You give up the centre pawn, but you get easy development and no cramped pieces.",
            },
            { move: "Nxe4", text: "White takes back." },
            {
              move: "Nd7",
              text: "Prepare Ngf6. If White trades on f6, you take back with a knight and keep a good pawn shape.",
              squares: "f6:key",
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "Ngf6",
              text: "Challenge the e4 knight.",
              squares: "e4:key",
            },
            { move: "Nxf6+", text: "White trades knights with check." },
            {
              move: "Nxf6",
              text: "Take back with the knight. Your pawns stay healthy and the knight guards your king.",
            },
            { move: "Bd3", text: "White aims the bishop at your king." },
            {
              move: "c5",
              text: "Hit d4. This pawn break frees your game and opens lines for your pieces.",
              squares: "d4:key",
            },
            { move: "dxc5", text: "White takes." },
            {
              move: "Bxc5",
              text: "Take back with the bishop. It is active on c5.",
            },
            { move: "O-O", text: "White castles." },
            { move: "O-O", text: "Castle. Your king is safe." },
            { move: "Qe2", text: "White develops the queen." },
            {
              move: "b6",
              text: "Prepare Bb7. On b7 your light bishop will look down the long diagonal at White's king's side.",
              arrows: "c8b7 b7f3:alternative",
            },
            { move: "Bg5", text: "White pins the f6 knight." },
            {
              move: "Bb7",
              text: "Your light bishop is now active, not bad. The game is equal. Plan: Qc7 and rooks to c8 and d8.",
              squares: "f3:key",
              mistakes: [
                {
                  move: "Ba6",
                  why: "Offering to trade bishops is a nice idea, but nothing guards a6. Bxa6 just wins a bishop.",
                  refutation: "Bxa6",
                },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "One system against 3.Nc3 and 3.Nd2: dxe4, Nd7, Ngf6.",
        "Free your game with ...c5.",
        "Put the light bishop on b7 so it is active.",
      ],
    },
    {
      slug: "bad-bishop",
      title: "The bad bishop and how to trade it",
      goal: "Learn why your c8 bishop is often called the bad bishop in the French, and a simple plan to fix it: bring it to b5 and trade it for White's good bishop.",
      side: "black",
      openingTags: ["French_Defense", "French_Defense_Advance_Variation"],
      lines: [
        {
          id: "main",
          title: "Bd7, Bb5 and a trade",
          moves: [
            { move: "e4", text: "White takes the centre." },
            { move: "e6", text: "The French.", squares: "d5:key" },
            { move: "d4", text: "White takes more of the centre." },
            { move: "d5", text: "Challenge e4." },
            { move: "e5", text: "The Advance." },
            {
              move: "c5",
              text: "Attack the base of the chain.",
              squares: "d4:key",
            },
            { move: "c3", text: "White defends d4." },
            {
              move: "Qb6",
              text: "Pressure d4 and b2 with the queen.",
              squares: "d4:key",
              alternatives: [{ move: "Nc6", note: "4...Nc6 is just as good." }],
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "Bd7",
              text: "Your c8 bishop is a bad bishop: your pawns on e6 and d5 sit on its colour and block it. Bd7 gets it ready to come out via b5.",
              squares: "e6:bad d5:bad b5:key",
              alternatives: [{ move: "Nc6", note: "5...Nc6 is also good." }],
            },
            {
              move: "Be2",
              text: "White develops the good bishop, which has free diagonals.",
            },
            {
              move: "Bb5",
              text: "Offer the trade. Swapping your bad bishop for White's good one makes your position easier.",
              squares: "e2:key",
            },
            { move: "O-O", text: "White castles." },
            {
              move: "Bxe2",
              text: "Trade. Your worst piece is gone.",
            },
            { move: "Qxe2", text: "White takes back." },
            {
              move: "cxd4",
              text: "Trade pawns to open the c-file for your rooks.",
            },
            { move: "cxd4", text: "White takes back." },
            {
              move: "Ne7",
              text: "The knight heads for f5 or c6 to hit d4.",
              squares: "f5:key",
            },
            { move: "Nc3", text: "White develops." },
            {
              move: "Nbc6",
              text: "Pressure on d4 again. The game is equal. Plan: Nf5, Rc8, and your dark bishop is a good piece now.",
              squares: "d4:key",
            },
          ],
        },
      ],
      takeaways: [
        "A bad bishop is blocked by its own pawns on its colour.",
        "In the French, bring the c8 bishop to b5 via d7 and trade it.",
        "After the trade, attack d4 with Nf5, Nc6 and the queen.",
      ],
    },
  ],
};

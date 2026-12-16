import type { CourseSource } from "../../../src/lib/lessons/build";

export const queensGambit: CourseSource = {
  id: "queens-gambit",
  title: "Queen's Gambit",
  summary:
    "A classic opening for White after 1.d4 d5: the c-pawn attacks d5. Declined, Accepted, the Slav, the minority attack and two famous traps.",
  group: "openings",
  level: "beginner",
  order: 3,
  openingTags: [
    "Queens_Gambit_Declined",
    "Queens_Gambit_Accepted",
    "Slav_Defense",
  ],
  lessons: [
    {
      slug: "idea",
      title: "Why 2.c4: attack the d5 pawn",
      goal: "Learn the idea of the Queen's Gambit: the c-pawn attacks d5 to win the centre. You will develop against the Queen's Gambit Declined with Nc3, Bg5, e3 and Nf3, and win back the c-pawn the moment Black takes it.",
      side: "white",
      openingTags: ["Queens_Gambit_Declined"],
      lines: [
        {
          id: "main",
          title: "Develop and pin",
          moves: [
            {
              move: "d4",
              text: "Take the centre with the queen's pawn. The queen defends it.",
              squares: "e5:key c5:key",
            },
            { move: "d5", text: "Black blocks with a pawn of its own." },
            {
              move: "c4",
              text: "This is the Queen's Gambit. The c-pawn attacks d5. A gambit offers a pawn, but here Black cannot keep it for long.",
              squares: "d5:key",
              alternatives: [
                {
                  move: "Bf4",
                  note: "The London System is a different plan, with its own course.",
                },
                { move: "Nf3", note: "Developing first is also good." },
              ],
            },
            {
              move: "e6",
              text: "The Queen's Gambit Declined: Black defends d5 with a pawn.",
            },
            {
              move: "Nc3",
              text: "Develop and attack d5 a second time.",
              arrows: "c4d5",
              squares: "d5:key",
            },
            { move: "Nf6", text: "Black defends d5 with a knight." },
            {
              move: "Bg5",
              text: "Pin the knight on f6: if it moves, the queen on d8 is lost. The pinned knight defends d5 less well.",
              arrows: "f6d8:bad",
              squares: "d5:key f6:key",
            },
            {
              move: "Be7",
              text: "Black puts the bishop between, so the queen is safe.",
            },
            {
              move: "e3",
              text: "Open the way for your bishop on f1. Your pawns on d4 and e3 are solid.",
              arrows: "f1d3:idea",
            },
            { move: "O-O", text: "Black castles." },
            {
              move: "Nf3",
              text: "Develop the last knight. It guards d4 and e5.",
              squares: "e5:key",
              mistakes: [
                {
                  move: "e4",
                  why: "The pawn on e4 is attacked by d5 and the knight on f6, and defended only once. After dxe4 you are a pawn down.",
                  refutation: "dxe4",
                },
              ],
            },
            { move: "Nbd7", text: "Black develops." },
            {
              move: "Rc1",
              text: "Put the rook on the c-file, in front of the black c-pawn. When the file opens, the rook is ready.",
              squares: "c7:key",
            },
            { move: "c6", text: "Black makes d5 even more solid." },
            {
              move: "Bd3",
              text: "Develop the bishop. If Black takes on c4, you take back at once.",
              alternatives: [
                { move: "Qc2", note: "Qc2 is also good." },
                { move: "Be2", note: "Be2 is also good." },
              ],
            },
            { move: "dxc4", text: "Black takes on c4." },
            {
              move: "Bxc4",
              text: "Take back. The pawn is won back and your pieces are active. Plan: castle, then push e4 for a big centre.",
              squares: "c4:good",
              arrows: "e3e4:idea",
            },
          ],
        },
      ],
      takeaways: [
        "2.c4 attacks d5; Black cannot keep the c-pawn for long.",
        "Develop with Nc3, Bg5, e3, Nf3 and Rc1.",
        "Do not push e4 until it is defended enough.",
      ],
    },
    {
      slug: "declined",
      title: "Declined: the minority attack",
      goal: "Learn the classic plan against the Queen's Gambit Declined. You trade on d5, develop with Bg5, Bd3 and Qc2, castle, and then push your b-pawn to b5 to break up Black's queenside pawns.",
      side: "white",
      startMoves: "d4 d5 c4 e6 Nc3 Nf6",
      openingTags: [
        "Queens_Gambit_Declined",
        "Queens_Gambit_Declined_Exchange_Variation",
      ],
      lines: [
        {
          id: "main",
          title: "Trade on d5, then b4 and b5",
          moves: [
            {
              move: "cxd5",
              text: "One good option: trade on d5 now. The black pawn on d5 will stay there, and you know the plan.",
              alternatives: [
                {
                  move: "Bg5",
                  note: "The pin first is the main line of the last lesson.",
                },
              ],
            },
            { move: "exd5", text: "Black takes back with the e-pawn." },
            {
              move: "Bg5",
              text: "Pin the knight on f6 to the queen on d8.",
              squares: "f6:key",
              mistakes: [
                {
                  move: "Nxd5",
                  why: "The knight on f6 and the queen on d8 both guard d5. Black takes back and you lose a knight for a pawn.",
                  refutation: "Qxd5",
                },
              ],
            },
            { move: "c6", text: "Black defends d5 again." },
            {
              move: "e3",
              text: "Open the way for your bishop on f1.",
            },
            { move: "Be7", text: "Black breaks the pin." },
            {
              move: "Bd3",
              text: "Develop the bishop toward the black king.",
              squares: "h7:key",
            },
            { move: "O-O", text: "Black castles." },
            {
              move: "Qc2",
              text: "Put the queen behind the bishop. Both now aim at h7.",
              squares: "h7:key",
            },
            { move: "Nbd7", text: "Black develops." },
            { move: "Nf3", text: "Develop the last knight." },
            { move: "Re8", text: "The rook goes to the open e-file." },
            { move: "O-O", text: "Castle. Your king is safe." },
            { move: "Nf8", text: "The knight goes to f8 to guard h7." },
            {
              move: "Rab1",
              text: "Now the plan: the minority attack, fewer pawns attacking more. The rook on b1 supports your b-pawn.",
              arrows: "b2b4",
              squares: "b4:key",
              mistakes: [
                {
                  move: "Nxd5",
                  why: "The pawn on d5 is defended twice, by the c6 pawn and the f6 knight. Nxd5 loses a knight for one pawn. Prepare the minority attack with Rab1.",
                  refutation: "Nxd5 Bxe7 Rxe7",
                },
              ],
            },
            { move: "Ng6", text: "Black brings the knight toward your king." },
            {
              move: "b4",
              text: "Start the minority attack. Your a- and b-pawns go against Black's three pawns on a7, b7 and c6.",
              squares: "b5:key",
            },
            { move: "a6", text: "Black stops b5 for now." },
            {
              move: "a4",
              text: "Support b5 with the a-pawn. After b5, Black is left with a weak pawn on c6 or d5 for you to attack.",
              arrows: "b4b5",
              squares: "b5:key c6:key",
              mistakes: [
                {
                  move: "b5",
                  why: "Too soon. The pawn on a6 takes it and your attack is over.",
                  refutation: "axb5",
                },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "After cxd5 exd5, develop with Bg5, e3, Bd3, Qc2, Nf3 and castle.",
        "Rab1 first, then b4 and a4 to prepare b5.",
        "b5 leaves Black with a weak pawn on c6 or d5.",
      ],
    },
    {
      slug: "accepted",
      title: "Accepted: win the pawn back",
      goal: "Learn what to do when Black takes the c-pawn with 2...dxc4. You open the way for your bishop with e3, take the pawn back on c4, castle, and stop b5 with a4 so your bishop stays active.",
      side: "white",
      openingTags: ["Queens_Gambit_Accepted"],
      lines: [
        {
          id: "main",
          title: "e3 and Bxc4",
          moves: [
            { move: "d4", text: "Take the centre with the queen's pawn." },
            { move: "d5", text: "Black answers with a pawn." },
            {
              move: "c4",
              text: "Attack d5 with the c-pawn.",
              squares: "d5:key",
            },
            {
              move: "dxc4",
              text: "The Queen's Gambit Accepted: Black takes the pawn.",
            },
            {
              move: "e3",
              text: "Open the line of your bishop on f1. It will take on c4 next move.",
              arrows: "f1c4",
              squares: "c4:key",
              alternatives: [
                { move: "e4", note: "Taking the centre with e4 is also good." },
                { move: "Nf3", note: "Nf3 is also good." },
              ],
            },
            { move: "Nf6", text: "Black develops." },
            {
              move: "Bxc4",
              text: "Win the pawn back. Material is equal and your bishop is active.",
              squares: "c4:good",
            },
            { move: "e6", text: "Black opens the way for the bishop on f8." },
            {
              move: "Nf3",
              text: "Develop the knight. It guards d4.",
              squares: "d4:key",
            },
            { move: "c5", text: "Black attacks your pawn on d4." },
            {
              move: "O-O",
              text: "Castle. Your king is safe before the centre opens.",
            },
            {
              move: "a6",
              text: "Black prepares b5, to chase your bishop.",
            },
            {
              move: "a4",
              text: "Stop b5. Your bishop can stay on c4.",
              squares: "b5:key",
              alternatives: [
                {
                  move: "Bb3",
                  note: "Stepping back to b3 at once is also fine.",
                },
                { move: "dxc5", note: "Trading on c5 is also fine." },
              ],
            },
            { move: "Nc6", text: "Black develops and adds pressure on d4." },
            {
              move: "Qe2",
              text: "The queen guards the bishop and can support e4. Plan: Rd1 and Nc3, then e4 or d5 in the centre.",
              arrows: "f1d1",
              squares: "c4:key",
            },
          ],
        },
      ],
      takeaways: [
        "Against 2...dxc4, play e3 and take back with Bxc4.",
        "Castle, then a4 stops b5.",
        "Plan: Qe2, Rd1 and Nc3, then a centre break.",
      ],
    },
    {
      slug: "slav",
      title: "The Slav in brief",
      goal: "Learn a simple setup against the Slav Defence, 2...c6. You open your bishop with e3, chase Black's bishop with Nh4 and take it, to get the two bishops, then castle with an easy position.",
      side: "white",
      openingTags: ["Slav_Defense"],
      lines: [
        {
          id: "main",
          title: "e3, Nh4 and the two bishops",
          moves: [
            { move: "d4", text: "Take the centre with the queen's pawn." },
            { move: "d5", text: "Black answers with a pawn." },
            {
              move: "c4",
              text: "Attack d5 with the c-pawn.",
              squares: "d5:key",
            },
            {
              move: "c6",
              text: "The Slav Defence: Black defends d5 with the c-pawn, so the bishop on c8 can still come out.",
            },
            {
              move: "Nf3",
              text: "Develop the knight. It guards d4 and e5.",
            },
            { move: "Nf6", text: "Black develops." },
            {
              move: "e3",
              text: "Open your bishop on f1. If Black takes on c4, you take back at once.",
              arrows: "f1c4",
              alternatives: [
                {
                  move: "Nc3",
                  note: "Nc3 is the main line, but then Black can take on c4 and hold the pawn for a while.",
                },
              ],
            },
            {
              move: "Bf5",
              text: "Black brings the bishop out before e6 shuts it in.",
            },
            {
              move: "Nc3",
              text: "Develop and add pressure on d5.",
              squares: "d5:key",
              alternatives: [
                { move: "Qb3", note: "Qb3 attacks b7 and is also good." },
              ],
            },
            { move: "e6", text: "Black opens the way for the bishop on f8." },
            {
              move: "Nh4",
              text: "Attack the bishop. You want to take it and get the two bishops: two bishops are strong once the position opens.",
              squares: "f5:key",
            },
            { move: "Bg6", text: "The bishop steps back." },
            {
              move: "Nxg6",
              text: "Take the bishop. Now you have two bishops against Black's bishop and knight.",
            },
            {
              move: "hxg6",
              text: "Black takes back toward the centre and opens the h-file for the rook.",
            },
            {
              move: "Bd3",
              text: "Develop the bishop and aim at the pawn on g6.",
              squares: "g6:key",
              alternatives: [
                { move: "g3", note: "g3 and Bg2 is also good." },
                { move: "Qb3", note: "Qb3, attacking b7, is also good." },
              ],
            },
            { move: "Nbd7", text: "Black develops." },
            {
              move: "O-O",
              text: "Castle. Plan: Qc2, then open the centre with e4 or cxd5 so your two bishops get more room.",
              arrows: "e3e4:idea",
            },
          ],
        },
      ],
      takeaways: [
        "Against the Slav, e3 lets your bishop take back on c4.",
        "When the bishop comes to f5, Nh4 and Nxg6 win the two bishops.",
        "Open the centre later so the bishops have room.",
      ],
    },
    {
      slug: "traps",
      title: "Two classic traps",
      goal: "Learn two famous traps. The Elephant Trap punishes White for grabbing on d5, so you learn to avoid it. In the Queen's Gambit Accepted, Black's b5 to keep the pawn loses a rook to Qf3.",
      side: "white",
      openingTags: ["Queens_Gambit_Declined", "Queens_Gambit_Accepted"],
      lines: [
        {
          id: "elephant",
          title: "The Elephant Trap: do not grab d5",
          moves: [
            { move: "d4", text: "Take the centre with the queen's pawn." },
            { move: "d5", text: "Black answers with a pawn." },
            {
              move: "c4",
              text: "Attack d5 with the c-pawn.",
              squares: "d5:key",
            },
            { move: "e6", text: "Black defends d5." },
            { move: "Nc3", text: "Develop and attack d5 again." },
            { move: "Nf6", text: "Black defends d5 with a knight." },
            {
              move: "Bg5",
              text: "Pin the knight on f6 to the queen.",
              squares: "f6:key",
            },
            {
              move: "Nbd7",
              text: "Black develops. It looks as if the knight on f6 is still pinned.",
            },
            {
              move: "cxd5",
              text: "Trade on d5. Now look at the d5 pawn: it seems weak.",
            },
            { move: "exd5", text: "Black takes back." },
            {
              move: "e3",
              text: "Calm development. Grabbing on d5 is the Elephant Trap.",
              mistakes: [
                {
                  move: "Nxd5",
                  why: "Nxd5 Bxd8 Bb4+! The check forces Qd2, then Bxd2+ Kxd2 Kxd8: Black wins a knight for a pawn.",
                  refutation: "Nxd5 Bxd8 Bb4+",
                },
              ],
            },
            { move: "c6", text: "Black makes d5 solid." },
            { move: "Bd3", text: "Develop the bishop.", squares: "h7:key" },
            { move: "Be7", text: "Black breaks the pin." },
            {
              move: "Qc2",
              text: "Queen and bishop aim at h7.",
              squares: "h7:key",
            },
            { move: "O-O", text: "Black castles." },
            {
              move: "Nf3",
              text: "Develop the last knight. Next castle, and the plan is the minority attack with b4 and b5.",
            },
          ],
        },
        {
          id: "b5-grab",
          title: "Punish b5 in the Accepted",
          minEndEval: 300,
          moves: [
            { move: "d4", text: "Take the centre with the queen's pawn." },
            { move: "d5", text: "Black answers with a pawn." },
            {
              move: "c4",
              text: "Attack d5 with the c-pawn.",
              squares: "d5:key",
            },
            { move: "dxc4", text: "Black takes the pawn." },
            {
              move: "e3",
              text: "Open the way for your bishop to take on c4.",
              arrows: "f1c4",
            },
            {
              move: "b5",
              text: "Black tries to keep the extra pawn with b5.",
            },
            {
              move: "a4",
              text: "Attack the pawn chain at its base. The pawn on b5 is the one holding c4.",
              squares: "b5:key",
            },
            {
              move: "c6",
              text: "Black defends b5 with another pawn. Holding on to the extra pawn is already a mistake.",
              opponentMistake: {},
            },
            {
              move: "axb5",
              text: "Take. If Black takes back with the c-pawn, the long diagonal to a8 opens.",
            },
            {
              move: "cxb5",
              text: "Black takes back. Now nothing stands between f3 and the rook on a8.",
              opponentMistake: true,
            },
            {
              move: "Qf3",
              text: "The queen attacks the rook on a8 along the long diagonal. Blocking with Nc6 fails to Qxc6+.",
              squares: "a8:key",
            },
            { move: "Qc7", text: "Black gives up the rook." },
            {
              move: "Qxa8",
              text: "Take the rook. You have won a rook for a pawn.",
            },
            {
              move: "a6",
              text: "Black hopes to trap your queen with Bb7.",
            },
            {
              move: "Qf3",
              text: "Bring the queen back to safety before Bb7 can trap it. Then take on c4 and develop.",
              arrows: "a8f3",
            },
          ],
        },
      ],
      takeaways: [
        "Do not take on d5 when a pin can be broken with a check: the Elephant Trap.",
        "Against b5 in the Accepted, a4 attacks the pawn chain.",
        "When the long diagonal to a8 opens, Qf3 hits the rook.",
      ],
    },
  ],
};

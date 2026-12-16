import type { CourseSource } from "../../../src/lib/lessons/build";

const ORTHODOX = "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6";

export const qgdBlack: CourseSource = {
  id: "qgd-black",
  title: "Queen's Gambit Declined for Black",
  summary:
    "A solid answer to 1.d4 and 2.c4: hold d5 with ...e6, develop, castle, then free your game with ...e5 or ...c5. Also the minority attack and a plan against the London.",
  group: "openings",
  level: "beginner",
  order: 11,
  openingTags: ["Queens_Gambit_Declined"],
  lessons: [
    {
      slug: "setup",
      title: "The solid setup and the Elephant trap",
      goal: "Learn the classic Queen's Gambit Declined setup: hold d5 with ...e6, develop the knights, put the bishop on e7 and castle. You will also learn the Elephant trap, which punishes White for grabbing the d5 pawn.",
      side: "black",
      openingTags: [
        "Queens_Gambit_Declined",
        "Queens_Gambit_Declined_Orthodox_Defense",
      ],
      lines: [
        {
          id: "main",
          title: "Hold d5, develop, castle",
          moves: [
            { move: "d4", text: "White takes the centre." },
            { move: "d5", text: "Take your share of the centre." },
            {
              move: "c4",
              text: "The Queen's Gambit. White offers the c4 pawn to pull your d5 pawn away from the centre.",
              squares: "d5:key",
            },
            {
              move: "e6",
              text: "Decline the gambit. The e6 pawn holds d5 firmly and opens the f8 bishop.",
              squares: "d5:key",
            },
            { move: "Nc3", text: "White adds pressure on d5." },
            {
              move: "Nf6",
              text: "Develop and guard d5 again.",
              squares: "d5:key",
            },
            {
              move: "Bg5",
              text: "White pins the f6 knight to your queen: if the knight moves, the queen on d8 is hit.",
              squares: "d8:bad",
            },
            {
              move: "Be7",
              text: "Break the pin. Now the knight is free again and you are one move from castling.",
              squares: "f6:key",
            },
            { move: "e3", text: "White opens the f1 bishop." },
            { move: "O-O", text: "Castle. Your king is safe." },
            { move: "Nf3", text: "White develops." },
            {
              move: "Nbd7",
              text: "Develop the last knight. It supports ...e5 or ...c5 later.",
              squares: "e5:key",
              alternatives: [
                {
                  move: "h6",
                  note: "6...h6, asking the bishop, is also good.",
                },
              ],
            },
            {
              move: "Rc1",
              text: "The rook goes to the c-file, where it may open later.",
            },
            {
              move: "c6",
              text: "A solid move. It guards d5 once more and gets ready for the plan in the next lesson.",
              squares: "d5:key",
              alternatives: [{ move: "h6", note: "7...h6 is also good." }],
            },
          ],
        },
        {
          id: "elephant",
          title: "The Elephant trap",
          minEndEval: 300,
          moves: [
            { move: "d4", text: "White takes the centre." },
            { move: "d5", text: "Take your share." },
            { move: "c4", text: "The Queen's Gambit." },
            { move: "e6", text: "Decline it and hold d5.", squares: "d5:key" },
            { move: "Nc3", text: "White develops." },
            { move: "Nf6", text: "Develop and guard d5." },
            { move: "Bg5", text: "White pins the knight." },
            {
              move: "Nbd7",
              text: "Develop the knight. This sets a trap: d5 looks weak, but it is not.",
              alternatives: [
                { move: "Be7", note: "4...Be7 is the safe main move." },
              ],
            },
            { move: "cxd5", text: "White swaps pawns." },
            { move: "exd5", text: "Take back with the pawn." },
            {
              move: "Nxd5",
              text: "White grabs d5, thinking the f6 knight is pinned. It is a mistake.",
              opponentMistake: true,
            },
            {
              move: "Nxd5",
              text: "Take anyway! You give your queen for a moment, but you get much more back.",
              arrows: "d8d5:alternative",
            },
            { move: "Bxd8", text: "White takes your queen." },
            {
              move: "Bb4+",
              text: "Check! White's only block is the queen on d2, and there it is pinned to the king.",
              squares: "e1:key",
            },
            { move: "Qd2", text: "White must block with the queen." },
            {
              move: "Bxd2+",
              text: "Take the queen. Queens are now off the board.",
              alternatives: [
                {
                  move: "Kxd8",
                  note: "Taking the bishop first also wins; the queen stays pinned.",
                },
              ],
            },
            { move: "Kxd2", text: "White takes back." },
            {
              move: "Kxd8",
              text: "Take the bishop. You are a piece for a pawn up. Plan: develop, castle by hand, and trade pieces.",
            },
          ],
        },
      ],
      takeaways: [
        "Hold d5 with ...e6, ...Nf6, ...c6.",
        "Break the Bg5 pin with ...Be7, then castle.",
        "Elephant trap: after Nxd5? Nxd5! Bxd8 Bb4+ you win material.",
      ],
    },
    {
      slug: "e5-break",
      title: "Free your game with ...e5",
      goal: "Learn the classic way to free a cramped QGD: take on c4, trade pieces with ...Nd5, then push ...e5 so your c8 bishop can breathe.",
      side: "black",
      openingTags: [
        "Queens_Gambit_Declined",
        "Queens_Gambit_Declined_Orthodox_Defense",
      ],
      startMoves: ORTHODOX,
      lines: [
        {
          id: "main",
          title: "dxc4, Nd5 and ...e5",
          moves: [
            { move: "Bd3", text: "White develops the last bishop." },
            {
              move: "dxc4",
              text: "Take now. White's bishop moved twice to take back, so you gain a move.",
              mistakes: [
                {
                  move: "Ne4",
                  why: "The knight looks active, but it is not supported by a pawn. After Nxe4 dxe4 Bxe7 Qxe7 Bxe4, White wins a pawn.",
                  refutation: "Nxe4 dxe4 Bxe7 Qxe7 Bxe4",
                },
              ],
            },
            { move: "Bxc4", text: "White takes back." },
            {
              move: "Nd5",
              text: "Offer trades. Your position is a bit cramped, and fewer pieces means more room for the rest.",
              arrows: "e7g5",
              squares: "c3:key",
            },
            { move: "Bxe7", text: "White trades bishops." },
            { move: "Qxe7", text: "Take back with the queen." },
            { move: "O-O", text: "White castles." },
            {
              move: "Nxc3",
              text: "Trade knights too.",
            },
            { move: "Rxc3", text: "White takes back with the rook." },
            {
              move: "e5",
              text: "Now the freeing push. It opens the diagonal for your c8 bishop.",
              arrows: "c8g4",
              squares: "e5:key",
            },
            { move: "Bb3", text: "White's bishop steps back." },
            { move: "exd4", text: "Trade in the centre." },
            {
              move: "exd4",
              text: "White takes back. Now d4 has no pawn beside it on c or e.",
            },
            {
              move: "Nf6",
              text: "Bring the knight back to guard your king. The game is close to equal. Plan: Be6 or Bg4, Rd8 and pressure on d4.",
              squares: "d4:key",
            },
          ],
        },
      ],
      takeaways: [
        "Cramped? Trade pieces with ...Nd5.",
        "Then free the c8 bishop with ...e5.",
        "After the trade on d4, White's lonely d4 pawn is a target.",
      ],
    },
    {
      slug: "c5-break",
      title: "Free your game with ...c5",
      goal: "Learn the other freeing push: ...c5. Against the quiet Bf4 setup, you strike at d4, take back with the bishop, and get active pieces.",
      side: "black",
      openingTags: ["Queens_Gambit_Declined"],
      startMoves: "d4 d5 c4 e6 Nc3 Nf6",
      lines: [
        {
          id: "main",
          title: "...c5 against Bf4",
          moves: [
            { move: "Nf3", text: "White develops." },
            { move: "Be7", text: "Develop and prepare to castle." },
            {
              move: "Bf4",
              text: "White puts the bishop on f4, outside the pawn chain.",
            },
            { move: "O-O", text: "Castle." },
            { move: "e3", text: "White opens the f1 bishop." },
            {
              move: "c5",
              text: "Strike at d4. With the bishop on f4, nothing pins your knight, so this is a good moment.",
              squares: "d4:key",
              alternatives: [
                { move: "b6", note: "6...b6 and ...Bb7 is also good." },
              ],
            },
            { move: "dxc5", text: "White takes." },
            {
              move: "Bxc5",
              text: "Take back with the bishop. It moved twice, but on c5 it is active.",
            },
            { move: "Qc2", text: "White develops the queen." },
            {
              move: "Nc6",
              text: "Develop. The knight eyes b4 and e5.",
            },
            { move: "a3", text: "White stops Nb4 and Bb4." },
            {
              move: "Qa5",
              text: "The queen hits the c3 knight from the side and adds pressure on the queenside.",
              squares: "c3:key",
            },
            { move: "Rd1", text: "White puts the rook on the d-file." },
            {
              move: "Be7",
              text: "Step back to safety before White can trap the bishop with b4.",
              arrows: "b2b4:bad",
            },
            { move: "Be2", text: "White develops." },
            {
              move: "Ne4",
              text: "Jump forward and attack c3. Your pieces are active.",
              squares: "c3:key",
            },
            { move: "cxd5", text: "White takes on d5." },
            { move: "Nxc3", text: "Trade first." },
            { move: "bxc3", text: "White takes back." },
            {
              move: "exd5",
              text: "Take back. You have an isolated d5 pawn but active pieces. The game is equal. Plan: Be6, Rac8 and Rfd8.",
            },
          ],
        },
      ],
      takeaways: [
        "...c5 frees your game when nothing pins your f6 knight.",
        "Take back with the bishop and keep your pieces active.",
        "Watch for b4 hitting a bishop on c5.",
      ],
    },
    {
      slug: "london",
      title: "Against the London System",
      goal: "Learn a simple plan against the London (Bf4, e3, Nf3, c3): ...d5, ...e6, ...c5 and ...Nc6, then trade off White's strong dark bishop with ...Bd6.",
      side: "black",
      openingTags: [
        "Queens_Pawn_Game_London_System",
        "Indian_Defense_London_System",
      ],
      startMoves: "d4 d5",
      lines: [
        {
          id: "main",
          title: "...c5, ...Nc6 and ...Bd6",
          moves: [
            {
              move: "Bf4",
              text: "The London System: the bishop comes out early.",
            },
            { move: "Nf6", text: "Develop." },
            { move: "e3", text: "White builds a solid pawn base." },
            { move: "e6", text: "Open the f8 bishop and hold d5." },
            { move: "Nf3", text: "White develops." },
            {
              move: "c5",
              text: "Hit d4. This is your active plan against the London.",
              squares: "d4:key",
            },
            { move: "c3", text: "White supports d4." },
            {
              move: "Nc6",
              text: "Develop and add pressure on d4.",
              squares: "d4:key",
            },
            { move: "Nbd2", text: "White develops." },
            {
              move: "Bd6",
              text: "Challenge the London bishop. It is White's best piece, so offer a trade.",
              squares: "f4:key",
            },
            { move: "Bg3", text: "White keeps the bishop." },
            { move: "O-O", text: "Castle." },
            { move: "Bd3", text: "White aims the bishop at your king." },
            {
              move: "b6",
              text: "Prepare Bb7, the home for your light bishop.",
              arrows: "c8b7",
              mistakes: [
                {
                  move: "Qb6",
                  why: "The queen goes after b2, but it leaves your d6 bishop without a guard. Bxd6 wins a piece.",
                  refutation: "Bxd6",
                },
              ],
            },
            { move: "O-O", text: "White castles." },
            { move: "Bb7", text: "The bishop looks along the long diagonal." },
            { move: "Qe2", text: "White develops the queen." },
            {
              move: "Bxg3",
              text: "Trade the London bishop. White's pawn structure gets a little worse after hxg3.",
            },
            { move: "hxg3", text: "White takes back." },
            {
              move: "Qc7",
              text: "Connect your rooks. The game is equal. Plan: Rac8 and Rfd8, and later ...c4 or ...e5.",
            },
          ],
        },
      ],
      takeaways: [
        "Against the London: ...d5, ...e6, ...c5, ...Nc6.",
        "Trade White's strong f4 bishop with ...Bd6.",
        "Before a queen raid, check which piece the queen was guarding.",
      ],
    },
    {
      slug: "minority",
      title: "The Exchange and the minority attack",
      goal: "Learn the plan White uses in the Exchange Variation, the minority attack: two queenside pawns push against your three to create a weak pawn. You will see the warning signs and a simple answer: bring your pieces to the kingside.",
      side: "black",
      openingTags: [
        "Queens_Gambit_Declined",
        "Queens_Gambit_Declined_Exchange_Variation",
      ],
      startMoves: "d4 d5 c4 e6 Nc3 Nf6",
      lines: [
        {
          id: "main",
          title: "Spot the minority attack",
          moves: [
            { move: "cxd5", text: "The Exchange Variation." },
            {
              move: "exd5",
              text: "Take back with the pawn. Your c8 bishop is now free.",
              arrows: "c8f5",
            },
            { move: "Bg5", text: "White pins the f6 knight." },
            {
              move: "c6",
              text: "Guard d5 and give your queen the b6 square.",
              squares: "d5:key",
              alternatives: [
                { move: "Be7", note: "5...Be7 first is just as good." },
              ],
            },
            { move: "e3", text: "White develops." },
            {
              move: "Be7",
              text: "Break the pin.",
              alternatives: [
                {
                  move: "Bf5",
                  note: "6...Bf5, trading the light bishops, is a good option too.",
                },
              ],
            },
            { move: "Bd3", text: "White develops." },
            { move: "Nbd7", text: "Develop the knight." },
            { move: "Qc2", text: "White lines up queen and bishop on h7." },
            { move: "O-O", text: "Castle." },
            { move: "Nf3", text: "White develops." },
            {
              move: "Re8",
              text: "The rook takes the half-open e-file and frees f8 for the knight.",
              squares: "e3:key",
            },
            { move: "O-O", text: "White castles." },
            {
              move: "Nf8",
              text: "The knight reroutes to g6, near your king.",
              squares: "g6:key",
            },
            {
              move: "Rab1",
              text: "Warning sign! The rook backs up b4 and b5: White's two queenside pawns will attack your three.",
              arrows: "b2b4",
              squares: "c6:bad b5:key",
            },
            {
              move: "Ne4",
              text: "Do not wait. Use your pieces on the kingside: Ne4 is backed by d5 and trades off White's attackers.",
              arrows: "d5e4",
              squares: "e4:good",
              alternatives: [{ move: "Ng6", note: "11...Ng6 is also good." }],
            },
          ],
        },
      ],
      takeaways: [
        "Minority attack: White's a- and b-pawns push to b5 to leave you a weak c-pawn.",
        "Signs: a rook on b1 and the b-pawn ready to go.",
        "Answer with kingside play: Ne4, Ng6, Bd6.",
      ],
    },
  ],
};

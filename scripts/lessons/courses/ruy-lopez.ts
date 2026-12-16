import type { CourseSource } from "../../../src/lib/lessons/build";

export const ruyLopez: CourseSource = {
  id: "ruy-lopez",
  title: "Ruy Lopez",
  summary:
    "The Spanish opening for White after 1.e4 e5: the bishop on b5 puts pressure on e5. Main line, Exchange, Berlin and the traps to avoid.",
  group: "openings",
  level: "beginner",
  order: 2,
  openingTags: ["Ruy_Lopez"],
  lessons: [
    {
      slug: "idea",
      title: "The Spanish bishop: pressure on e5",
      goal: "Learn the idea behind 3.Bb5: the bishop attacks the knight that defends e5. You will play the main moves up to castling, Re1 and h3, know when Bxc6 and Nxe5 really wins a pawn, and punish Black for forgetting it.",
      side: "white",
      openingTags: ["Ruy_Lopez", "Ruy_Lopez_Morphy_Defense"],
      lines: [
        {
          id: "main",
          title: "Castle, Re1, Bb3, c3 and h3",
          moves: [
            { move: "e4", text: "Take the centre with the king's pawn." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "The knight on c6 defends e5." },
            {
              move: "Bb5",
              text: "This is the Ruy Lopez, also called the Spanish. The bishop attacks the knight on c6, the piece that defends e5.",
              arrows: "f3e5",
              squares: "c6:key e5:key",
              alternatives: [
                {
                  move: "Bc4",
                  note: "The Italian Game is also a good choice.",
                },
              ],
            },
            {
              move: "a6",
              text: "Black asks the bishop: take the knight or step back?",
            },
            {
              move: "Ba4",
              text: "Keep the bishop and the pressure. Bxc6 and Nxe5 does not win a pawn yet: Black plays Qd4 and wins it back.",
              squares: "c6:key",
              alternatives: [
                {
                  move: "Bxc6",
                  note: "The Exchange Variation has its own lesson.",
                },
              ],
            },
            { move: "Nf6", text: "Black develops and attacks e4." },
            {
              move: "O-O",
              text: "Castle. Do not worry about e4: if Black takes it, Re1 or d4 wins it back.",
              alternatives: [
                { move: "d3", note: "Defending e4 with d3 is a calm option." },
              ],
            },
            { move: "Be7", text: "Black develops and gets ready to castle." },
            {
              move: "Re1",
              text: "The rook defends e4. Now Bxc6 and Nxe5 is a real threat, because Black can no longer win e4 back.",
              arrows: "a4c6",
              squares: "e5:key e4:key",
              alternatives: [
                { move: "d3", note: "d3 also defends e4 and is just as good." },
              ],
            },
            {
              move: "b5",
              text: "Black chases the bishop away from the knight on c6.",
            },
            {
              move: "Bb3",
              text: "Step back to b3. From there the bishop aims at f7, next to the black king.",
              squares: "f7:key",
              mistakes: [
                {
                  move: "Bxb5",
                  why: "The pawn on a6 defends b5. You give a bishop for one pawn.",
                  refutation: "axb5",
                },
              ],
            },
            { move: "d6", text: "Black defends e5 with a pawn." },
            {
              move: "c3",
              text: "Prepare d4, and make a safe square on c2 for your bishop.",
              arrows: "b3c2",
              squares: "c2:hint d4:key",
              mistakes: [
                {
                  move: "d4",
                  why: "Too early. Black takes on d4 twice and wins a pawn. If your queen takes back, c5 and c4 trap your bishop on b3.",
                  refutation: "Nxd4 Nxd4 exd4",
                },
              ],
            },
            { move: "O-O", text: "Black castles." },
            {
              move: "h3",
              text: "Take g4 away from the black bishop, so it cannot pin your knight on f3. Next you push d4 and build a big centre.",
              arrows: "d2d4:idea",
              squares: "g4:key",
              alternatives: [
                { move: "a4", note: "Attacking b5 with a4 is also good." },
              ],
            },
          ],
        },
        {
          id: "punish",
          title: "If Black castles too early",
          startMoves: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1",
          minEndEval: 100,
          moves: [
            {
              move: "O-O",
              text: "Black castles and forgets the threat on e5.",
              opponentMistake: true,
            },
            {
              move: "Bxc6",
              text: "Take the knight that defends e5.",
              arrows: "a4c6",
              squares: "e5:key",
            },
            { move: "dxc6", text: "Black takes back." },
            {
              move: "Nxe5",
              text: "Win the pawn. Qd4 does not work now: your rook on e1 defends e4, and the knight can go back to f3.",
              arrows: "e1e4",
              squares: "e4:good",
            },
            { move: "Nd7", text: "Black attacks the knight." },
            {
              move: "Nf3",
              text: "Go back to f3. You are a clean pawn up. Plan: d4, Nc3 and develop the rest.",
            },
          ],
        },
      ],
      takeaways: [
        "Bb5 attacks the knight that defends e5.",
        "Bxc6 and Nxe5 only wins a pawn once e4 is safe, after Re1.",
        "Main setup: O-O, Re1, Bb3, c3, h3, then d4.",
      ],
    },
    {
      slug: "plan",
      title: "The main line plan: d4, d5 and Nf1-g3",
      goal: "Learn what to do in the main line after the bishop goes to b3. You keep the bishop with Bc2, build the centre with d4, close it with d5 when the knight on c6 attacks it, and bring the b1 knight to g3 for a kingside attack.",
      side: "white",
      startMoves: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O",
      openingTags: ["Ruy_Lopez", "Ruy_Lopez_Closed"],
      lines: [
        {
          id: "main",
          title: "Centre first, then the knight trip",
          moves: [
            {
              move: "h3",
              text: "Stop Bg4 before you push d4. Then nothing can pin the knight on f3.",
              squares: "g4:key",
            },
            { move: "Na5", text: "Black attacks your bishop on b3." },
            {
              move: "Bc2",
              text: "Keep the bishop: step back to c2. There it defends e4, and later it can aim at h7.",
              squares: "e4:key",
            },
            { move: "c5", text: "Black gains space on the queenside." },
            {
              move: "d4",
              text: "Now take the centre. Your pawns on d4 and e4 control the middle of the board.",
              squares: "d4:good e4:good e5:key c5:key",
            },
            { move: "Qc7", text: "The queen defends e5 again." },
            {
              move: "Nbd2",
              text: "Develop the last knight. It heads for f1 and g3.",
              squares: "f1:key g3:key",
              alternatives: [
                {
                  move: "d5",
                  note: "Closing the centre at once is also very good.",
                },
              ],
            },
            { move: "Nc6", text: "The knight comes back to attack d4." },
            {
              move: "d5",
              text: "Push past the attack. The knight must go back, and you gain space in the centre.",
              squares: "d5:good c6:key",
              mistakes: [
                {
                  move: "dxc5",
                  why: "This opens the centre for Black's pieces and gives up your space. Your advantage is gone.",
                  refutation: "dxc5",
                },
              ],
            },
            { move: "Nd8", text: "The knight goes back." },
            {
              move: "Nf1",
              text: "Continue the trip. On d2 the knight blocked your bishop on c1; from f1 it goes to g3.",
              squares: "g3:key",
            },
            { move: "Ne8", text: "Black prepares f6 or f5 to fight back." },
            {
              move: "Ng3",
              text: "From g3 the knight eyes f5 and h5. Plan: Nf5, Nh2 and Ng4 or Qh5 on the kingside, while d5 keeps Black cramped.",
              squares: "f5:key",
              alternatives: [
                {
                  move: "a4",
                  note: "Opening the a-file with a4 is also strong.",
                },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "Play h3 before d4, and keep the bishop with Bc2.",
        "If a knight attacks d4, d5 gains space and pushes it back.",
        "The b1 knight goes d2, f1, g3 to help on the kingside.",
      ],
    },
    {
      slug: "exchange",
      title: "The Exchange Variation: a simple choice",
      goal: "Learn the Exchange Variation, a simple way to play the Ruy Lopez. You give the bishop for the knight, castle, open the centre with d4 and reach an endgame with four kingside pawns against three.",
      side: "white",
      openingTags: ["Ruy_Lopez", "Ruy_Lopez_Exchange_Variation"],
      lines: [
        {
          id: "main",
          title: "Trade, castle, open the centre",
          moves: [
            { move: "e4", text: "Take the centre with the king's pawn." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            {
              move: "Bb5",
              text: "Attack the knight that defends e5.",
              squares: "c6:key",
            },
            { move: "a6", text: "Black asks the bishop to decide." },
            {
              move: "Bxc6",
              text: "Take the knight. This is the Exchange Variation: simple, and it changes the pawns in your favour.",
              alternatives: [
                { move: "Ba4", note: "Keeping the bishop is the main line." },
              ],
            },
            {
              move: "dxc6",
              text: "Black takes with the d-pawn, to open lines for the queen and the bishop on c8.",
            },
            {
              move: "O-O",
              text: "Castle first. Nxe5 does not win a pawn yet: Qd4 would attack the knight and e4.",
              mistakes: [
                {
                  move: "Nxe5",
                  why: "The queen comes to d4 and attacks the knight and e4 at once. Black wins the pawn back and has the easier game.",
                  refutation: "Qd4 Nf3 Qxe4+",
                  minLoss: 40,
                },
              ],
            },
            { move: "f6", text: "Black defends e5 with a pawn." },
            {
              move: "d4",
              text: "Open the centre. Black's pawns on c6 and c7 are doubled: two pawns on one file, and they cannot make a passed pawn.",
              squares: "e5:key",
            },
            { move: "exd4", text: "Black takes." },
            {
              move: "Nxd4",
              text: "Take back with the knight. Count the kingside pawns: you have four (e, f, g, h), Black has three.",
              squares: "e4:good f2:good g2:good h2:good",
            },
            { move: "c5", text: "Black kicks the knight." },
            {
              move: "Nb3",
              text: "Step back to a safe square. If Black trades queens, the endgame suits you.",
              alternatives: [{ move: "Ne2", note: "Ne2 is also good." }],
            },
            { move: "Qxd1", text: "Black trades queens." },
            {
              move: "Rxd1",
              text: "Take back with the rook. It now holds the open d-file.",
              squares: "d8:key",
            },
            { move: "Bg4", text: "The bishop attacks your rook on d1." },
            {
              move: "f3",
              text: "Kick the bishop with a pawn. Plan: Nc3 and Be3, then push your kingside pawns to make a passed pawn, one that no enemy pawn can block or take.",
              squares: "g4:key",
            },
          ],
        },
      ],
      takeaways: [
        "After Bxc6 dxc6, castle before you take e5.",
        "Open the centre with d4, then trade queens.",
        "In the endgame your four kingside pawns beat Black's three.",
      ],
    },
    {
      slug: "berlin",
      title: "Against the Berlin: 3...Nf6",
      goal: "Learn a simple answer to the Berlin Defence, 3...Nf6. You castle, win the e-pawn back with Re1 and Nxe5, and get an easy position. You will also see a trap that wins the queen if Black grabs your bishop.",
      side: "white",
      openingTags: ["Ruy_Lopez", "Ruy_Lopez_Berlin_Defense"],
      lines: [
        {
          id: "main",
          title: "Castle, Re1 and Nxe5",
          moves: [
            { move: "e4", text: "Take the centre with the king's pawn." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            {
              move: "Bb5",
              text: "The Spanish bishop attacks the knight that defends e5.",
              squares: "c6:key",
            },
            {
              move: "Nf6",
              text: "The Berlin Defence. Black attacks e4 instead of playing a6.",
            },
            {
              move: "O-O",
              text: "Castle. If Black takes e4, your rook comes to e1 and wins the pawn back.",
              alternatives: [
                { move: "d3", note: "Defending e4 with d3 is a calm choice." },
              ],
            },
            { move: "Nxe4", text: "Black takes the pawn." },
            {
              move: "Re1",
              text: "Attack the knight with the rook. It must move, and then you take on e5.",
              squares: "e4:key",
            },
            {
              move: "Nd6",
              text: "The knight goes to d6 and attacks your bishop.",
            },
            {
              move: "Nxe5",
              text: "Win the pawn back. Your bishop on b5 is attacked, but taking it is a trap: see the next line.",
              arrows: "f3e5",
            },
            { move: "Be7", text: "Black develops and gets ready to castle." },
            {
              move: "Bf1",
              text: "Bring the bishop home, safe from the knight on d6. On f1 it also guards your king.",
            },
            { move: "Nxe5", text: "Black trades knights." },
            {
              move: "Rxe5",
              text: "Take back with the rook. It stands well on the open e-file.",
            },
            { move: "O-O", text: "Black castles." },
            {
              move: "d4",
              text: "Take the centre and open the way for your bishop on c1.",
              arrows: "c1f4:idea",
            },
            { move: "Bf6", text: "The bishop attacks your rook." },
            {
              move: "Re1",
              text: "Step back. The game is equal and easy to play: Bf4, c3, Nd2 and Bd3 come next.",
            },
          ],
        },
        {
          id: "trap",
          title: "The trap: 6...Nxb5?",
          startMoves: "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 Re1 Nd6",
          minEndEval: 500,
          moves: [
            {
              move: "Nxe5",
              text: "Win the pawn back. Your bishop hangs, but look at the open e-file and the black king on e8.",
              squares: "e8:key",
            },
            {
              move: "Nxb5",
              text: "Black grabs the bishop. That is a big mistake.",
              opponentMistake: true,
            },
            {
              move: "Nxc6+",
              text: "A discovered check: the knight moves and your rook gives check. The knight also attacks the queen on d8.",
              arrows: "e1e8",
              squares: "d8:key",
            },
            {
              move: "Be7",
              text: "Black must block the check. The queen is lost.",
            },
            {
              move: "Nxd8",
              text: "Take the queen. After Kxd8 you have given a bishop and a knight for a queen.",
            },
            { move: "Nd4", text: "The knight eyes c2." },
            {
              move: "d3",
              text: "Open the way for the bishop on c1. Your queen still guards c2.",
            },
            { move: "Kxd8", text: "The king takes the knight." },
            {
              move: "Be3",
              text: "Develop and attack the knight on d4. You have a queen for a bishop and a knight, and the black king is stuck in the middle. Trade pieces and the win is easy.",
              squares: "d4:key",
            },
          ],
        },
      ],
      takeaways: [
        "Against 3...Nf6, castle: Re1 and Nxe5 win the pawn back.",
        "Put the bishop back on f1 and play d4.",
        "If Black takes on b5, Nxc6+ is a discovered check that wins the queen.",
      ],
    },
    {
      slug: "traps",
      title: "Traps to avoid as White",
      goal: "Learn two traps that catch White players in the Ruy Lopez: grabbing e5 against 3...Nd4, and taking back with the queen in the Noah's Ark trap. You will see the safe moves and how to play on.",
      side: "white",
      openingTags: ["Ruy_Lopez"],
      lines: [
        {
          id: "bird",
          title: "Against 3...Nd4: trade, do not grab",
          moves: [
            { move: "e4", text: "Take the centre with the king's pawn." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            {
              move: "Bb5",
              text: "Attack the knight that defends e5.",
              squares: "c6:key",
            },
            {
              move: "Nd4",
              text: "Black jumps forward and offers to trade knights. Now e5 looks free.",
            },
            {
              move: "Nxd4",
              text: "Trade the knights. A black pawn comes to d4, and you castle next.",
              mistakes: [
                {
                  move: "Nxe5",
                  why: "The queen comes to g5 and attacks your knight on e5 and your pawn on g2 at once. You lose a piece.",
                  refutation: "Qg5",
                },
              ],
            },
            { move: "exd4", text: "Black takes back." },
            {
              move: "O-O",
              text: "Castle. Your king is safe and your rook can come to e1.",
            },
            { move: "c6", text: "Black chases the bishop." },
            {
              move: "Ba4",
              text: "Step back to a4. The bishop stays active and can go to b3 later.",
              alternatives: [{ move: "Bc4", note: "Bc4 is also good." }],
            },
            { move: "Nf6", text: "Black develops and attacks e4." },
            {
              move: "Re1",
              text: "Defend e4 with the rook.",
              squares: "e4:key",
            },
            { move: "Be7", text: "Black develops." },
            {
              move: "d3",
              text: "Defend e4 once more and open the way for the bishop on c1.",
            },
            { move: "O-O", text: "Black castles." },
            {
              move: "c3",
              text: "Attack the pawn on d4. If Black takes on c3, take back and push d4 later for a big centre.",
              squares: "d4:key",
            },
          ],
        },
        {
          id: "noahs-ark",
          title: "The Noah's Ark trap",
          startMoves: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4",
          moves: [
            {
              move: "a4",
              text: "Black has won a pawn on d4. Do not take it with the queen. Attack b5 with a4 instead.",
              squares: "b5:key",
              mistakes: [
                {
                  move: "Qxd4",
                  why: "c5 attacks the queen, and c4 then traps your bishop on b3. This is the Noah's Ark trap.",
                  refutation: "c5 Qc3 c4",
                },
              ],
            },
            { move: "Bb7", text: "Black develops the bishop." },
            { move: "O-O", text: "Castle first. The d4 pawn can wait." },
            { move: "Nf6", text: "Black develops." },
            {
              move: "axb5",
              text: "Take on b5 to open the a-file for your rook.",
            },
            { move: "axb5", text: "Black takes back." },
            { move: "Rxa8", text: "Trade the rooks on the open file." },
            { move: "Bxa8", text: "Black takes back with the bishop." },
            {
              move: "Na3",
              text: "The knight attacks b5. You win a pawn back and the game is equal.",
              squares: "b5:key",
            },
          ],
        },
      ],
      takeaways: [
        "Against 3...Nd4, trade knights; Nxe5 runs into Qg5.",
        "In the Noah's Ark trap, Qxd4 loses the bishop to c5 and c4.",
        "Before you take a pawn, check what the reply attacks.",
      ],
    },
  ],
};

import type { CourseSource } from "../../../src/lib/lessons/build";

export const blackE5: CourseSource = {
  id: "black-e5",
  title: "Playing against 1.e4 with 1...e5",
  summary:
    "A simple, sound repertoire for Black: 1...e5 and 2...Nc6 against the Italian, the Ruy Lopez and the Scotch, early queen raids and the Fried Liver.",
  group: "openings",
  level: "beginner",
  order: 6,
  openingTags: ["Italian_Game", "Ruy_Lopez", "Scotch_Game", "Kings_Pawn_Game"],
  lessons: [
    {
      slug: "italian",
      title: "Against the Italian: 3...Bc5",
      goal: "Play Black against 3.Bc4 with 3...Bc5, the calm Giuoco Piano. You will build the same solid setup as White in the quiet line, answer the c3 and d4 break with Bb4+ and d5, and win a piece when White attacks f7 with a lone knight.",
      side: "black",
      openingTags: [
        "Italian_Game",
        "Italian_Game_Giuoco_Piano",
        "Italian_Game_Giuoco_Pianissimo",
      ],
      lines: [
        {
          id: "quiet",
          title: "The quiet line: copy and improve",
          moves: [
            { move: "e4", text: "White takes the centre." },
            { move: "e5", text: "Answer in the centre with your own pawn." },
            { move: "Nf3", text: "White attacks e5." },
            {
              move: "Nc6",
              text: "Defend e5 with a knight. It also develops toward the centre.",
              squares: "e5:key",
            },
            { move: "Bc4", text: "The Italian bishop aims at f7." },
            {
              move: "Bc5",
              text: "Put your bishop on c5. It aims at f2, the weak square next to the white king.",
              squares: "f2:key",
              alternatives: [
                {
                  move: "Nf6",
                  note: "The Two Knights is sharper, see the Fried Liver lesson.",
                },
              ],
            },
            { move: "c3", text: "White prepares d4." },
            {
              move: "Nf6",
              text: "Develop and attack e4.",
              squares: "e4:key",
            },
            { move: "d3", text: "White defends e4 with a pawn." },
            {
              move: "d6",
              text: "Support e5 and open the way for the bishop on c8.",
              arrows: "c8g4:idea",
            },
            { move: "O-O", text: "White castles." },
            { move: "O-O", text: "Castle. Your king is safe." },
            { move: "Re1", text: "The rook defends e4." },
            {
              move: "a6",
              text: "Make a safe square on a7 for your bishop, so White's pawns cannot chase it with b4 or d4.",
              squares: "a7:hint",
            },
            { move: "Bb3", text: "White's bishop steps back too." },
            {
              move: "Ba7",
              text: "Step back to a7. The bishop still aims at f2 and is safe from pawns.",
              squares: "f2:key",
            },
            { move: "h3", text: "White stops Bg4." },
            {
              move: "h6",
              text: "Do the same: now Bg5 cannot pin your knight on f6.",
              squares: "g5:key",
            },
            { move: "Nbd2", text: "White develops the last knight." },
            {
              move: "Re8",
              text: "The rook supports e5. Plan: Be6 to trade White's strong bishop, then d5 in the centre.",
              arrows: "c8e6:idea",
            },
          ],
        },
        {
          id: "d4",
          title: "Against c3 and d4: Bb4+ and d5",
          startMoves: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6",
          moves: [
            { move: "d4", text: "White strikes in the centre." },
            {
              move: "exd4",
              text: "Take the pawn. Your bishop on c5 was attacked.",
            },
            { move: "cxd4", text: "White takes back with a big centre." },
            {
              move: "Bb4+",
              text: "Give check. The bishop gets out of the pawns' way and asks White to block.",
              squares: "e1:key",
              mistakes: [
                {
                  move: "Bb6",
                  why: "White pushes e5 and kicks your knight. Then d5 comes too: White's pawns roll forward.",
                  refutation: "e5",
                },
              ],
            },
            { move: "Bd2", text: "White blocks with the bishop." },
            {
              move: "Bxd2+",
              text: "Trade the bishops. Fewer white pieces means less danger.",
            },
            { move: "Nbd2", text: "White takes back with the knight." },
            {
              move: "d5",
              text: "Hit the centre at once. This is the key move: it breaks the white pawn pair on d4 and e4.",
              squares: "d5:key e4:key c4:key",
            },
            { move: "exd5", text: "White takes." },
            {
              move: "Nxd5",
              text: "Take back with the knight. It stands well in the centre.",
              squares: "d5:good",
            },
            {
              move: "Qb3",
              text: "White attacks your knight on d5 twice and eyes b7.",
            },
            {
              move: "Nce7",
              text: "Defend the knight on d5 with your other knight.",
              squares: "d5:key",
            },
            { move: "O-O", text: "White castles." },
            {
              move: "O-O",
              text: "Castle. The game is equal: White's d4 pawn is alone, and your knight on d5 blocks it.",
              squares: "d4:key",
            },
          ],
        },
        {
          id: "ng5",
          title: "Punish the lone knight on g5",
          startMoves: "e4 e5 Nf3 Nc6 Bc4 Bc5",
          minEndEval: 300,
          moves: [
            {
              move: "Ng5",
              text: "White attacks f7 with knight and bishop. But nothing defends the knight.",
              opponentMistake: true,
            },
            {
              move: "Qxg5",
              text: "Take the knight with your queen. The way from d8 to g5 is open.",
              arrows: "d8g5",
            },
            { move: "O-O", text: "White castles." },
            {
              move: "Qg6",
              text: "Step off the line of the bishop on c1. If you stay, d4 attacks your bishop and opens that line to your queen.",
              arrows: "c1g5:bad",
              mistakes: [
                {
                  move: "d6",
                  why: "d4 attacks your bishop on c5 and opens the c1 bishop's line to your queen on g5. You lose a piece back.",
                  refutation: "d4",
                },
              ],
            },
            { move: "d3", text: "White opens the way for the bishop on c1." },
            { move: "Nf6", text: "Develop the knight." },
            { move: "Nc3", text: "White develops." },
            {
              move: "d6",
              text: "Develop calmly. You are a piece up: castle, trade pieces and the win gets easier.",
            },
          ],
        },
      ],
      takeaways: [
        "Against 3.Bc4, 3...Bc5 aims at f2.",
        "Against c3 and d4, check on b4, trade, then hit back with d5.",
        "A lone knight on g5 can be taken by the queen.",
      ],
    },
    {
      slug: "ruy-lopez",
      title: "Against the Ruy Lopez: 3...a6",
      goal: "Play Black against 3.Bb5. You ask the bishop with a6, develop with Nf6 and Be7, and chase it with b5 at the right moment. You will also see why castling too early loses e5, and how to punish White for grabbing e5 in the Exchange Variation.",
      side: "black",
      openingTags: [
        "Ruy_Lopez",
        "Ruy_Lopez_Morphy_Defense",
        "Ruy_Lopez_Closed",
      ],
      lines: [
        {
          id: "main",
          title: "a6, Nf6, Be7, b5",
          moves: [
            { move: "e4", text: "White takes the centre." },
            { move: "e5", text: "Answer in the centre." },
            { move: "Nf3", text: "White attacks e5." },
            {
              move: "Nc6",
              text: "Defend e5 with a knight.",
              squares: "e5:key",
            },
            {
              move: "Bb5",
              text: "The Ruy Lopez. The bishop attacks your knight, the defender of e5.",
            },
            {
              move: "a6",
              text: "Ask the bishop a question. If it takes on c6, you take back and e5 is still safe for now.",
              squares: "b5:key",
              alternatives: [
                { move: "Nf6", note: "The Berlin, 3...Nf6, is also good." },
              ],
            },
            { move: "Ba4", text: "White keeps the bishop." },
            {
              move: "Nf6",
              text: "Develop and attack e4.",
              squares: "e4:key",
            },
            { move: "O-O", text: "White castles." },
            {
              move: "Be7",
              text: "Develop the bishop and get ready to castle.",
            },
            {
              move: "Re1",
              text: "White defends e4. Now Bxc6 and Nxe5 is a real threat.",
            },
            {
              move: "b5",
              text: "Chase the bishop away from your knight on c6. Now e5 is safe.",
              squares: "a4:key",
              mistakes: [
                {
                  move: "O-O",
                  why: "White takes your knight on c6 and then wins the pawn on e5. Re1 guards e4, so you cannot win it back.",
                  refutation: "Bxc6 dxc6 Nxe5",
                },
              ],
            },
            {
              move: "Bb3",
              text: "The bishop steps back to b3 and aims at f7.",
            },
            {
              move: "d6",
              text: "Support e5 with a pawn and open the bishop on c8.",
            },
            { move: "c3", text: "White prepares d4." },
            { move: "O-O", text: "Castle. Your king is safe." },
            { move: "h3", text: "White stops Bg4." },
            {
              move: "Na5",
              text: "Attack the bishop on b3. White must spend a move to keep it.",
              squares: "b3:key",
            },
            { move: "Bc2", text: "The bishop steps back to c2." },
            {
              move: "c5",
              text: "Gain space on the queenside. Plan: Qc7 to support e5, and Nc6 to put pressure on d4.",
              squares: "d4:key",
            },
          ],
        },
        {
          id: "exchange",
          title: "If White grabs e5 in the Exchange",
          startMoves: "e4 e5 Nf3 Nc6 Bb5 a6",
          minEndEval: 30,
          moves: [
            {
              move: "Bxc6",
              text: "White takes your knight: the Exchange Variation.",
            },
            {
              move: "dxc6",
              text: "Take back toward the centre with the d-pawn. It opens lines for your queen and your bishop on c8.",
            },
            {
              move: "Nxe5",
              text: "White grabs the e5 pawn. It looks free, but it is not.",
              opponentMistake: { minLoss: 40 },
            },
            {
              move: "Qd4",
              text: "A double attack: the queen hits the knight on e5 and the pawn on e4.",
              squares: "e5:key e4:key",
            },
            { move: "Nf3", text: "The knight runs and attacks your queen." },
            {
              move: "Qxe4+",
              text: "Take e4 with check. You have won the pawn back.",
            },
            { move: "Qe2", text: "White blocks and offers a queen trade." },
            {
              move: "Qxe2+",
              text: "Trade queens. You have two bishops and a free game.",
            },
            { move: "Kxe2", text: "White's king takes back." },
            {
              move: "Bf5",
              text: "Develop with a threat on c2. Your two bishops are strong in this open endgame.",
              squares: "c2:key",
            },
          ],
        },
      ],
      takeaways: [
        "Against 3.Bb5, play a6, Nf6, Be7, then b5 when White plays Re1.",
        "Do not castle before b5: Bxc6 and Nxe5 wins your e5 pawn.",
        "In the Exchange, Nxe5 is met by Qd4, hitting e5 and e4.",
      ],
    },
    {
      slug: "scotch",
      title: "Against the Scotch: 4...Nf6",
      goal: "Play Black against 3.d4. You take on d4, develop with Nf6 to attack e4, and take back toward the centre with the b-pawn. Against the sharp 6.e5 you put your queen on e7 and your knight on d5.",
      side: "black",
      openingTags: ["Scotch_Game"],
      lines: [
        {
          id: "main",
          title: "Nf6, Bb4 and d5",
          moves: [
            { move: "e4", text: "White takes the centre." },
            { move: "e5", text: "Answer in the centre." },
            { move: "Nf3", text: "White attacks e5." },
            { move: "Nc6", text: "Defend e5.", squares: "e5:key" },
            { move: "d4", text: "The Scotch: White strikes in the centre." },
            {
              move: "exd4",
              text: "Take the pawn. You cannot hold e5, so trade it for White's d-pawn.",
              mistakes: [
                {
                  move: "Nf6",
                  why: "You leave e5 alone. White pushes d5, your knight on c6 must move, and e5 falls.",
                  refutation: "d5 Ne7 Nxe5",
                },
              ],
            },
            { move: "Nxd4", text: "White takes back with the knight." },
            {
              move: "Nf6",
              text: "Develop and attack the pawn on e4.",
              squares: "e4:key",
            },
            { move: "Nc3", text: "White defends e4." },
            {
              move: "Bb4",
              text: "Pin the knight on c3: it cannot move without exposing the king. Now e4 is attacked again.",
              arrows: "f6e4",
              squares: "c3:key",
            },
            { move: "Nxc6", text: "White trades knights." },
            {
              move: "bxc6",
              text: "Take back toward the centre with the b-pawn. Your pawn on c6 will support d5.",
            },
            { move: "Bd3", text: "White defends e4 again." },
            {
              move: "d5",
              text: "Strike in the centre. Now your pieces have room.",
              squares: "e4:key",
              alternatives: [
                { move: "O-O", note: "Castling first is also good." },
              ],
            },
            { move: "exd5", text: "White takes." },
            {
              move: "cxd5",
              text: "Take back. You have a pawn on d5 in the centre.",
              squares: "d5:good",
            },
            { move: "O-O", text: "White castles." },
            { move: "O-O", text: "Castle. Your king is safe." },
            { move: "Bg5", text: "White pins your knight on f6." },
            {
              move: "c6",
              text: "Support d5 with a pawn. The game is equal; plan Bd6, h6 and Re8.",
              squares: "d5:key",
            },
          ],
        },
        {
          id: "mieses",
          title: "Against 5.Nxc6 and 6.e5",
          startMoves: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6",
          moves: [
            { move: "Nxc6", text: "White trades knights at once." },
            {
              move: "bxc6",
              text: "Take back with the b-pawn, toward the centre.",
            },
            {
              move: "e5",
              text: "White kicks your knight on f6.",
            },
            {
              move: "Qe7",
              text: "Attack e5 with the queen. White must defend it.",
              squares: "e5:key",
            },
            { move: "Qe2", text: "White defends e5 with the queen." },
            {
              move: "Nd5",
              text: "Now move the knight to the centre. It is safe on d5.",
              squares: "d5:good",
            },
            { move: "c4", text: "White kicks the knight." },
            {
              move: "Ba6",
              text: "Pin the c4 pawn: if it takes on d5, your bishop takes the queen on e2.",
              squares: "e2:key",
              alternatives: [
                { move: "Nb6", note: "Stepping back to b6 is also good." },
              ],
            },
            { move: "b3", text: "White defends c4 again." },
            {
              move: "g6",
              text: "Prepare Bg7 to attack e5 again. Then castle. The game is equal.",
              arrows: "f8g7:idea g7e5:idea",
            },
          ],
        },
      ],
      takeaways: [
        "Against 3.d4, take with exd4, then Nf6 to attack e4.",
        "After Nxc6, take back with the b-pawn and play d5.",
        "Against e5, Qe7 attacks the pawn, then Nd5.",
      ],
    },
    {
      slug: "queen-raids",
      title: "Scholar's mate and early queen raids",
      goal: "Learn to stop the Scholar's mate: the queen and bishop both attack f7. You block with a knight or a pawn, never leave f7 to the queen, and then chase the white queen with your pieces to win time or material.",
      side: "black",
      openingTags: ["Kings_Pawn_Game", "Kings_Pawn_Game_Wayward_Queen_Attack"],
      lines: [
        {
          id: "qf3",
          title: "Against Qf3 and Bc4",
          moves: [
            { move: "e4", text: "White takes the centre." },
            { move: "e5", text: "Answer in the centre." },
            {
              move: "Qf3",
              text: "The queen comes out at once and aims at f7.",
              squares: "f7:key",
            },
            { move: "Nc6", text: "Develop the knight." },
            {
              move: "Bc4",
              text: "Now queen and bishop both aim at f7. White threatens Qxf7 mate.",
              arrows: "f3f7",
              squares: "f7:bad",
            },
            {
              move: "Nf6",
              text: "Block the queen's line to f7 with the knight. It also develops and attacks e4.",
              squares: "f7:key e4:key",
              mistakes: [
                {
                  move: "Nd4",
                  why: "It attacks the queen, but leaves f7 open. Qxf7 is checkmate.",
                  refutation: "Qxf7#",
                },
              ],
            },
            { move: "Ne2", text: "White develops the knight." },
            {
              move: "Bc5",
              text: "Develop your bishop. It aims at f2.",
              squares: "f2:key",
            },
            { move: "Nbc3", text: "White develops the other knight." },
            {
              move: "d6",
              text: "Support e5 and open the bishop on c8.",
            },
            { move: "d3", text: "White opens the bishop on c1." },
            {
              move: "Be6",
              text: "Challenge the bishop on c4, the piece that aims at f7. Next you castle: the early queen won nothing.",
              squares: "c4:key",
            },
          ],
        },
        {
          id: "qh5",
          title: "Punish a wild g4",
          minEndEval: 300,
          moves: [
            { move: "e4", text: "White takes the centre." },
            { move: "e5", text: "Answer in the centre." },
            { move: "Qh5", text: "The queen attacks e5 and f7." },
            {
              move: "Nc6",
              text: "Defend e5 with the knight.",
              squares: "e5:key",
            },
            {
              move: "Bc4",
              text: "White threatens Qxf7 mate.",
              arrows: "h5f7",
              squares: "f7:bad",
            },
            {
              move: "g6",
              text: "Block the mate and attack the queen with a pawn.",
              squares: "h5:key",
              mistakes: [
                {
                  move: "Nf6",
                  why: "The knight attacks the queen, but f7 is still open. Qxf7 is checkmate.",
                  refutation: "Qxf7#",
                },
              ],
            },
            { move: "Qf3", text: "The queen aims at f7 again." },
            {
              move: "Nf6",
              text: "Block the line to f7 with the knight.",
              squares: "f7:key",
            },
            {
              move: "g4",
              text: "White pushes a pawn to kick your knight. This is a mistake.",
              opponentMistake: true,
            },
            {
              move: "Nd4",
              text: "Attack the queen and the pawn on c2. A knight on c2 would fork the king and the rook on a1.",
              squares: "f3:key c2:key",
              mistakes: [
                {
                  move: "Nxg4",
                  why: "Your knight leaves f6, so the line to f7 opens. Qxf7 is checkmate.",
                  refutation: "Qxf7#",
                },
              ],
            },
            { move: "Qg3", text: "The queen runs and attacks e5." },
            {
              move: "Nxc2+",
              text: "Fork: the knight checks the king and attacks the rook on a1.",
              squares: "e1:key a1:key",
            },
            { move: "Kd1", text: "The king steps aside." },
            { move: "Nxa1", text: "Take the rook." },
            { move: "Qxe5+", text: "White takes e5 with check." },
            {
              move: "Qe7",
              text: "Block with the queen and offer a trade. With a rook up, trades help you.",
            },
            { move: "Qxe7+", text: "White trades queens." },
            {
              move: "Bxe7",
              text: "Take back. You are a rook up: develop, castle and push your extra material.",
            },
          ],
        },
      ],
      takeaways: [
        "When queen and bishop aim at f7, block with Nf6 or g6.",
        "Never move the knight from f6 while f7 is attacked twice.",
        "Then chase the queen with your pieces, and look for Nd4.",
      ],
    },
    {
      slug: "fried-liver",
      title: "The Fried Liver defence done right",
      goal: "Play the Two Knights, 3...Nf6, without fear of Ng5. You block with d5 and answer exd5 with Na5, never Nxd5. You will learn three White tries: Bb5+, the calm d3, and the tricky Qf3.",
      side: "black",
      startMoves: "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5",
      openingTags: ["Italian_Game", "Italian_Game_Two_Knights_Defense"],
      lines: [
        {
          id: "bb5",
          title: "Na5, then chase the pieces",
          moves: [
            {
              move: "d5",
              text: "Block the bishop's line to f7 with a pawn. Now only the knight attacks f7, and your king defends it.",
              squares: "f7:key c4:key",
              mistakes: [
                {
                  move: "h6",
                  why: "It attacks the knight but leaves f7 open. Nxf7 attacks your queen and rook at once.",
                  refutation: "Nxf7 Qe7 Nxh8",
                },
              ],
            },
            { move: "exd5", text: "White takes the pawn." },
            {
              move: "Na5",
              text: "Attack the bishop. You give a pawn, but you avoid the Fried Liver and develop fast.",
              squares: "c4:key",
              mistakes: [
                {
                  move: "Nxd5",
                  why: "Natural but risky. Nxf7 Kxf7 Qf3+ drags your king into the open: the Fried Liver.",
                  refutation: "Nxf7 Kxf7 Qf3+ Ke6 Nc3",
                  minLoss: 40,
                },
              ],
            },
            { move: "Bb5+", text: "The bishop checks." },
            {
              move: "c6",
              text: "Block with a pawn. You offer it to open lines for your pieces.",
            },
            { move: "dxc6", text: "White takes." },
            {
              move: "bxc6",
              text: "Take back. Your rook on a8 and bishop on c8 now have open lines.",
            },
            { move: "Be2", text: "The bishop steps back." },
            {
              move: "h6",
              text: "Chase the knight on g5. White has moved it twice already.",
              squares: "g5:key",
            },
            { move: "Nf3", text: "The knight goes back." },
            {
              move: "e4",
              text: "Chase it again with the pawn. You gain space and time.",
              squares: "f3:key",
            },
            { move: "Ne5", text: "The knight jumps to e5." },
            {
              move: "Bd6",
              text: "Develop and attack the knight. You are a pawn down, but your pieces are active and you castle next.",
              squares: "e5:key",
            },
          ],
        },
        {
          id: "d3",
          title: "Against the calm 6.d3",
          moves: [
            { move: "d5", text: "Block the line to f7." },
            { move: "exd5", text: "White takes." },
            { move: "Na5", text: "Attack the bishop.", squares: "c4:key" },
            { move: "d3", text: "White keeps the bishop and the extra pawn." },
            {
              move: "h6",
              text: "Chase the knight on g5 first.",
              squares: "g5:key",
            },
            { move: "Nf3", text: "The knight goes back." },
            {
              move: "e4",
              text: "Kick the knight again. You gain time and space.",
              squares: "f3:key",
            },
            { move: "Qe2", text: "White pins your e4 pawn to your king." },
            {
              move: "Nxc4",
              text: "Take the bishop that was aiming at f7.",
            },
            { move: "dxc4", text: "White takes back." },
            {
              move: "Bc5",
              text: "Develop with your bishop. You are a pawn down but ahead in development, and Black is doing well.",
              squares: "f2:key",
            },
          ],
        },
        {
          id: "qf3",
          title: "Against the tricky 8.Qf3",
          moves: [
            { move: "d5", text: "Block the line to f7." },
            { move: "exd5", text: "White takes." },
            { move: "Na5", text: "Attack the bishop.", squares: "c4:key" },
            { move: "Bb5+", text: "The bishop checks." },
            { move: "c6", text: "Block with a pawn." },
            { move: "dxc6", text: "White takes." },
            { move: "bxc6", text: "Take back." },
            {
              move: "Qf3",
              text: "White attacks the pawn on c6 and the rook on a8 behind it.",
              squares: "a8:key",
            },
            {
              move: "cxb5",
              text: "Take the bishop. You give the rook on a8, but get a bishop and fast development.",
            },
            { move: "Qxa8", text: "White takes the rook." },
            {
              move: "Qc7",
              text: "Threat: Bb7 hits the white queen in the corner, where it has almost no squares. White must run back at once.",
              arrows: "c8b7",
              squares: "a8:key",
            },
            { move: "Qf3", text: "White's queen runs back." },
            {
              move: "Nc6",
              text: "Bring the knight back to the centre. It guards e5 and can jump to d4.",
              squares: "d4:key",
            },
            { move: "c3", text: "White takes d4 away from your knight." },
            {
              move: "Bg4",
              text: "Develop with a threat: the bishop attacks the queen. Your knight on f6 guards the bishop.",
              squares: "f3:key",
            },
            { move: "Qg3", text: "The queen steps away." },
            {
              move: "Bf5",
              text: "Step back to f5, where the bishop is safe and controls d3 and c2. You are an exchange (a rook for a bishop) and a pawn down, but White's queenside pieces are still at home: the position is roughly equal.",
              squares: "c2:key",
            },
          ],
        },
      ],
      takeaways: [
        "Against Ng5, block with d5.",
        "After exd5, play Na5, not Nxd5.",
        "A pawn down, chase White's pieces and develop fast.",
      ],
    },
  ],
};

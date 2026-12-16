import type { CourseSource } from "../../../src/lib/lessons/build";

const OPEN_START =
  "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Be2 e5 Nb3 Be7 O-O O-O";

export const sicilianDefence: CourseSource = {
  id: "sicilian-defence",
  title: "Sicilian Defence basics",
  summary:
    "A fighting answer to 1.e4 for Black. One simple Open Sicilian setup, the Alapin, early queen and bishop tricks, and the Smith-Morra Gambit.",
  group: "openings",
  level: "beginner",
  order: 7,
  openingTags: ["Sicilian_Defense"],
  lessons: [
    {
      slug: "idea",
      title: "Why 1...c5 and the Open Sicilian",
      goal: "Learn why 1...c5 is a good fighting move and how to reach a safe Open Sicilian. This course uses one simple setup, the Classical: knights on c6 and f6, pawns on d6 and e5, bishop on e7, then castle.",
      side: "black",
      openingTags: ["Sicilian_Defense", "Sicilian_Defense_Classical_Variation"],
      lines: [
        {
          id: "main",
          title: "The Classical setup",
          moves: [
            { move: "e4", text: "White takes the centre." },
            {
              move: "c5",
              text: "This is the Sicilian. The c5 pawn fights for d4 from the side. The position is unbalanced, so both sides can play for a win.",
              squares: "d4:key",
              alternatives: [
                {
                  move: "e5",
                  note: "1...e5 is also a fine reply, but this course is about 1...c5.",
                },
              ],
            },
            { move: "Nf3", text: "White develops and prepares d4." },
            {
              move: "d6",
              text: "The d6 pawn guards e5, so White's e-pawn cannot push forward easily. It also opens a path for the bishop on c8.",
              squares: "e5:key",
              alternatives: [
                {
                  move: "Nc6",
                  note: "2...Nc6 is just as good and often reaches the same position.",
                },
              ],
            },
            { move: "d4", text: "White opens the centre." },
            {
              move: "cxd4",
              text: "Take. You swap a side pawn for White's centre pawn. That is the deal of the Sicilian: you keep two centre pawns, d6 and e7, against one.",
              alternatives: [
                {
                  move: "Nf6",
                  note: "3...Nf6 first is also good; you take on d4 next move.",
                },
              ],
              mistakes: [
                {
                  move: "e5",
                  why: "This leaves e5 loose. After dxe5 dxe5 the queens come off with check, you lose the right to castle and White wins the e5 pawn.",
                  refutation: "dxe5 dxe5 Qxd8+ Kxd8 Nxe5",
                },
              ],
            },
            {
              move: "Nxd4",
              text: "White takes back. The c-file now has no black pawn, so your rooks can use it later.",
            },
            {
              move: "Nf6",
              text: "Develop with a threat: the knight attacks the e4 pawn, so White must spend a move to defend it.",
              squares: "e4:key",
            },
            { move: "Nc3", text: "White defends e4 with the knight." },
            {
              move: "Nc6",
              text: "Develop the other knight. It attacks the knight on d4 and controls e5 and d4.",
              squares: "d4:key",
              alternatives: [
                {
                  move: "a6",
                  note: "5...a6 is the Najdorf, a great but sharper choice.",
                },
              ],
            },
            { move: "Be2", text: "A calm move. White gets ready to castle." },
            {
              move: "e5",
              text: "Kick the d4 knight and take space. The d5 square is now a hole: no black pawn can guard it, so keep pieces watching it.",
              squares: "d5:bad d4:key",
              mistakes: [
                {
                  move: "Nxe4",
                  why: "The e4 pawn is not free: the knight on c3 defends it. After Nxe4 you have given a knight for one pawn.",
                  refutation: "Nxe4 d5 Ng3",
                },
              ],
            },
            { move: "Nb3", text: "The knight steps back to a safe square." },
            {
              move: "Be7",
              text: "Develop the bishop. On e7 it guards the d6 pawn and clears the way to castle.",
              squares: "d6:key",
            },
            { move: "O-O", text: "White castles." },
            {
              move: "O-O",
              text: "Castle. Your king is safe and your pieces are out. The position is equal and full of play. The plan comes in the last lesson.",
            },
          ],
        },
      ],
      takeaways: [
        "1...c5 trades a side pawn for White's d4 pawn: you keep two centre pawns.",
        "Classical setup: Nf6, Nc6, d6, e5, Be7, castle.",
        "After ...e5, the d5 square is a hole: keep pieces watching it.",
      ],
    },
    {
      slug: "alapin",
      title: "Against the Alapin: 2.c3",
      goal: "Learn a simple, safe answer to 2.c3: hit the centre with ...d5, take back with the queen, develop, and aim at White's isolated d4 pawn.",
      side: "black",
      openingTags: ["Sicilian_Defense", "Sicilian_Defense_Alapin_Variation"],
      startMoves: "e4 c5",
      lines: [
        {
          id: "main",
          title: "...d5 and a target on d4",
          moves: [
            {
              move: "c3",
              text: "This is the Alapin. White wants d4 next, taking back with the c-pawn to keep two centre pawns.",
            },
            {
              move: "d5",
              text: "Hit e4 at once. White cannot defend it with Nc3, because the c3 pawn takes that square.",
              squares: "e4:key",
              alternatives: [
                {
                  move: "Nf6",
                  note: "2...Nf6 is just as good, but it leads to other positions.",
                },
              ],
            },
            { move: "exd5", text: "White takes." },
            {
              move: "Qxd5",
              text: "Take back with the queen. An early queen is often risky, but here White has no Nc3 to chase it.",
            },
            { move: "d4", text: "White builds the centre." },
            {
              move: "Nf6",
              text: "Develop. The knight also guards your queen on d5.",
              squares: "d5:key",
              alternatives: [{ move: "Nc6", note: "4...Nc6 is also good." }],
              mistakes: [
                {
                  move: "Bg4",
                  why: "Nothing defends the bishop on g4. White's queen takes it from d1 through e2 and f3.",
                  refutation: "Qxg4",
                },
              ],
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "Bg4",
              text: "Pin the knight: if it moves, the queen on d1 is hit. The f3 knight defends d4, so the pin adds pressure on d4.",
              squares: "f3:key d1:key",
            },
            { move: "Be2", text: "White breaks the pin." },
            {
              move: "e6",
              text: "A solid pawn move. It opens the way for the bishop on f8.",
              arrows: "f8e7",
            },
            { move: "O-O", text: "White castles." },
            {
              move: "Nc6",
              text: "Develop with pressure. Now the c5 pawn, the c6 knight and the d5 queen all attack d4.",
              arrows: "c5d4 d5d4",
              squares: "d4:key",
            },
            { move: "h3", text: "White asks the bishop to decide." },
            {
              move: "Bh5",
              text: "Keep the pin. The bishop stays active and still watches f3.",
            },
            { move: "Be3", text: "White guards d4 with the bishop." },
            {
              move: "cxd4",
              text: "Trade now. After cxd4 White's d4 pawn has no pawns beside it on the c- or e-file. An isolated pawn like that is a long-term target.",
            },
            { move: "cxd4", text: "White takes back." },
            {
              move: "Be7",
              text: "Develop and get ready to castle.",
            },
            { move: "Nc3", text: "White develops and hits your queen." },
            {
              move: "Qd6",
              text: "Step back. The plan: castle, put rooks on c8 and d8, and press on the d4 pawn, which no pawn can ever defend.",
              squares: "d4:key",
            },
          ],
        },
      ],
      takeaways: [
        "Against 2.c3, strike with 2...d5: White cannot play Nc3.",
        "The queen on d5 is safe here; develop around it with Nf6, Bg4, e6, Nc6.",
        "After the trade on d4, White's isolated d4 pawn is your target.",
      ],
    },
    {
      slug: "early-tricks",
      title: "Early Bc4, Qh5 and Qxd4",
      goal: "Learn what to do when White tries quick attacks: an early Bc4 with Qh5, or an early queen in the centre after 2.d4 cxd4 3.Qxd4. You will gain time by attacking the queen with your pieces.",
      side: "black",
      openingTags: ["Sicilian_Defense", "Sicilian_Defense_Bowdler_Attack"],
      lines: [
        {
          id: "qh5",
          title: "2.Bc4 and 3.Qh5",
          minEndEval: 60,
          moves: [
            { move: "e4", text: "White takes the centre." },
            { move: "c5", text: "The Sicilian.", squares: "d4:key" },
            {
              move: "Bc4",
              text: "White aims the bishop at f7, hoping for a quick attack.",
            },
            {
              move: "e6",
              text: "Block the bishop. With a pawn on e6, the c4 bishop no longer sees f7. The move also opens your f8 bishop, which now guards c5.",
              arrows: "f8c5",
              squares: "e6:good f7:key",
              alternatives: [{ move: "Nc6", note: "2...Nc6 is also fine." }],
            },
            {
              move: "Qh5",
              text: "White brings the queen out early. It eyes c5 and f7.",
              opponentMistake: true,
            },
            {
              move: "Nc6",
              text: "Develop. The c5 pawn is safe: if Qxc5, your f8 bishop takes the queen.",
              alternatives: [
                {
                  move: "Nf6",
                  note: "Attacking the queen at once with 3...Nf6 is also good.",
                },
              ],
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "d5",
              text: "Strike the centre. The d5 pawn attacks the bishop on c4.",
              squares: "c4:key",
            },
            { move: "exd5", text: "White takes." },
            {
              move: "Nf6",
              text: "Attack the queen first. Moves that develop with a threat win time.",
              squares: "h5:key",
              mistakes: [
                {
                  move: "exd5",
                  why: "Taking with the pawn lets the bishop in. Bxd5 wins the pawn back, and bishop and queen both hit f7.",
                  refutation: "Bxd5",
                },
              ],
            },
            { move: "Qh4", text: "The queen moves away." },
            {
              move: "exd5",
              text: "Now take back. The d5 pawn attacks the c4 bishop again.",
              squares: "c4:key",
            },
            {
              move: "Bb5",
              text: "The bishop pins your c6 knight to the king.",
            },
            {
              move: "Be7",
              text: "Develop and get ready to castle. You have more pieces out and the queen on h4 is out of play. Black is better.",
            },
          ],
        },
        {
          id: "qxd4",
          title: "2.d4 cxd4 3.Qxd4",
          moves: [
            { move: "e4", text: "White takes the centre." },
            { move: "c5", text: "The Sicilian.", squares: "d4:key" },
            { move: "d4", text: "White opens the centre at once." },
            {
              move: "cxd4",
              text: "Take the pawn. White must spend a move to win it back.",
            },
            {
              move: "Qxd4",
              text: "The queen takes back in the middle of the board.",
            },
            {
              move: "Nc6",
              text: "Develop and attack the queen. White must move it again and loses time.",
              squares: "d4:key",
              mistakes: [
                {
                  move: "e5",
                  why: "This attacks the queen but leaves e5 undefended. Qxe5+ takes the pawn with check and swaps queens.",
                  refutation: "Qxe5+ Qe7 Qxe7+ Bxe7",
                },
              ],
            },
            { move: "Qd3", text: "The queen steps back." },
            {
              move: "g6",
              text: "Prepare a fianchetto: the bishop goes to g7, on the long diagonal from h8 to a1.",
              arrows: "f8g7",
              alternatives: [{ move: "Nf6", note: "4...Nf6 is also good." }],
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "Bg7",
              text: "The bishop on g7 looks down the long diagonal toward b2.",
              squares: "b2:key",
            },
            { move: "Nc3", text: "White develops." },
            {
              move: "d6",
              text: "Open the c8 bishop and control e5.",
            },
            { move: "Be2", text: "White gets ready to castle." },
            {
              move: "Nf6",
              text: "Develop the last knight. It guards your king's side.",
            },
            { move: "O-O", text: "White castles." },
            {
              move: "O-O",
              text: "Castle. Plan: Be6 and Rc8, and later Nb4 or Ne5 to hit the queen on d3 again.",
              arrows: "c6b4 c6e5",
            },
          ],
        },
      ],
      takeaways: [
        "Against Bc4, the pawn on e6 shuts the bishop off from f7.",
        "When White's queen comes out early, develop with threats and win time.",
        "After 3.Qxd4, Nc6 attacks the queen at once.",
      ],
    },
    {
      slug: "smith-morra",
      title: "The Smith-Morra Gambit accepted",
      goal: "Learn to take the pawn in the Smith-Morra Gambit and survive White's fast development. You will follow a safe setup with ...Nc6, ...d6, ...e6, ...Nf6 and ...Be7, then close the centre with ...e5.",
      side: "black",
      openingTags: ["Sicilian_Defense", "Sicilian_Defense_Smith-Morra_Gambit"],
      lines: [
        {
          id: "main",
          title: "Take, develop, close the centre",
          moves: [
            { move: "e4", text: "White takes the centre." },
            { move: "c5", text: "The Sicilian.", squares: "d4:key" },
            { move: "d4", text: "White opens the centre." },
            { move: "cxd4", text: "Take." },
            {
              move: "c3",
              text: "This is the Smith-Morra Gambit. A gambit is a pawn offered for quick development.",
            },
            {
              move: "dxc3",
              text: "Accept the pawn. It is safe if you develop carefully afterwards.",
            },
            {
              move: "Nxc3",
              text: "White takes back and is ahead in development.",
            },
            {
              move: "Nc6",
              text: "Develop. The knight guards d4 and e5.",
              squares: "d4:key e5:key",
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "d6",
              text: "Stop e4-e5 and open the c8 bishop.",
              squares: "e5:key",
              alternatives: [
                { move: "e6", note: "5...e6 first is just as good." },
              ],
            },
            { move: "Bc4", text: "The bishop aims at f7 again." },
            {
              move: "e6",
              text: "Block the bishop's path to f7. Your f7 pawn is now safe.",
              squares: "e6:good f7:key",
              alternatives: [
                { move: "a6", note: "6...a6 is also a good move." },
              ],
              mistakes: [
                {
                  move: "Bg4",
                  why: "f7 is now guarded only by the king. Bxf7+ and Ng5+ drive the king out, and the queen takes the g4 bishop.",
                  refutation: "Bxf7+ Kxf7 Ng5+ Ke8 Qxg4",
                },
              ],
            },
            { move: "O-O", text: "White castles." },
            {
              move: "Nf6",
              text: "Develop. The knight guards your king's side and h7.",
              alternatives: [
                { move: "Be7", note: "7...Be7 first is also good." },
                { move: "a6", note: "7...a6 is also fine." },
              ],
            },
            {
              move: "Qe2",
              text: "White's queen gets out of the way for a rook on d1.",
            },
            {
              move: "Be7",
              text: "Develop and prepare to castle.",
              mistakes: [
                {
                  move: "Nd4",
                  why: "The knight attacks the queen, but nothing defends it on d4. The f3 knight simply takes it.",
                  refutation: "Nxd4",
                },
              ],
            },
            { move: "Rd1", text: "The rook lines up against your d6 pawn." },
            {
              move: "e5",
              text: "Close the centre. Now the d6 pawn sits behind e5, guarded by the bishop on e7, and White's pieces have fewer open lines.",
              arrows: "e7d6",
              squares: "d6:good",
            },
            { move: "h3", text: "White stops Bg4." },
            {
              move: "O-O",
              text: "Castle. You are a pawn up with a safe king. Plan: Be6 to trade White's c4 bishop, then Rc8.",
            },
          ],
        },
      ],
      takeaways: [
        "Taking the Smith-Morra pawn is fine if you develop first.",
        "Put a pawn on e6 to shut the c4 bishop away from f7.",
        "Close the centre with ...e5 once the rook comes to d1.",
      ],
    },
    {
      slug: "plan",
      title: "The plan: ...a5, ...Nb4 and the ...d5 break",
      goal: "Learn what to do after the opening in the Classical setup. You will guard d5, gain space with ...a5, and free your game with the ...d5 pawn break when enough pieces support it.",
      side: "black",
      startMoves: OPEN_START,
      lines: [
        {
          id: "d5-break",
          title: "Prepare ...d5, then play it",
          minEndEval: 80,
          moves: [
            { move: "Be3", text: "White develops the last minor piece." },
            {
              move: "Be6",
              text: "The bishop guards d5, the key square in this structure. It also supports the ...d5 push later.",
              squares: "d5:key",
              mistakes: [
                {
                  move: "Nxe4",
                  why: "The e4 pawn is not free: the c3 knight guards it. After Nxe4 Nxe4 you have given a knight for one pawn.",
                  refutation: "Nxe4",
                },
              ],
            },
            { move: "Qd2", text: "White connects the rooks." },
            {
              move: "a5",
              text: "Push the a-pawn. It threatens a4, which would chase the b3 knight.",
              squares: "a4:key",
            },
            {
              move: "a4",
              text: "White stops the a-pawn, but now no white pawn can guard b4.",
            },
            {
              move: "Nb4",
              text: "Jump to b4. No pawn can chase it away, so it is an outpost: a safe home for a piece. From b4 it also watches d5.",
              squares: "b4:good d5:key",
            },
            {
              move: "f3",
              text: "White guards e4 again, but this slow move gives you time.",
              opponentMistake: { minLoss: 50 },
            },
            {
              move: "d5",
              text: "Now break! Four of your pieces back d5 (e6 bishop, both knights, queen) against three white attackers. The centre opens in your favour.",
              arrows: "d6d5",
              squares: "d5:key",
            },
            { move: "exd5", text: "White takes." },
            {
              move: "Nfxd5",
              text: "Take back with the f6 knight. Your pieces flood into the centre.",
              alternatives: [
                {
                  move: "Nbxd5",
                  note: "Taking with the b4 knight is just as good.",
                },
              ],
            },
            { move: "Nxd5", text: "White trades knights." },
            {
              move: "Nxd5",
              text: "Take back. The d5 knight is a monster and your pieces are more active. Plan: Qc7, rooks to c8 and d8, and use the open files.",
              squares: "d5:good",
            },
          ],
        },
        {
          id: "f4",
          title: "White plays f4: answer with ...d5",
          moves: [
            { move: "Be3", text: "White develops." },
            {
              move: "Be6",
              text: "Guard d5 with the bishop, as always in this setup.",
              squares: "d5:key",
            },
            {
              move: "f4",
              text: "White attacks e5 and wants to open the f-file.",
            },
            {
              move: "exf4",
              text: "Take. This removes White's f-pawn, so it can never push to f5 against your bishop.",
              alternatives: [
                {
                  move: "d5",
                  note: "Breaking with 10...d5 at once is also good.",
                },
              ],
            },
            { move: "Bxf4", text: "White takes back." },
            {
              move: "d5",
              text: "Break in the centre now. The bishop on e6 and the knight on f6 back it up.",
              arrows: "d6d5",
            },
            {
              move: "e5",
              text: "White pushes past and attacks your f6 knight.",
            },
            {
              move: "Ne4",
              text: "Jump forward to a good square. The knight is safe on e4: the d5 pawn guards it.",
              arrows: "d5e4",
            },
            { move: "Nxe4", text: "White trades the knight." },
            {
              move: "dxe4",
              text: "Take back. The d-file is now open between the queens.",
              arrows: "d8d1",
            },
            {
              move: "c3",
              text: "White takes the d4 and b4 squares away from your pieces.",
            },
            {
              move: "Qxd1",
              text: "Trade queens on the open file. The game is equal and calm.",
            },
            { move: "Raxd1", text: "White takes back with the rook." },
            {
              move: "Rad8",
              text: "Take the open d-file with your rook. Plan: keep the e4 pawn guarded and bring the king toward the centre.",
              squares: "d1:key",
            },
          ],
        },
      ],
      takeaways: [
        "Guard d5 with Be6 and the knights; it is the key square.",
        "Gain space with ...a5 and put a knight on the b4 outpost.",
        "Play ...d5 when more of your pieces back it than attack it.",
      ],
    },
  ],
};

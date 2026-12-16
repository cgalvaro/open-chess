import type { CourseSource } from "../../../src/lib/lessons/build";

export const italianGame: CourseSource = {
  id: "italian-game",
  title: "Italian Game",
  summary:
    "A classic opening for White after 1.e4 e5: the bishop on c4 aims at f7. Quiet plans, the d4 break, the Two Knights and the Fried Liver.",
  group: "openings",
  level: "beginner",
  order: 1,
  openingTags: ["Italian_Game"],
  lessons: [
    {
      slug: "pianissimo",
      title: "The quiet Italian: c3 and d3",
      goal: "Learn the calm setup with c3 and d3 that many strong players use. You build a solid centre, castle, and improve your pieces slowly, with a clear plan for the middlegame.",
      side: "white",
      openingTags: ["Italian_Game", "Italian_Game_Giuoco_Pianissimo"],
      lines: [
        {
          id: "main",
          title: "Build, castle, regroup",
          moves: [
            { move: "e4", text: "Take the centre with the king's pawn." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            {
              move: "Bc4",
              text: "This is the Italian Game. The bishop aims at f7, the weakest square near the black king.",
              squares: "f7:key",
            },
            {
              move: "Bc5",
              text: "Black puts a bishop on c5 too. It aims at your f2 square.",
            },
            {
              move: "c3",
              text: "Prepare d4 one day, and take d4 away from the black knight.",
              squares: "d4:key",
              alternatives: [
                { move: "d3", note: "Playing d3 first is just as good." },
                { move: "O-O", note: "Castling first is also fine." },
              ],
              mistakes: [
                {
                  move: "Ng5",
                  why: "The knight attacks f7 alone and nothing defends it. The black queen takes it from d8.",
                  refutation: "Qxg5",
                },
              ],
            },
            { move: "Nf6", text: "Black develops and attacks e4." },
            {
              move: "d3",
              text: "Defend e4 with a pawn. This is the quiet setup: a solid centre with pawns on c3, d3 and e4.",
              squares: "c3:good d3:good e4:good",
              alternatives: [
                { move: "d4", note: "The sharp d4 break is the next lesson." },
              ],
            },
            { move: "d6", text: "Black builds the same kind of centre." },
            {
              move: "O-O",
              text: "Castle. The king is safe and the rook joins the game.",
              alternatives: [
                {
                  move: "Nbd2",
                  note: "Developing the knight first is also good.",
                },
                {
                  move: "b4",
                  note: "Gaining space on the queenside is also playable.",
                },
              ],
            },
            { move: "O-O", text: "Black castles too." },
            {
              move: "Re1",
              text: "The rook defends e4. Now the knight on f3 is free to move later.",
              squares: "e4:key",
              alternatives: [
                { move: "Bg5", note: "Pinning the knight is also good." },
                { move: "h3", note: "Stopping Bg4 first is also good." },
              ],
            },
            { move: "a6", text: "Black prepares b5 to chase your bishop." },
            {
              move: "Bb3",
              text: "Step back before you are pushed. On b3 the bishop still aims at f7 and is safe from b5 and d5.",
              squares: "f7:key",
              alternatives: [
                { move: "a4", note: "Stopping b5 with a pawn is also good." },
                { move: "Nbd2", note: "Developing first is also fine." },
              ],
            },
            { move: "Ba7", text: "Black also keeps the bishop safe." },
            {
              move: "h3",
              text: "A small but useful move. Black cannot play Bg4 to pin your knight, and Ng4 is also stopped.",
              squares: "g4:key",
            },
            { move: "h6", text: "Black makes the same kind of move." },
            {
              move: "Nbd2",
              text: "Develop the last knight. The plan: Nf1, then Ng3, and push d4 when you are ready.",
              squares: "f1:key g3:key",
            },
          ],
        },
      ],
      takeaways: [
        "c3 and d3 build a solid centre behind the bishop on c4.",
        "Castle, play Re1, and put the bishop on b3 before Black chases it.",
        "Plan: Nbd2 to f1 and g3, then d4 when you are ready.",
      ],
    },
    {
      slug: "centre-break",
      title: "The c3 and d4 break",
      goal: "Learn the sharp way to play the Italian: c3 and then d4 at once, to build a big pawn centre. You will see what to do after the check on b4, and how to win back the e4 pawn if Black grabs it.",
      side: "white",
      openingTags: ["Italian_Game", "Italian_Game_Classical_Variation"],
      lines: [
        {
          id: "main",
          title: "Big centre, active pieces",
          moves: [
            { move: "e4", text: "Take the centre with the king's pawn." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            {
              move: "Bc4",
              text: "The Italian bishop, aiming at f7.",
              squares: "f7:key",
            },
            { move: "Bc5", text: "Black's bishop aims at f2." },
            {
              move: "c3",
              text: "Prepare d4. When the pawn arrives on d4 it will also hit the bishop on c5.",
              arrows: "d2d4",
              squares: "d4:key",
            },
            { move: "Nf6", text: "Black attacks e4." },
            {
              move: "d4",
              text: "Strike in the centre now. The pawn attacks e5 and the bishop on c5 cannot stay.",
              squares: "e5:key c5:key",
              alternatives: [
                {
                  move: "d3",
                  note: "The quiet d3 is the safe choice from the last lesson.",
                },
              ],
            },
            { move: "exd4", text: "Black takes." },
            {
              move: "cxd4",
              text: "Take back with the c-pawn. Now you have two pawns side by side on d4 and e4.",
              squares: "d4:good e4:good",
              alternatives: [
                { move: "e5", note: "Pushing e5 is a sharp alternative." },
              ],
            },
            { move: "Bb4+", text: "The bishop gives check." },
            {
              move: "Bd2",
              text: "Block with the bishop. It offers a trade and keeps your centre.",
              alternatives: [
                {
                  move: "Nbd2",
                  note: "Blocking with the knight is also fine.",
                },
              ],
            },
            { move: "Bxd2+", text: "Black trades bishops." },
            {
              move: "Nbxd2",
              text: "Take back with the knight from b1. It develops, and the knight on f3 keeps guarding d4.",
              squares: "d4:key",
            },
            {
              move: "d5",
              text: "Black hits your centre at once. This is the best reply.",
            },
            {
              move: "exd5",
              text: "Take the pawn. If you wait, Black takes on e4.",
            },
            { move: "Nxd5", text: "Black takes back with the knight." },
            {
              move: "Qb3",
              text: "The queen lines up behind your bishop against d5 and also attacks the pawn on b7.",
              arrows: "c4d5",
              squares: "b7:key",
              alternatives: [
                { move: "O-O", note: "Castling first is just as good." },
              ],
            },
            { move: "Nce7", text: "Black defends the knight on d5." },
            {
              move: "O-O",
              text: "Castle. Your king is safe and your rooks can come to the centre.",
            },
            { move: "O-O", text: "Black castles too." },
            {
              move: "Rfe1",
              text: "The rook takes the e-file, which has no pawns. Plan: Ne4 or Ne5, and use your active pieces. Your d4 pawn gives you space.",
              squares: "e7:key",
              alternatives: [
                {
                  move: "Rad1",
                  note: "A rook behind the d-pawn is also good.",
                },
              ],
            },
          ],
        },
        {
          id: "grab",
          title: "If Black grabs e4",
          startMoves: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+",
          moves: [
            { move: "Bd2", text: "Block the check with the bishop." },
            {
              move: "Nxe4",
              text: "Black grabs your e4 pawn and attacks the bishop on d2.",
            },
            {
              move: "Bxb4",
              text: "Take the bishop that gave check. Now a trick wins the pawn back.",
            },
            { move: "Nxb4", text: "Black takes back." },
            {
              move: "Bxf7+",
              text: "Give the bishop for a pawn, with check. The black king must take, and then your queen attacks two things at once.",
              arrows: "c4f7",
            },
            { move: "Kxf7", text: "Black takes the bishop." },
            {
              move: "Qb3+",
              text: "Check, and the queen also attacks the knight on b4. That is a fork: one piece attacks two.",
              squares: "f7:key b4:key",
              mistakes: [
                {
                  move: "O-O",
                  why: "Without a check, Black has time to save the knight on b4. You stay a piece down.",
                  refutation: "Nf6",
                },
              ],
            },
            { move: "d5", text: "Black blocks the check." },
            {
              move: "Qxb4",
              text: "Take the knight. Material is equal again and the black king has lost the right to castle.",
              alternatives: [
                { move: "Ne5+", note: "Another check first is also good." },
              ],
              mistakes: [
                {
                  move: "O-O",
                  why: "Take the knight first. Otherwise it escapes and you stay a piece down.",
                  refutation: "Nc6",
                },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "c3 prepares d4 to build a big centre.",
        "Block Bb4+ with Bd2, take back with the b1 knight.",
        "If Black takes e4, Bxf7+ and Qb3+ win the material back.",
      ],
    },
    {
      slug: "two-knights",
      title: "Against the Two Knights",
      goal: "Learn what to do when Black answers 3.Bc4 with 3...Nf6. You can play safe with d3, or attack f7 with Ng5. You will see both, and what happens after Black gives a pawn with Na5.",
      side: "white",
      openingTags: ["Italian_Game", "Italian_Game_Two_Knights_Defense"],
      lines: [
        {
          id: "quiet",
          title: "The safe way: d3",
          moves: [
            { move: "e4", text: "Take the centre." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            { move: "Bc4", text: "The Italian bishop.", squares: "f7:key" },
            {
              move: "Nf6",
              text: "The Two Knights Defence. Black attacks e4 instead of playing Bc5.",
            },
            {
              move: "d3",
              text: "Defend e4 with a pawn. Safe and solid: you will castle and play c3, like in the quiet Italian.",
              squares: "e4:key",
              alternatives: [
                {
                  move: "Ng5",
                  note: "The sharp attack on f7, see the next line.",
                },
              ],
            },
            { move: "Bc5", text: "Black puts the bishop on c5." },
            {
              move: "c3",
              text: "Prepare d4 later and keep the black knight out of d4. This is the same plan as the quiet Italian.",
              alternatives: [
                { move: "O-O", note: "Castling first is also good." },
              ],
            },
            { move: "d6", text: "Black supports e5." },
            {
              move: "O-O",
              text: "Castle. Next: Re1, Bb3, h3 and Nbd2, like before.",
            },
          ],
        },
        {
          id: "attack",
          title: "The sharp way: Ng5",
          moves: [
            { move: "e4", text: "Take the centre." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            { move: "Bc4", text: "The Italian bishop.", squares: "f7:key" },
            { move: "Nf6", text: "The Two Knights Defence." },
            {
              move: "Ng5",
              text: "Attack f7 with knight and bishop. Black must defend it right now.",
              arrows: "c4f7",
              squares: "f7:key",
              alternatives: [
                { move: "d3", note: "The safe way from the first line." },
              ],
            },
            {
              move: "d5",
              text: "Black blocks the bishop's line to f7 with a pawn.",
            },
            {
              move: "exd5",
              text: "Take the pawn. Now the d5 pawn blocks the bishop again, so Black will try to win it back.",
              mistakes: [
                {
                  move: "Bb5",
                  why: "Now Black simply takes e4 and gets a pawn for free with a great centre.",
                  refutation: "dxe4",
                },
              ],
            },
            {
              move: "Na5",
              text: "Black's best move: the knight attacks your bishop and Black gives a pawn for quick development.",
            },
            {
              move: "Bb5+",
              text: "Move the bishop with check, so Black must block.",
              squares: "e8:key",
            },
            { move: "c6", text: "Black blocks with a pawn and offers it." },
            {
              move: "dxc6",
              text: "Take the pawn. You keep an extra pawn for now.",
              mistakes: [
                {
                  move: "Be2",
                  why: "Black takes back on d5 and the extra pawn is gone, with a nice centre for Black.",
                  refutation: "cxd5",
                },
              ],
            },
            {
              move: "bxc6",
              text: "Black takes back. Black is a pawn down but has open lines.",
            },
            {
              move: "Be2",
              text: "Step back to a safe square, out of reach of the black pawns. Keep the extra pawn.",
              alternatives: [{ move: "Bd3", note: "Bd3 is also good." }],
            },
            { move: "h6", text: "Black chases the knight." },
            {
              move: "Nf3",
              text: "The knight goes back home. It is attacked, and f3 is its best square.",
              alternatives: [
                {
                  move: "Nh3",
                  note: "The knight on h3 is also played by masters.",
                },
              ],
            },
            { move: "e4", text: "Black kicks the knight again." },
            {
              move: "Ne5",
              text: "Jump into the centre. On e5 the knight is safe and active. You are a pawn up; finish development with d4 and castling.",
              squares: "e5:good",
            },
          ],
        },
      ],
      takeaways: [
        "Against 3...Nf6, d3 is the safe choice and leads to the quiet Italian.",
        "Ng5 attacks f7; after d5 exd5 Na5 play Bb5+ and keep the pawn.",
        "After Na5 you are a pawn up, but Black develops fast: finish development.",
      ],
    },
    {
      slug: "fried-liver",
      title: "The Fried Liver attack",
      goal: "Learn the famous trap after 4.Ng5 d5 5.exd5 Nxd5. You give a knight on f7 to drag the black king into the open, then attack it with every piece.",
      side: "white",
      openingTags: ["Italian_Game", "Italian_Game_Two_Knights_Defense"],
      lines: [
        {
          id: "main",
          title: "Sacrifice on f7",
          minEndEval: 50,
          moves: [
            { move: "e4", text: "Take the centre." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            { move: "Bc4", text: "The Italian bishop.", squares: "f7:key" },
            { move: "Nf6", text: "The Two Knights Defence." },
            {
              move: "Ng5",
              text: "Attack f7 with two pieces.",
              arrows: "c4f7",
              squares: "f7:key",
            },
            { move: "d5", text: "Black blocks the bishop." },
            { move: "exd5", text: "Take the pawn." },
            {
              move: "Nxd5",
              text: "Black takes back with the knight. It looks natural, but it lets the bishop see f7 again.",
              opponentMistake: { minLoss: 60 },
            },
            {
              move: "Nxf7",
              text: "The Fried Liver. The knight on f7 attacks the queen and the rook at once, so the king must take it and come out into the open.",
              arrows: "g5f7",
              squares: "d8:key h8:key",
              alternatives: [
                { move: "d4", note: "The quieter d4 attack is also strong." },
              ],
            },
            { move: "Kxf7", text: "The king takes and stands in the open." },
            {
              move: "Qf3+",
              text: "Check. The queen also attacks the knight on d5, together with your bishop.",
              arrows: "c4d5",
              squares: "f7:key d5:key",
              mistakes: [
                {
                  move: "Nc3",
                  why: "Too slow. Without a check, Black has time to defend, and you are just a piece down.",
                  refutation: "Be6",
                },
              ],
            },
            {
              move: "Ke6",
              text: "The king must step forward to keep defending the knight on d5.",
            },
            {
              move: "Nc3",
              text: "Attack the knight on d5 a third time. Black can hold it with Nb4, but all your pieces join the attack and the black king stays in the open.",
              arrows: "f3d5 c4d5",
              squares: "d5:key",
            },
          ],
        },
        {
          id: "castle",
          title: "Castle and watch c2",
          startMoves:
            "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3 Nb4",
          moves: [
            {
              move: "O-O",
              text: "Castle to bring the rook. You have only one pawn for the knight, but the black king stands in the open. Next Re1 and d4 open more lines.",
              squares: "e6:key",
              alternatives: [
                {
                  move: "Bb3",
                  note: "Bb3 keeps the bishop safe and is also strong.",
                },
              ],
              mistakes: [
                {
                  move: "a3",
                  why: "It looks like it chases the knight, but the knight jumps to c2 with check and takes your rook.",
                  refutation: "Nxc2+ Kd1 Nxa1",
                },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "After 5...Nxd5, Nxf7 drags the king out.",
        "Keep giving checks and attacking d5 with every piece.",
        "Watch for the Nxc2+ fork: do not let a knight land there.",
      ],
    },
    {
      slug: "fried-liver-defence",
      title: "Defending against Ng5",
      goal: "Play the black side of the Two Knights. When White attacks f7 with Ng5, block with d5, and after exd5 play Na5 instead of the natural Nxd5. You give a pawn but avoid the Fried Liver.",
      side: "black",
      openingTags: ["Italian_Game", "Italian_Game_Two_Knights_Defense"],
      lines: [
        {
          id: "main",
          title: "Avoid the Fried Liver with Na5",
          moves: [
            { move: "e4", text: "White takes the centre." },
            { move: "e5", text: "Answer in the centre." },
            { move: "Nf3", text: "White attacks e5." },
            {
              move: "Nc6",
              text: "Defend e5 with a knight.",
              squares: "e5:key",
            },
            { move: "Bc4", text: "The Italian bishop aims at f7." },
            {
              move: "Nf6",
              text: "The Two Knights Defence. Attack the pawn on e4.",
              squares: "e4:key",
              alternatives: [
                { move: "Bc5", note: "Bc5 is the calm Italian, also good." },
              ],
            },
            { move: "Ng5", text: "White attacks f7 with two pieces." },
            {
              move: "d5",
              text: "Block the bishop's line to f7 with a pawn. Now only the knight attacks f7, and f7 is defended by the king.",
              squares: "f7:key c4:key",
              mistakes: [
                {
                  move: "h6",
                  why: "It attacks the knight but leaves f7 open. Nxf7 attacks your queen and rook at once.",
                  refutation: "Nxf7 Qe7 Nxh8",
                },
                {
                  move: "Nxe4",
                  why: "It grabs a pawn, but Bxf7+ drives your king out and White wins the knight on e4 back.",
                  refutation: "Bxf7+ Ke7 d4 h6 Nxe4 Kxf7",
                },
              ],
            },
            { move: "exd5", text: "White takes the pawn." },
            {
              move: "Na5",
              text: "Attack the bishop with the knight. You give a pawn but get fast development. Keep f7 safe.",
              squares: "c4:key",
              mistakes: [
                {
                  move: "Nxd5",
                  why: "Natural but risky. Nxf7 Kxf7 Qf3+ drags your king into the open: the Fried Liver.",
                  refutation: "Nxf7 Kxf7 Qf3+ Ke6 Nc3",
                  minLoss: 60,
                },
              ],
            },
            { move: "Bb5+", text: "The bishop checks." },
            {
              move: "c6",
              text: "Block with a pawn. You offer it to open lines for your pieces.",
              alternatives: [
                { move: "Bd7", note: "Blocking with the bishop is also fine." },
              ],
            },
            { move: "dxc6", text: "White takes." },
            {
              move: "bxc6",
              text: "Take back toward the centre. Your bishop on c8 and rook on a8 now have open lines.",
              alternatives: [
                { move: "Nxc6", note: "Taking with the knight is also fine." },
              ],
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
              text: "Chase it again with a pawn. You gain space and time.",
              squares: "f3:key",
            },
            { move: "Ne5", text: "The knight jumps to e5." },
            {
              move: "Bd6",
              text: "Develop and attack the knight. You are a pawn down, but your pieces are active and you will castle next.",
              squares: "e5:key",
              alternatives: [
                { move: "Bc5", note: "Bc5 is also good." },
                {
                  move: "Qd4",
                  note: "Attacking the knight with the queen is also played.",
                },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "Against Ng5, block f7's line with d5.",
        "After exd5, play Na5, not Nxd5.",
        "A pawn down, chase White's pieces and develop fast.",
      ],
    },
    {
      slug: "mistakes",
      title: "Typical beginner mistakes",
      goal: "Learn the mistakes beginners make most often in the Italian, for both sides. You will see why grabbing pawns and lone attacks fail, and win a game in eight moves with Legal's mate when Black gets greedy.",
      side: "white",
      openingTags: ["Italian_Game"],
      lines: [
        {
          id: "greed",
          title: "Do not grab defended pawns",
          moves: [
            { move: "e4", text: "Take the centre." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            { move: "Bc4", text: "The Italian bishop.", squares: "f7:key" },
            { move: "Bc5", text: "Black develops the bishop." },
            {
              move: "c3",
              text: "Calm development. Before you take a pawn, count who defends it.",
              alternatives: [
                { move: "d3", note: "Also good." },
                { move: "O-O", note: "Also good." },
              ],
              mistakes: [
                {
                  move: "Nxe5",
                  why: "The knight on c6 defends e5. After Nxe5 you have lost a knight for a pawn.",
                  refutation: "Nxe5",
                },
                {
                  move: "Ng5",
                  why: "A lone attack. Nothing protects the knight, and the black queen takes it.",
                  refutation: "Qxg5",
                },
              ],
            },
            { move: "Nf6", text: "Black develops." },
            {
              move: "d3",
              text: "Protect e4. Do not rush.",
              squares: "e4:key",
              alternatives: [
                { move: "d4", note: "The sharp break is also good." },
              ],
              mistakes: [
                {
                  move: "Bxf7+",
                  why: "You win a pawn and give a check, but you lose the bishop. A bishop is worth about three pawns.",
                  refutation: "Kxf7",
                },
              ],
            },
            { move: "d6", text: "Black supports e5." },
            {
              move: "O-O",
              text: "Castle. Your king is safe and you can start the plan with Re1, Bb3 and Nbd2.",
              alternatives: [
                { move: "Nbd2", note: "Also good." },
                { move: "b4", note: "Also playable." },
              ],
              mistakes: [
                {
                  move: "Bxf7+",
                  why: "Again, a bishop for one pawn. The king simply takes it, the checks run out, and you are a piece down.",
                  refutation: "Kxf7",
                },
              ],
            },
          ],
        },
        {
          id: "legal-mate",
          title: "Legal's mate: punish a greedy pin",
          moves: [
            { move: "e4", text: "Take the centre." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            { move: "Bc4", text: "The Italian bishop.", squares: "f7:key" },
            { move: "d6", text: "Black defends e5 a second time." },
            {
              move: "Nc3",
              text: "Develop the second knight. It controls d5.",
              squares: "d5:key",
              alternatives: [
                { move: "O-O", note: "Also good." },
                { move: "c3", note: "Also good." },
              ],
            },
            {
              move: "Bg4",
              text: "Black pins your knight: if it moves, the bishop takes your queen.",
            },
            {
              move: "h3",
              text: "Ask the bishop a question. It must take the knight or step back.",
              squares: "g4:key",
              alternatives: [{ move: "O-O", note: "Castling is also good." }],
            },
            {
              move: "Bh5",
              text: "Black keeps the pin. This is the mistake: the pin is not as strong as it looks.",
              opponentMistake: true,
            },
            {
              move: "Nxe5",
              text: "Take the pawn and give the queen! If the bishop takes it, you have mate in two.",
              arrows: "f3e5 h5d1:bad",
              squares: "f7:key d5:key",
            },
            {
              move: "Bxd1",
              text: "Black grabs the queen. That loses at once.",
              opponentMistake: true,
            },
            {
              move: "Bxf7+",
              text: "Check. The king has only one square, e7.",
              arrows: "c4f7",
            },
            { move: "Ke7", text: "The king steps up." },
            {
              move: "Nd5#",
              text: "Checkmate! Two knights and a bishop beat the queen because Black's king had no room.",
            },
          ],
        },
        {
          id: "legal-defended",
          title: "If Black does not take the queen",
          startMoves: "e4 e5 Nf3 Nc6 Bc4 d6 Nc3 Bg4 h3 Bh5",
          minEndEval: 150,
          moves: [
            {
              move: "Nxe5",
              text: "Take the pawn and leave your queen. Look what happens if Black does not take it.",
              arrows: "f3e5",
            },
            {
              move: "Nxe5",
              text: "Black takes the knight instead. This is better for Black, but still bad.",
            },
            {
              move: "Qxh5",
              text: "Take the bishop. You have won back the knight and you are a pawn up.",
            },
            { move: "Nxc4", text: "Black takes your bishop." },
            {
              move: "Qb5+",
              text: "Check, and the queen also attacks the knight on c4. That is a fork: one piece attacks two.",
              squares: "e8:key c4:key",
            },
            { move: "c6", text: "Black blocks." },
            {
              move: "Qxc4",
              text: "Take the knight back. You are a clean pawn up with a good position.",
            },
          ],
        },
      ],
      takeaways: [
        "Count defenders before you take a pawn.",
        "Bxf7+ for one pawn usually loses a piece.",
        "A pin on the queen is not always real: look for Legal's mate.",
      ],
    },
  ],
};

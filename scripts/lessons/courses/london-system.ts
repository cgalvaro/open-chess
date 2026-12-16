import type { CourseSource } from "../../../src/lib/lessons/build";

export const londonSystem: CourseSource = {
  id: "london-system",
  title: "London System",
  summary:
    "A solid setup for White with d4 and an early Bf4 that works against almost anything. The setup, the Ne5 attack, ...c5 and ...Qb6, and the King's Indian.",
  group: "openings",
  level: "beginner",
  order: 4,
  openingTags: [
    "Queens_Pawn_Game_London_System",
    "Indian_Defense_London_System",
  ],
  lessons: [
    {
      slug: "setup",
      title: "The London setup and move order",
      goal: "Learn the London System setup: d4, Bf4 before e3, then Nf3, Bd3, c3 and Nbd2. You will know why the moves come in this order and what to do when Black offers to trade bishops.",
      side: "white",
      openingTags: ["Queens_Pawn_Game_London_System"],
      lines: [
        {
          id: "main",
          title: "Bf4 first, then the pawn triangle",
          moves: [
            {
              move: "d4",
              text: "Start with the queen's pawn. The queen defends it.",
            },
            { move: "d5", text: "Black answers in the centre." },
            {
              move: "Bf4",
              text: "This is the London System. Bring the bishop out first: once you play e3, the pawn would shut it in.",
              arrows: "c1f4",
              squares: "e3:hint",
              alternatives: [
                {
                  move: "Nf3",
                  note: "Nf3 first is also fine; Bf4 comes next.",
                },
              ],
            },
            { move: "Nf6", text: "Black develops." },
            {
              move: "e3",
              text: "Now e3. The pawn supports d4 and opens the way for the bishop on f1.",
              arrows: "f1d3",
              squares: "d4:key",
            },
            { move: "e6", text: "Black opens the way for the bishop on f8." },
            {
              move: "Nf3",
              text: "Develop the knight. It guards d4 and can jump to e5 later.",
              squares: "e5:key",
            },
            {
              move: "Bd6",
              text: "Black offers to trade the dark-squared bishops.",
            },
            {
              move: "Bg3",
              text: "Keep your bishop. If Black takes on g3, take back with the h-pawn: the h-file opens for your rook.",
              arrows: "f4g3",
              alternatives: [
                {
                  move: "Nbd2",
                  note: "Nbd2 is also good: after Bxf4 exf4 you control e5.",
                },
                { move: "Bd3", note: "Bd3 is also good." },
              ],
            },
            { move: "O-O", text: "Black castles." },
            {
              move: "Bd3",
              text: "Develop the bishop. It aims at h7, next to the black king.",
              squares: "h7:key",
            },
            { move: "c5", text: "Black attacks your pawn on d4." },
            {
              move: "c3",
              text: "Support d4 with c3. Your pawns on c3, d4 and e3 form a solid triangle.",
              squares: "c3:good d4:good e3:good",
              alternatives: [
                { move: "dxc5", note: "Taking on c5 is also fine." },
              ],
            },
            { move: "Nc6", text: "Black adds pressure on d4." },
            {
              move: "Nbd2",
              text: "Develop to d2, because your pawn already stands on c3. The setup is done: next come Ne5 and the kingside attack.",
              arrows: "f3e5",
              squares: "f3:key",
            },
          ],
        },
      ],
      takeaways: [
        "Play Bf4 before e3, so the bishop is not shut in.",
        "Pawns on c3, d4 and e3; pieces on f4, d3, f3 and d2.",
        "If Black offers Bd6, keep your bishop with Bg3.",
      ],
    },
    {
      slug: "attack",
      title: "The plan: Ne5, f4 and the kingside",
      goal: "Learn the classic London attack. You put a knight on e5, support it with f4, bring the queen to f3 and push your g- and h-pawns toward the black king. You will also see the fork that wins a piece if Black takes on e5.",
      side: "white",
      startMoves: "d4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O Bd3 c5 c3 Nc6 Nbd2 b6",
      openingTags: ["Queens_Pawn_Game_London_System"],
      lines: [
        {
          id: "main",
          title: "Knight on e5, pawns forward",
          moves: [
            {
              move: "Ne5",
              text: "Jump to e5. A knight in the centre is strong, and from e5 it eyes f7 and c6.",
              squares: "e5:good",
              alternatives: [
                { move: "O-O", note: "Castling first is also good." },
                { move: "Qe2", note: "Qe2 is also good." },
              ],
            },
            { move: "Bb7", text: "Black develops the bishop." },
            {
              move: "f4",
              text: "Support the knight with a pawn. If Black takes on e5, fxe5 attacks the bishop on d6 and the knight on f6.",
              squares: "e5:key",
            },
            { move: "Ne7", text: "Black's knight heads for f5." },
            {
              move: "Qf3",
              text: "Bring the queen to the kingside, where the attack will be.",
              squares: "h5:key",
            },
            { move: "Nf5", text: "The knight attacks your bishop on g3." },
            {
              move: "Bf2",
              text: "Keep the bishop: step back to f2. There it guards the pawn on e3 and is safe from the knight.",
              squares: "d4:key",
            },
            { move: "Be7", text: "Black's bishop steps back." },
            {
              move: "g4",
              text: "Kick the knight away with the g-pawn.",
              squares: "f5:key",
            },
            { move: "Nd6", text: "The knight goes back." },
            {
              move: "h4",
              text: "Push h4 too. Plan: g5 to chase the knight on f6, then attack h7. The game is balanced, but Black must defend well.",
              arrows: "g4g5:idea",
              squares: "h7:key",
            },
          ],
        },
        {
          id: "fork",
          title: "If Black takes on e5",
          startMoves: "Ne5 Bb7 f4",
          minEndEval: 300,
          moves: [
            {
              move: "Nxe5",
              text: "Black trades knights. It looks natural, but it is a mistake.",
              opponentMistake: true,
            },
            {
              move: "fxe5",
              text: "Take back with the f-pawn. The pawn attacks the bishop on d6 and the knight on f6: a fork, one piece attacks two.",
              squares: "d6:key f6:key",
            },
            {
              move: "Bxe5",
              text: "Black saves the bishop by taking the pawn on e5.",
            },
            {
              move: "Bxe5",
              text: "Take the bishop. You have won a piece for a pawn.",
            },
          ],
        },
      ],
      takeaways: [
        "Ne5 and f4 make a strong knight in the centre.",
        "Then Qf3, g4 and h4 to attack the black king.",
        "If Black takes on e5, fxe5 forks the bishop and the knight.",
      ],
    },
    {
      slug: "c5-qb6",
      title: "Against ...c5 and ...Qb6",
      goal: "Learn what to do when Black attacks d4 with ...c5 and b2 with ...Qb6. You support d4 with c3, guard b2 with your queen, and keep your bishop safe. You will also punish two greedy moves: grabbing b2 too early and Bf5 against your queen.",
      side: "white",
      startMoves: "d4 d5 Bf4 c5 e3",
      openingTags: ["Queens_Pawn_Game_London_System"],
      lines: [
        {
          id: "main",
          title: "c3, Qb3 and Qc2",
          moves: [
            { move: "Nc6", text: "Black adds pressure on d4." },
            {
              move: "c3",
              text: "Support d4 with c3. If Black takes on d4, take back with the e-pawn and keep a pawn in the centre.",
              squares: "d4:key",
            },
            {
              move: "Qb6",
              text: "The queen attacks b2. Your bishop left c1, so b2 has no defender.",
            },
            {
              move: "Qb3",
              text: "Defend b2 and offer a queen trade. If Black takes on b3, axb3 opens the a-file for your rook.",
              squares: "b2:key b6:key",
              alternatives: [
                { move: "Qc2", note: "Qc2 also guards b2." },
                { move: "b3", note: "b3 is also fine." },
              ],
            },
            { move: "c4", text: "Black kicks your queen and gains space." },
            {
              move: "Qc2",
              text: "Step back to c2. Your queen still guards b2.",
              squares: "b2:key",
            },
            { move: "Nf6", text: "Black develops." },
            {
              move: "Nd2",
              text: "Develop the knight. Later b3 can attack the c4 pawn.",
              alternatives: [
                {
                  move: "b3",
                  note: "Attacking c4 at once with b3 is also good.",
                },
              ],
            },
            { move: "g6", text: "Black prepares Bg7." },
            {
              move: "h3",
              text: "Give your bishop the h2 square, so a knight on h5 cannot catch it.",
              squares: "h2:hint",
            },
            { move: "Bg7", text: "Black develops the bishop." },
            { move: "Ngf3", text: "Develop the last knight." },
            { move: "O-O", text: "Black castles." },
            {
              move: "Be2",
              text: "Develop the bishop to e2. On d3 the black pawn on c4 would hit it.",
            },
            { move: "Bf5", text: "Black's bishop attacks your queen." },
            {
              move: "Qc1",
              text: "Step out of the attack and keep guarding b2. Plan: castle, then b3 to break up the c4 pawn, or e4 in the centre.",
              arrows: "b2b3:idea",
            },
          ],
        },
        {
          id: "early-grab",
          title: "Punish the early Qxb2",
          minEndEval: 200,
          moves: [
            {
              move: "Qb6",
              text: "The queen attacks b2 at once, before Black has developed.",
            },
            {
              move: "Nc3",
              text: "Do not worry about b2. Develop the knight and attack d5. If the queen takes b2, it gets into trouble.",
              squares: "d5:key",
            },
            {
              move: "Qxb2",
              text: "Black grabs the pawn. The queen is now far from home.",
              opponentMistake: true,
            },
            {
              move: "Nxd5",
              text: "Take on d5. You threaten Nc7+, a fork of the king and the rook on a8.",
              squares: "c7:key a8:key",
            },
            { move: "Bf5", text: "Black develops and attacks c2." },
            {
              move: "Rb1",
              text: "Chase the queen with the rook.",
              squares: "b2:key",
              practical: {
                margin: 120,
                reason:
                  "Rb1 is the simple chasing move a beginner finds. Qb1 scores higher (Rb1 loses 40 to 80 cp depending on depth), but White stays clearly winning, about +4, either way.",
              },
            },
            { move: "Qxa2", text: "The queen grabs another pawn." },
            {
              move: "Bb5+",
              text: "Check. Black cannot castle now, and the king has to move.",
              squares: "e8:key",
            },
            { move: "Kd8", text: "The king steps to d8." },
            {
              move: "dxc5",
              text: "Open more lines. Material is about equal, but the black king is stuck in the middle with your pieces around it.",
              squares: "d8:key",
            },
          ],
        },
        {
          id: "bf5",
          title: "Punish Bf5 against your queen",
          startMoves: "Nc6 c3 Qb6 Qb3 c4 Qc2 Nf6 Nd2",
          minEndEval: 150,
          moves: [
            {
              move: "Bf5",
              text: "Black's bishop attacks your queen. But nothing defends it on f5.",
              opponentMistake: true,
            },
            {
              move: "Qxf5",
              text: "Take the bishop. Black can take b2, but a bishop is worth more than one or two pawns.",
              arrows: "c2f5",
            },
            {
              move: "Qxb2",
              text: "Black grabs b2 and attacks your rook on a1.",
            },
            {
              move: "Qb1",
              text: "Guard the rook and offer a queen trade.",
              squares: "b2:key",
            },
            { move: "Qxc3", text: "Black grabs another pawn." },
            {
              move: "Ne2",
              text: "Attack the queen with the knight.",
              squares: "c3:key",
            },
            { move: "Qb4", text: "The queen runs along the b-file." },
            {
              move: "a3",
              text: "Chase the queen again. Every attack on it gains you time.",
              squares: "b4:key",
            },
            { move: "Qxb1+", text: "Black trades queens." },
            {
              move: "Nxb1",
              text: "Take back. You have a bishop for two pawns. Develop with Nc3 and Be2, then use your extra piece.",
            },
          ],
        },
      ],
      takeaways: [
        "Against ...c5, support d4 with c3.",
        "Against ...Qb6, guard b2 with Qb3 or Qc2.",
        "An early Qxb2 is risky for Black: develop and chase the queen.",
      ],
    },
    {
      slug: "kings-indian",
      title: "Against the King's Indian setup",
      goal: "Learn the London against ...Nf6, ...g6 and ...Bg7. You develop with e3, Nf3, Be2 and h3, castle, and take space with c4. When Black plays ...e5, your bishop steps back to h2 and stays strong.",
      side: "white",
      openingTags: [
        "Indian_Defense_London_System",
        "Queens_Pawn_Game_London_System",
      ],
      lines: [
        {
          id: "main",
          title: "h3, castle, c4 and Bh2",
          moves: [
            {
              move: "d4",
              text: "Start with the queen's pawn.",
            },
            { move: "Nf6", text: "Black develops a knight." },
            {
              move: "Bf4",
              text: "The London bishop. You can use the same setup against almost anything.",
              arrows: "c1f4",
            },
            {
              move: "g6",
              text: "Black prepares Bg7: the King's Indian setup.",
            },
            { move: "e3", text: "Support d4 and free your bishop on f1." },
            {
              move: "Bg7",
              text: "The bishop on g7 aims along the long diagonal at your queenside.",
            },
            { move: "Nf3", text: "Develop the knight. It guards d4." },
            { move: "O-O", text: "Black castles." },
            {
              move: "Be2",
              text: "Develop the bishop to e2. On d3 it could be hit by a black pawn coming to e4.",
              alternatives: [
                { move: "h3", note: "h3 first is also good." },
                { move: "Bd3", note: "Bd3 is also playable." },
              ],
            },
            { move: "d6", text: "Black prepares e5." },
            {
              move: "h3",
              text: "Give the bishop the h2 square. Now neither ...Nh5 nor ...e5 can trap or chase it away for good.",
              squares: "h2:hint",
            },
            { move: "Nbd7", text: "Black supports e5." },
            { move: "O-O", text: "Castle. Your king is safe." },
            { move: "Qe8", text: "Black supports e5 once more." },
            {
              move: "c4",
              text: "Take space with c4. Your pawns on c4 and d4 fight for the centre.",
              arrows: "d4e5",
              squares: "d5:key",
              alternatives: [
                { move: "Bh2", note: "Bh2 at once is also good." },
              ],
            },
            {
              move: "e5",
              text: "Black strikes in the centre and attacks your bishop on f4.",
            },
            {
              move: "Bh2",
              text: "Keep the bishop: step back to h2. From there it still aims at e5.",
              squares: "e5:key",
            },
            { move: "exd4", text: "Black takes on d4." },
            {
              move: "exd4",
              text: "Take back with the e-pawn. Plan: Nc3, Re1 and Qc2. Your space and your bishop on h2 give you the easier game.",
              squares: "c4:good d4:good",
            },
          ],
        },
        {
          id: "e4-push",
          title: "If Black pushes e4",
          startMoves:
            "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 Nbd7 O-O Qe8 c4 e5 Bh2",
          minEndEval: 100,
          moves: [
            {
              move: "e4",
              text: "Black pushes past and kicks your knight. The pawn on e4 is now far from home.",
              opponentMistake: true,
            },
            {
              move: "Nfd2",
              text: "Step back to d2, where the knight attacks e4.",
              squares: "e4:key",
            },
            { move: "b6", text: "Black prepares Bb7 to defend e4." },
            {
              move: "Nc3",
              text: "Attack e4 a second time.",
              squares: "e4:key",
            },
            { move: "Bb7", text: "The bishop defends e4." },
            {
              move: "Qc2",
              text: "Attack e4 a third time. Plan: b4 and c5 on the queenside, while Black is busy defending e4.",
              squares: "e4:key",
              mistakes: [
                {
                  move: "f3",
                  why: "After exf3 and your recapture, the e-file opens and the queen on e8 takes e3 with check.",
                  refutation: "exf3 Bxf3 Qxe3+",
                },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "Against ...g6, play e3, Nf3, Be2, h3 and castle.",
        "h3 gives the bishop a home on h2.",
        "If Black pushes e4, attack that pawn with Nd2, Nc3 and Qc2.",
      ],
    },
  ],
};

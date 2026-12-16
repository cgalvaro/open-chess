import type { CourseSource } from "../../../src/lib/lessons/build";

export const caroKann: CourseSource = {
  id: "caro-kann",
  title: "Caro-Kann Defence",
  summary:
    "A solid answer to 1.e4 with 1...c6 and 2...d5. Your light bishop gets out before ...e6. The Classical, the Advance, the Exchange and Panov, and typical traps.",
  group: "openings",
  level: "beginner",
  order: 9,
  openingTags: ["Caro-Kann_Defense"],
  lessons: [
    {
      slug: "idea",
      title: "Why 1...c6 and the Classical with ...Bf5",
      goal: "Learn the idea of the Caro-Kann: support d5 with the c-pawn, bring the light bishop out to f5 before playing ...e6, and build a solid position. You will play the Classical line against 3.Nc3.",
      side: "black",
      openingTags: [
        "Caro-Kann_Defense",
        "Caro-Kann_Defense_Classical_Variation",
      ],
      lines: [
        {
          id: "main",
          title: "Bishop out, then ...e6",
          moves: [
            { move: "e4", text: "White takes the centre." },
            {
              move: "c6",
              text: "This is the Caro-Kann. The c6 pawn will support d5. Unlike ...e6, it does not shut in your c8 bishop.",
              squares: "d5:key",
            },
            { move: "d4", text: "White takes more of the centre." },
            {
              move: "d5",
              text: "Challenge e4. The c6 pawn backs up d5.",
              squares: "e4:key",
            },
            { move: "Nc3", text: "White defends e4 with the knight." },
            {
              move: "dxe4",
              text: "Take on e4. This frees your position and gives your c8 bishop a target to aim at.",
            },
            { move: "Nxe4", text: "White takes back." },
            {
              move: "Bf5",
              text: "Develop the light bishop and hit the e4 knight. The bishop comes out before ...e6 can block it.",
              squares: "e4:key",
              alternatives: [
                { move: "Nd7", note: "4...Nd7 is another good system." },
              ],
              mistakes: [
                {
                  move: "Bg4",
                  why: "Nothing guards g4, and the path from d1 to g4 is open. White's queen simply takes the bishop.",
                  refutation: "Qxg4",
                },
              ],
            },
            { move: "Ng3", text: "The knight hits your bishop." },
            {
              move: "Bg6",
              text: "Step back but stay on the same diagonal. The bishop is safe on g6 and still active.",
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "Nd7",
              text: "Develop the knight. From d7 it stops Ne5 and supports Ngf6 next.",
              squares: "e5:key",
            },
            { move: "Bd3", text: "White offers a bishop trade." },
            {
              move: "Bxd3",
              text: "Trade. White's queen has to take back and spend a move.",
              alternatives: [
                { move: "Ngf6", note: "7...Ngf6 is also good." },
                { move: "e6", note: "7...e6 is also good." },
              ],
            },
            { move: "Qxd3", text: "White takes back." },
            {
              move: "e6",
              text: "Now play ...e6. Your bishop is already outside the pawn chain, so this pawn blocks nothing.",
              alternatives: [
                { move: "Ngf6", note: "8...Ngf6 first is just as good." },
              ],
            },
            { move: "O-O", text: "White castles." },
            {
              move: "Ngf6",
              text: "Develop the last knight. It guards your king.",
            },
            { move: "Bf4", text: "White develops." },
            {
              move: "Be7",
              text: "Develop and prepare to castle. Your position is solid. Plan: castle, then Qa5 or c5 to free your game.",
            },
          ],
        },
      ],
      takeaways: [
        "1...c6 supports d5 without blocking the c8 bishop.",
        "Develop the bishop to f5 or g4 before ...e6.",
        "Only put the bishop on g4 when something guards it.",
      ],
    },
    {
      slug: "advance",
      title: "The Advance: 3.e5",
      goal: "Learn what to do when White pushes 3.e5. You bring the bishop to f5, then attack the d4 pawn with ...c5 and ...Nc6, like in the French but with a better bishop.",
      side: "black",
      openingTags: ["Caro-Kann_Defense", "Caro-Kann_Defense_Advance_Variation"],
      startMoves: "e4 c6 d4 d5",
      lines: [
        {
          id: "main",
          title: "Bf5, e6 and ...c5",
          moves: [
            { move: "e5", text: "White pushes past and takes space." },
            {
              move: "Bf5",
              text: "Bring the bishop out first, before ...e6 locks it in.",
              arrows: "c8f5",
              mistakes: [
                {
                  move: "Bg4",
                  why: "Nothing guards the g4 bishop. The queen on d1 takes it through e2 and f3.",
                  refutation: "Qxg4",
                },
              ],
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "e6",
              text: "Now ...e6. It supports d5 and opens the f8 bishop. Your light bishop is outside the chain, so it is a good piece.",
            },
            { move: "Be2", text: "White develops and prepares to castle." },
            {
              move: "c5",
              text: "Hit d4, the base of White's pawn chain. You spend a second move with the c-pawn, but now it attacks.",
              squares: "d4:key",
            },
            { move: "O-O", text: "White castles." },
            {
              move: "Nc6",
              text: "Add a second attacker on d4.",
              squares: "d4:key",
            },
            { move: "c3", text: "White defends d4 with a pawn." },
            {
              move: "cxd4",
              text: "Trade pawns. The c-file opens for your rook.",
              alternatives: [
                {
                  move: "Bg4",
                  note: "Pinning the f3 knight with Bg4 first is also good.",
                },
              ],
            },
            { move: "cxd4", text: "White takes back." },
            {
              move: "Nge7",
              text: "The knight heads for f5 or c8 and b6. From e7 it does not block your f5 bishop.",
            },
            { move: "Nc3", text: "White develops." },
            {
              move: "Bg4",
              text: "Pin the f3 knight, a key defender of d4. Plan: Nf5 and Qb6 to pile up on d4. The game is equal.",
              squares: "d4:key f3:key",
            },
          ],
        },
      ],
      takeaways: [
        "Against 3.e5, bishop to f5 first, then ...e6.",
        "Attack the base of the chain with ...c5 and ...Nc6.",
        "Pin or trade the pieces that defend d4.",
      ],
    },
    {
      slug: "exchange",
      title: "The Exchange and the Panov in brief",
      goal: "Learn what to do when White swaps on d5. In the Exchange you develop calmly and only play ...Bg4 when the f6 knight guards it. In the Panov, with c4, you develop and castle and get a free, equal game.",
      side: "black",
      openingTags: [
        "Caro-Kann_Defense",
        "Caro-Kann_Defense_Exchange_Variation",
        "Caro-Kann_Defense_Panov_Attack",
      ],
      startMoves: "e4 c6 d4 d5",
      lines: [
        {
          id: "exchange",
          title: "Exchange: 3.exd5 and Bd3",
          moves: [
            { move: "exd5", text: "White swaps pawns." },
            {
              move: "cxd5",
              text: "Take back with the c-pawn. Your d5 pawn stays in the centre.",
            },
            { move: "Bd3", text: "White develops the bishop." },
            {
              move: "Nc6",
              text: "Develop and put pressure on d4.",
              squares: "d4:key",
              alternatives: [{ move: "Nf6", note: "4...Nf6 is also good." }],
            },
            { move: "c3", text: "White supports d4." },
            {
              move: "Nf6",
              text: "Develop the knight. It also guards g4, so your bishop can go there next.",
              squares: "g4:key",
              mistakes: [
                {
                  move: "Bg4",
                  why: "Too early. Nothing guards g4 yet, and the queen on d1 sees it through e2 and f3. Qxg4 wins the bishop.",
                  refutation: "Qxg4",
                },
              ],
            },
            { move: "Bf4", text: "White develops." },
            {
              move: "Bg4",
              text: "Now the bishop is safe on g4: the f6 knight guards it. It also stops the g1 knight from going to f3 easily.",
              arrows: "f6g4",
            },
            { move: "Qb3", text: "White's queen hits your b7 pawn." },
            {
              move: "Qd7",
              text: "Guard b7 from the side. The queen also keeps an eye on the g4 bishop.",
              squares: "b7:key",
            },
            { move: "Nd2", text: "White develops." },
            { move: "e6", text: "Open the f8 bishop." },
            { move: "Ngf3", text: "White develops." },
            {
              move: "Bd6",
              text: "Offer to trade dark bishops. The game is equal. Plan: castle, then a5 or b5 to push on the queenside.",
              squares: "f4:key",
            },
          ],
        },
        {
          id: "panov",
          title: "Panov: 3.exd5 cxd5 4.c4",
          moves: [
            { move: "exd5", text: "White swaps pawns." },
            { move: "cxd5", text: "Take back with the c-pawn." },
            {
              move: "c4",
              text: "The Panov. White attacks d5 again and wants an open game.",
            },
            {
              move: "Nf6",
              text: "Develop and defend d5.",
              squares: "d5:key",
            },
            { move: "Nc3", text: "White adds another attacker on d5." },
            {
              move: "e6",
              text: "Defend d5 a third time and open the f8 bishop.",
              squares: "d5:key",
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "Be7",
              text: "Develop and prepare to castle.",
              alternatives: [
                {
                  move: "Bb4",
                  note: "6...Bb4, pinning the c3 knight, is also good.",
                },
              ],
            },
            { move: "cxd5", text: "White takes on d5." },
            {
              move: "Nxd5",
              text: "Take back with the knight. White now has an isolated d4 pawn: no white pawn on c or e can defend it.",
              squares: "d4:key",
              alternatives: [{ move: "exd5", note: "7...exd5 is also fine." }],
            },
            { move: "Bd3", text: "White aims the bishop at your king." },
            {
              move: "Nc6",
              text: "Develop and hit d4.",
              squares: "d4:key",
            },
            { move: "O-O", text: "White castles." },
            {
              move: "O-O",
              text: "Castle. The game is equal. Plan: Nf6 to guard your king, then Nb4 or Bf6 to press on the lonely d4 pawn.",
              squares: "d4:key",
            },
          ],
        },
      ],
      takeaways: [
        "After 3.exd5, take back with the c-pawn.",
        "Play Bg4 only once the f6 knight guards g4.",
        "In the Panov, White's d4 pawn becomes isolated: press on it.",
      ],
    },
    {
      slug: "traps",
      title: "Typical traps",
      goal: "Learn two traps that catch many players in the Caro-Kann: a smothered mate on d6, where a king is mated by a knight because its own pieces block every escape, and an early queen attack on f7. You will see the safe moves and why they work.",
      side: "black",
      openingTags: ["Caro-Kann_Defense"],
      lines: [
        {
          id: "nd6-mate",
          title: "The Nd6 smothered mate",
          moves: [
            { move: "e4", text: "White takes the centre." },
            { move: "c6", text: "The Caro-Kann.", squares: "d5:key" },
            { move: "d4", text: "White takes more of the centre." },
            { move: "d5", text: "Challenge e4." },
            { move: "Nc3", text: "White defends e4." },
            { move: "dxe4", text: "Take on e4." },
            { move: "Nxe4", text: "White takes back." },
            {
              move: "Nd7",
              text: "This is the other main system. The knight gets ready to support Ngf6.",
            },
            {
              move: "Qe2",
              text: "A sneaky move. White's queen now lines up on the e-file against your king on e8.",
              squares: "e8:bad",
            },
            {
              move: "Ndf6",
              text: "Challenge the knight with the d7 knight. Your g8 knight must not go to f6: then d6 has no guard and the e7 pawn cannot move.",
              squares: "d6:key",
              mistakes: [
                {
                  move: "Ngf6",
                  why: "Nd6 is mate! The knight checks from d6, the queen on e2 stops e7 from moving, and the king has no square.",
                  refutation: "Nd6#",
                },
              ],
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "Nxe4",
              text: "Trade the strong knight on e4.",
            },
            { move: "Qxe4", text: "White takes back." },
            {
              move: "Nf6",
              text: "Develop with tempo: the knight hits the queen.",
              squares: "e4:key",
            },
            { move: "Qd3", text: "The queen steps back." },
            {
              move: "g6",
              text: "Prepare Bg7 and castling. You are safe and the game is equal.",
              mistakes: [
                {
                  move: "Bf5",
                  why: "The bishop attacks the queen, but nothing guards f5. The queen takes it.",
                  refutation: "Qxf5",
                },
              ],
            },
          ],
        },
        {
          id: "qh5",
          title: "Early Bc4 and Qh5",
          minEndEval: 40,
          moves: [
            { move: "e4", text: "White takes the centre." },
            { move: "c6", text: "The Caro-Kann.", squares: "d5:key" },
            { move: "Bc4", text: "White aims the bishop at f7." },
            {
              move: "d5",
              text: "Hit the bishop and e4 at once.",
              squares: "c4:key e4:key",
            },
            {
              move: "Bb3",
              text: "The bishop steps back but still aims at f7.",
            },
            { move: "dxe4", text: "Take the e4 pawn." },
            {
              move: "Qh5",
              text: "The queen joins the bishop. Together they aim at f7.",
              arrows: "b3f7:bad",
              squares: "f7:bad",
            },
            {
              move: "g6",
              text: "Block the queen. With g6, the queen no longer sees f7, and it must move again.",
              squares: "f7:key",
              mistakes: [
                {
                  move: "Nf6",
                  why: "The knight attacks the queen, but f7 falls. Qxf7+ takes a pawn with check and your king must walk.",
                  refutation: "Qxf7+ Kd7",
                },
              ],
            },
            { move: "Qe2", text: "The queen retreats." },
            { move: "Nf6", text: "Now develop the knight. f7 is safe." },
            { move: "Nc3", text: "White develops." },
            {
              move: "Bf5",
              text: "Develop and guard your extra pawn on e4.",
              squares: "e4:key",
            },
            {
              move: "f3",
              text: "White wants to swap off your e4 pawn and open lines.",
            },
            { move: "exf3", text: "Take." },
            { move: "Nxf3", text: "White takes back." },
            { move: "Bg7", text: "Develop the bishop." },
            { move: "d4", text: "White builds the centre." },
            {
              move: "O-O",
              text: "Castle. You are a pawn up with a safe king. Plan: Nbd7 and Qc7, and keep calm.",
            },
          ],
        },
      ],
      takeaways: [
        "Against Qe2 on the e-file, never let Nd6 be mate: play Ndf6.",
        "When queen and bishop aim at f7, block with ...g6 or ...e6.",
        "Check every square your piece lands on: is it guarded?",
      ],
    },
    {
      slug: "classical-plan",
      title: "The Classical plan against h4",
      goal: "Learn the main line of the Classical, where White pushes the h-pawn to chase your bishop. You will make room with ...h6, trade bishops, finish development, and know the plan for the middlegame.",
      side: "black",
      openingTags: [
        "Caro-Kann_Defense",
        "Caro-Kann_Defense_Classical_Variation",
      ],
      startMoves: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6",
      lines: [
        {
          id: "main",
          title: "h6, Bh7 and a calm setup",
          moves: [
            {
              move: "h4",
              text: "White threatens h5 to chase your bishop.",
              squares: "h5:key",
            },
            {
              move: "h6",
              text: "Make room. Now if h5 comes, the bishop can go back to h7.",
              squares: "h7:key",
              mistakes: [
                {
                  move: "e6",
                  why: "After h5 the bishop must move, and h7 is blocked by your own pawn. It goes to f5, the knight takes it, and your pawns are ruined.",
                  refutation: "h5 Bf5 Nxf5 exf5",
                },
              ],
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "Nd7",
              text: "Develop. The knight stops Ne5 and supports Ngf6.",
              squares: "e5:key",
            },
            { move: "h5", text: "White chases the bishop." },
            {
              move: "Bh7",
              text: "Step back to h7. The bishop is safe there and still watches the diagonal.",
              mistakes: [
                {
                  move: "Bf5",
                  why: "Nothing guards f5. The g3 knight takes the bishop for free.",
                  refutation: "Nxf5",
                },
              ],
            },
            { move: "Bd3", text: "White offers a bishop trade." },
            {
              move: "Bxd3",
              text: "Trade. White's queen takes back, and your position gets easier.",
            },
            { move: "Qxd3", text: "White takes back." },
            {
              move: "e6",
              text: "Open the f8 bishop and support the centre.",
              alternatives: [
                { move: "Ngf6", note: "10...Ngf6 is just as good." },
              ],
            },
            {
              move: "Bd2",
              text: "White develops and prepares to castle long.",
            },
            { move: "Ngf6", text: "Develop the last knight." },
            { move: "O-O-O", text: "White castles on the queen's side." },
            { move: "Be7", text: "Develop and get ready to castle." },
            { move: "Kb1", text: "White tucks the king away." },
            {
              move: "O-O",
              text: "Castle. The game is equal. Plan: c5 to open lines toward White's king, then Qb6 or Qa5.",
              arrows: "c6c5",
            },
          ],
        },
      ],
      takeaways: [
        "Against h4, play ...h6 so the bishop can use h7.",
        "Trade the light bishops on d3 and finish development.",
        "When White castles long, play ...c5 to open lines.",
      ],
    },
  ],
};

import type { CourseSource } from "../../../src/lib/lessons/build";

const CLASSICAL = "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7";

export const kingsIndian: CourseSource = {
  id: "kings-indian",
  title: "King's Indian setup",
  summary:
    "A fighting setup for Black against 1.d4: fianchetto the bishop, castle, strike with ...e5, then attack on the kingside. Also what to do against the London and an early e5.",
  group: "openings",
  level: "beginner",
  order: 10,
  openingTags: ["Kings_Indian_Defense"],
  lessons: [
    {
      slug: "setup",
      title: "The fianchetto setup and ...e5",
      goal: "Learn the King's Indian setup: knight to f6, pawn to g6, bishop to g7, castle, then ...d6 and ...e5 to fight for the centre. You will know why each move is played and what happens when White closes the centre with d5.",
      side: "black",
      openingTags: [
        "Kings_Indian_Defense",
        "Kings_Indian_Defense_Orthodox_Variation",
      ],
      lines: [
        {
          id: "main",
          title: "Fianchetto, castle, ...e5",
          moves: [
            {
              move: "d4",
              text: "White takes the centre with the queen's pawn.",
            },
            {
              move: "Nf6",
              text: "Develop and control e4. You let White build a centre first and hit it later.",
              squares: "e4:key",
            },
            { move: "c4", text: "White takes more space." },
            {
              move: "g6",
              text: "Prepare a fianchetto: the bishop goes to g7, on the long diagonal from h8 to a1.",
              arrows: "f8g7",
            },
            { move: "Nc3", text: "White develops." },
            {
              move: "Bg7",
              text: "The bishop on g7 aims through d4 at the whole long diagonal. It also guards your king.",
              squares: "d4:key",
            },
            { move: "e4", text: "White builds a big pawn centre." },
            {
              move: "d6",
              text: "Stop e4-e5, which would kick your f6 knight. The d6 pawn also prepares ...e5.",
              squares: "e5:key",
            },
            { move: "Nf3", text: "White develops." },
            {
              move: "O-O",
              text: "Castle. Your king is safe behind the g7 bishop and the f7, g6, h7 pawns.",
            },
            { move: "Be2", text: "White develops and prepares to castle." },
            {
              move: "e5",
              text: "Strike the centre. Now your pawn fights for d4 and the g7 bishop will wake up if the centre opens.",
              squares: "d4:key",
              mistakes: [
                {
                  move: "Nxe4",
                  why: "The e4 pawn is not free: the c3 knight guards it. After Nxe4 you have given a knight for a pawn.",
                  refutation: "Nxe4",
                },
              ],
            },
            { move: "O-O", text: "White castles." },
            {
              move: "Nc6",
              text: "Add pressure on d4. White must decide what to do with the centre.",
              squares: "d4:key",
              alternatives: [
                { move: "Na6", note: "7...Na6 is also good." },
                { move: "exd4", note: "7...exd4 is also playable." },
              ],
            },
            {
              move: "d5",
              text: "White pushes past and closes the centre. It also kicks your knight.",
            },
            {
              move: "Ne7",
              text: "Step back toward the kingside. From e7 the knight can go to g6 and support ...f5, the key attacking move.",
              arrows: "f7f5:alternative",
              squares: "g6:key",
            },
          ],
        },
      ],
      takeaways: [
        "Setup: Nf6, g6, Bg7, castle, d6, then e5.",
        "Let White build a centre, then strike it with ...e5.",
        "When White closes the centre with d5, your knight goes to e7, ready for ...f5.",
      ],
    },
    {
      slug: "attack",
      title: "The plan: ...f5, ...f4 and ...g5",
      goal: "Learn the classic King's Indian plan once the centre is closed: move the f6 knight, push ...f5 and ...f4, then roll the g-pawn toward White's king. White attacks on the queenside, so speed matters.",
      side: "black",
      openingTags: [
        "Kings_Indian_Defense",
        "Kings_Indian_Defense_Orthodox_Variation",
      ],
      startMoves: CLASSICAL,
      lines: [
        {
          id: "main",
          title: "Pawns toward the king",
          moves: [
            {
              move: "Ne1",
              text: "White's knight heads for d3 to support c5, an attack on your queenside.",
            },
            {
              move: "Nd7",
              text: "Move the knight out of the way so the f-pawn can advance. The rule: in a closed centre, attack where your pawns point. Yours point to the kingside.",
              arrows: "f7f5",
              alternatives: [
                { move: "Ne8", note: "9...Ne8 does the same job." },
              ],
            },
            { move: "Be3", text: "White develops." },
            {
              move: "f5",
              text: "The key push. It hits e4 and opens the f-file for your rook.",
              arrows: "f8f5:alternative",
              squares: "e4:key",
            },
            { move: "f3", text: "White guards e4 with a pawn." },
            {
              move: "f4",
              text: "Push again and gain space. The e3 bishop is kicked, and White's kingside gets cramped.",
              squares: "e3:key",
              alternatives: [
                { move: "Kh8", note: "11...Kh8 first is also good." },
              ],
            },
            { move: "Bf2", text: "The bishop steps back." },
            {
              move: "g5",
              text: "Bring the g-pawn up next. Plan: g4 to open lines in front of White's king.",
              squares: "g4:key",
            },
            { move: "Nd3", text: "White's knight supports c5." },
            {
              move: "Ng6",
              text: "The knight joins the attack. From g6 it supports h4 and f4.",
              squares: "h4:key",
            },
            { move: "c5", text: "White opens the queenside. The race is on." },
            {
              move: "Nf6",
              text: "Bring the other knight back to the kingside. Plan: h5 and g4, rook to f7 for defence. The game is balanced and sharp.",
              arrows: "h7h5 g5g4",
            },
          ],
        },
      ],
      takeaways: [
        "In a closed centre, attack on the side your pawns point to.",
        "Plan: knight away from f6, then ...f5, ...f4, ...g5 and ...g4.",
        "White attacks on the queenside, so do not waste time.",
      ],
    },
    {
      slug: "london",
      title: "Against the London System",
      goal: "Learn a simple King's Indian plan against the London (Bf4, e3, Nf3): fianchetto, castle, ...d6 and ...Nbd7, then ...e5 when it is safe, and a knight jump to e4.",
      side: "black",
      openingTags: [
        "Kings_Indian_Defense",
        "Queens_Pawn_Game_London_System",
        "Indian_Defense_London_System",
      ],
      lines: [
        {
          id: "main",
          title: "Prepare ...e5, then ...Ne4 and ...f5",
          moves: [
            { move: "d4", text: "White takes the centre." },
            { move: "Nf6", text: "Develop and control e4.", squares: "e4:key" },
            {
              move: "Bf4",
              text: "The London System. White puts the bishop on f4 early and plays e3 next.",
            },
            { move: "g6", text: "Prepare the fianchetto." },
            { move: "e3", text: "White builds a solid pawn base." },
            { move: "Bg7", text: "The bishop goes to the long diagonal." },
            { move: "Nf3", text: "White develops." },
            { move: "O-O", text: "Castle early. Your king is safe." },
            { move: "Be2", text: "White develops." },
            {
              move: "d6",
              text: "Prepare ...e5. The d6 pawn will support it.",
              squares: "e5:key",
            },
            {
              move: "h3",
              text: "White makes a safe retreat square on h2 for the f4 bishop.",
            },
            {
              move: "Nbd7",
              text: "Support e5 with the knight before you push it.",
              squares: "e5:key",
              alternatives: [
                { move: "c5", note: "6...c5 is a good option too." },
              ],
              mistakes: [
                {
                  move: "e5",
                  why: "Too early. e5 is hit by the f4 bishop, the f3 knight and the d4 pawn, and guarded once. After dxe5 dxe5 Bxe5 you lose a pawn.",
                  refutation: "dxe5 dxe5 Bxe5",
                  minLoss: 70,
                },
              ],
            },
            { move: "O-O", text: "White castles." },
            {
              move: "Qe8",
              text: "The queen adds support to e5 and leaves the d-file, so a trade on e5 does not swap queens.",
              squares: "e5:key",
              alternatives: [
                { move: "b6", note: "7...b6 and ...Bb7 is also a good plan." },
              ],
            },
            { move: "c4", text: "White takes space." },
            {
              move: "e5",
              text: "Now push. e5 is guarded twice and your pieces are ready.",
              squares: "e5:good",
            },
            {
              move: "Bh2",
              text: "The bishop steps back but keeps pressure on e5.",
            },
            {
              move: "Ne4",
              text: "Jump to e4, a strong post. Only f3 can chase it away, and that move weakens White's king.",
              squares: "e4:good",
            },
            { move: "a4", text: "White gains space on the queenside." },
            {
              move: "f5",
              text: "Support the e4 knight with a pawn. Plan: Kh8, g5 and an attack on the kingside.",
              squares: "e4:key",
            },
          ],
        },
      ],
      takeaways: [
        "Against the London, fianchetto and castle first.",
        "Prepare ...e5 with ...Nbd7 and ...Qe8: count the defenders.",
        "A knight on e4 backed by ...f5 is a strong attacking post.",
      ],
    },
    {
      slug: "early-e5",
      title: "When White pushes e5 too early",
      goal: "Learn what to do when White pushes the e-pawn to e5 to kick your f6 knight. You take on e5, trade queens, and win the e5 pawn with your knight from g4.",
      side: "black",
      openingTags: ["Kings_Indian_Defense"],
      lines: [
        {
          id: "nc3",
          title: "Early e5 after 2.Nc3",
          minEndEval: 80,
          moves: [
            { move: "d4", text: "White takes the centre." },
            { move: "Nf6", text: "Develop and control e4.", squares: "e4:key" },
            { move: "Nc3", text: "White develops." },
            {
              move: "g6",
              text: "Prepare the fianchetto, as always in this setup.",
              practical: {
                margin: 100,
                reason:
                  "The course repertoire: 2...g6 against 2.Nc3 keeps the King's Indian setup. The engine prefers 2...d5 by about 0.8 pawns at depth 18; g6 is a mainstream, sound choice.",
              },
            },
            { move: "e4", text: "White builds a centre." },
            {
              move: "d6",
              text: "Guard e5 so the e-pawn cannot kick your knight for free.",
              squares: "e5:key",
            },
            {
              move: "e5",
              text: "White pushes anyway and attacks the f6 knight.",
              opponentMistake: true,
            },
            {
              move: "dxe5",
              text: "Take. The d6 pawn guarded e5 for exactly this reason.",
            },
            {
              move: "dxe5",
              text: "White takes back and attacks the knight again.",
            },
            {
              move: "Qxd1+",
              text: "Trade queens with check first. Then your knight can move with tempo.",
            },
            {
              move: "Kxd1",
              text: "The king takes back and can no longer castle.",
            },
            {
              move: "Ng4",
              text: "Hit the e5 pawn. It has no pawn guard, and White cannot easily defend it.",
              squares: "e5:key",
            },
            {
              move: "Nd5",
              text: "White's knight jumps in and threatens Nxc7.",
            },
            {
              move: "Kd8",
              text: "Guard c7 with the king. With queens gone, the king is safe in the middle.",
              squares: "c7:key",
            },
            { move: "Ke1", text: "White guards f2." },
            {
              move: "Nxe5",
              text: "Win the pawn. You are a pawn up.",
            },
            { move: "Bd2", text: "White develops." },
            {
              move: "c6",
              text: "Kick the d5 knight away.",
              squares: "d5:key",
            },
            { move: "Ne3", text: "The knight steps back." },
            {
              move: "Bg7",
              text: "Finish the fianchetto. You are a healthy pawn up. Plan: Ke8, Nbd7 and trade pieces toward an endgame.",
            },
          ],
        },
        {
          id: "c4",
          title: "e5 in the main line",
          minEndEval: 100,
          moves: [
            { move: "d4", text: "White takes the centre." },
            { move: "Nf6", text: "Develop and control e4.", squares: "e4:key" },
            { move: "c4", text: "White takes space." },
            { move: "g6", text: "Prepare the fianchetto." },
            { move: "Nc3", text: "White develops." },
            { move: "Bg7", text: "The bishop goes to the long diagonal." },
            { move: "e4", text: "White builds a centre." },
            { move: "d6", text: "Guard e5.", squares: "e5:key" },
            { move: "Nf3", text: "White develops." },
            { move: "O-O", text: "Castle." },
            {
              move: "e5",
              text: "White pushes and attacks the f6 knight.",
              opponentMistake: true,
            },
            {
              move: "dxe5",
              text: "Take. Now your g7 bishop sees all the way to b2.",
            },
            { move: "dxe5", text: "White takes back." },
            {
              move: "Qxd1+",
              text: "Trade queens with check.",
            },
            { move: "Nxd1", text: "White takes back with the knight." },
            {
              move: "Ng4",
              text: "Attack the e5 pawn: the knight and the g7 bishop both hit it.",
              arrows: "g7e5",
              squares: "e5:key",
            },
            { move: "Bf4", text: "White defends e5 with the bishop." },
            {
              move: "Nc6",
              text: "Add a third attacker. e5 is hit three times and guarded twice.",
              squares: "e5:key",
            },
            { move: "Nc3", text: "White develops." },
            {
              move: "Bf5",
              text: "Develop with care for c2. Next you take on e5 and stay a pawn up. Black is clearly better.",
              squares: "c2:key",
            },
          ],
        },
      ],
      takeaways: [
        "...d6 guards e5, so an early e5 push just loses a pawn.",
        "Take on e5, trade queens, then hit e5 with Ng4.",
        "Count attackers and defenders on e5 before you take.",
      ],
    },
  ],
};

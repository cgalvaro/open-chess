import type { CourseSource } from "../../../src/lib/lessons/build";

export const tacticsBasics: CourseSource = {
  id: "tactics-basics",
  title: "Tactics fundamentals and simple plans",
  summary:
    "The tactics that win most games at club level: hanging pieces, forks, pins, skewers, discovered attacks, removing the defender and the back rank. Then four simple plans.",
  group: "tactics",
  level: "beginner",
  order: 1,
  lessons: [
    {
      slug: "hanging",
      title: "Hanging pieces: count attackers and defenders",
      goal: "Learn to spot a hanging piece, one that nothing defends, and to count attackers and defenders before you take. If you attack a piece more times than it is defended, you can win it.",
      side: "white",
      startFen: "6k1/5ppp/8/4n3/8/8/1B3PPP/6K1 w - - 0 1",
      lines: [
        {
          id: "free",
          title: "Take the free piece",
          moves: [
            {
              move: "Bxe5",
              text: "The knight on e5 has no defender: it hangs. Before every move, ask: what did my opponent leave unprotected?",
              arrows: "b2e5:best",
              squares: "e5:key",
            },
          ],
        },
        {
          id: "count",
          title: "Two attackers, one defender",
          startFen: "6k1/5ppp/2n5/4p3/2N5/5N2/5PPP/6K1 w - - 0 1",
          moves: [
            {
              move: "Nfxe5",
              text: "Count. Two knights attack e5, and only the c6 knight defends it. Two against one: the pawn falls.",
              arrows: "f3e5 c4e5 c6e5:bad",
              squares: "e5:key",
              alternatives: [
                {
                  move: "Ncxe5",
                  note: "Taking with the other knight wins the pawn too.",
                },
              ],
            },
            {
              move: "Nb4",
              text: "Black does not take back: after Nxe5 Nxe5 the knights are traded and Black is still a pawn down.",
            },
            {
              move: "Kf1",
              text: "You are a pawn up. Bring the king toward the centre and keep your knights guarding each other.",
              alternatives: [
                {
                  move: "Nf3",
                  note: "Nf3, regrouping the knight, is also good.",
                },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "A hanging piece has no defender: take it.",
        "Count attackers and defenders before you capture.",
        "More attackers than defenders usually wins the target.",
      ],
    },
    {
      slug: "forks",
      title: "Forks: one piece attacks two",
      goal: "Learn the fork: one piece attacks two targets at once, and the opponent can save only one. Knights and pawns are great forking pieces because they attack in odd shapes.",
      side: "white",
      startFen: "4k3/5ppp/q7/1N6/8/8/5PPP/6K1 w - - 0 1",
      lines: [
        {
          id: "knight",
          title: "A knight forks king and queen",
          moves: [
            {
              move: "Nc7+",
              text: "Fork! The knight checks the king on e8 and attacks the queen on a6 at the same time.",
              squares: "e8:bad a6:bad",
            },
            { move: "Kd7", text: "Black must answer the check." },
            {
              move: "Nxa6",
              text: "Take the queen. You won a queen for nothing.",
            },
          ],
        },
        {
          id: "pawn",
          title: "A pawn forks two pieces",
          startFen: "4k3/6pp/8/2b1n3/8/2PP4/6PP/R3K3 w - - 0 1",
          moves: [
            {
              move: "d4",
              text: "Fork with a pawn. It hits the bishop on c5 and the knight on e5, and the c3 pawn guards it.",
              squares: "c5:bad e5:bad",
              alternatives: [
                {
                  move: "Ra8+",
                  note: "Checking first with Ra8+ also wins; the fork comes next.",
                },
              ],
            },
            { move: "Bd6", text: "Black saves the bishop." },
            {
              move: "dxe5",
              text: "Take the knight. A pawn for a knight is a great trade.",
            },
            { move: "Bxe5", text: "Black takes back the pawn." },
            {
              move: "Kd2",
              text: "You have a rook against a bishop, and an extra pawn. Bring the king up and use the rook.",
              alternatives: [
                {
                  move: "Ra8+",
                  note: "Ra8+, activating the rook, is also good.",
                },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "A fork attacks two targets with one piece.",
        "Knight forks often include a check, so the target cannot escape.",
        "A pawn that forks two pieces wins one of them.",
      ],
    },
    {
      slug: "pins-skewers",
      title: "Pins and skewers",
      goal: "Learn two line tactics. A pin: a piece cannot move because a more valuable piece stands behind it. A skewer: the valuable piece is in front, it must move, and the piece behind it falls.",
      side: "white",
      startFen: "4k3/1p3ppp/2n5/1B6/3P4/8/5PPP/4K3 w - - 0 1",
      lines: [
        {
          id: "pin",
          title: "Attack the pinned piece",
          moves: [
            {
              move: "d5",
              text: "The c6 knight is pinned: if it moves, your bishop checks the king. Attack it with a pawn. It cannot run away.",
              arrows: "b5e8",
              squares: "c6:key",
              mistakes: [
                {
                  move: "Bxc6+",
                  why: "Trading bishop for knight wins nothing: b7 takes back. Attacking the pinned knight with the pawn wins it.",
                  refutation: "bxc6",
                },
              ],
            },
            {
              move: "Kd7",
              text: "The king steps up to defend, but the knight is still pinned.",
            },
            {
              move: "dxc6+",
              text: "Take the knight with check. You are a piece up.",
            },
          ],
        },
        {
          id: "skewer",
          title: "Skewer the king and the queen",
          startFen: "3q4/8/8/3k4/8/8/8/R3K3 w - - 0 1",
          moves: [
            {
              move: "Rd1+",
              text: "Skewer! The rook checks the king on d5, and the queen on d8 is right behind it on the same file.",
              squares: "d8:key",
            },
            { move: "Ke4", text: "The king must move off the d-file." },
            {
              move: "Rxd8",
              text: "Take the queen. The king had to move, so the piece behind it was lost.",
            },
          ],
        },
      ],
      takeaways: [
        "A pinned piece cannot move without exposing what is behind it.",
        "Attack a pinned piece again, ideally with a pawn.",
        "Skewer: check the king when the queen or a rook stands behind it.",
      ],
    },
    {
      slug: "discovered",
      title: "Discovered attacks",
      goal: "Learn the discovered attack: one piece moves out of the way and uncovers an attack by the piece behind it. When the moving piece also attacks something, the opponent cannot answer both.",
      side: "white",
      startFen: "4k3/1q6/8/8/4N3/8/8/4RK2 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Uncover a check and fork",
          moves: [
            {
              move: "Nd6+",
              text: "The knight jumps away and uncovers the rook's check on e8. The knight also gives check and attacks the queen on b7. A double check: the king must move.",
              arrows: "e1e8:best",
              squares: "e8:key b7:bad",
              mistakes: [
                {
                  move: "Nc5+",
                  why: "A discovered check that hits the queen, but Black blocks with Qe7 and trades the queen for your rook.",
                  refutation: "Qe7 Rxe7+ Kxe7",
                },
              ],
            },
            { move: "Kd7", text: "The king has to move." },
            {
              move: "Nxb7",
              text: "Take the queen. You are a rook and knight up.",
            },
          ],
        },
      ],
      takeaways: [
        "Discovered attack: move one piece to uncover another.",
        "The strongest is a discovered check: the opponent must deal with the check first.",
        "In a double check, the king must move: no block or capture helps.",
      ],
    },
    {
      slug: "remove-defender",
      title: "Remove the defender",
      goal: "Learn to win a piece by taking away its only defender first. Find what guards the target, capture or chase that guard, then take the target.",
      side: "white",
      startFen: "6k1/3b1ppp/5n2/6B1/8/8/5PPP/3R2K1 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Take the guard, then the target",
          moves: [
            {
              move: "Bxf6",
              text: "Your rook attacks the d7 bishop, and only the f6 knight defends it. Take the defender first.",
              arrows: "d1d7",
              squares: "d7:key",
              mistakes: [
                {
                  move: "Rxd7",
                  why: "The knight takes your rook back. Remove the defender first, then take.",
                  refutation: "Nxd7",
                },
              ],
            },
            {
              move: "Be8",
              text: "Black saves the bishop, but you have already won the knight.",
            },
            {
              move: "Rd8",
              text: "Pin the bishop to the king. You are a piece up and Black is tied up.",
              squares: "e8:key",
            },
          ],
        },
      ],
      takeaways: [
        "Find the only defender of a target.",
        "Capture, chase or lure that defender away first.",
        "Then the target falls.",
      ],
    },
    {
      slug: "back-rank",
      title: "Back-rank tactics",
      goal: "Learn to use a weak back rank: when the enemy king is stuck behind its pawns, a piece that guards the back rank is overloaded. Remove it, even at the cost of your queen, and mate.",
      side: "white",
      startFen: "4r1k1/3q1ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Sacrifice to break the back rank",
          moves: [
            {
              move: "Qxe8+",
              text: "Sacrifice the queen! The e8 rook guards the back rank. If the black queen takes, it leaves the back rank to your rook.",
              arrows: "e1e8",
              squares: "f7:bad g7:bad h7:bad",
            },
            { move: "Qxe8", text: "The only move." },
            {
              move: "Rxe8#",
              text: "Checkmate! The king is trapped behind its own pawns.",
            },
          ],
        },
      ],
      takeaways: [
        "A king behind three unmoved pawns is a back-rank target.",
        "If one piece guards the back rank, attack it twice.",
        "Give your own king an escape square with h3 or g3.",
      ],
    },
    {
      slug: "open-files",
      title: "Plan: rooks on open files",
      goal: "Learn a simple plan for your rooks: put them on an open file, one with no pawns on it, and use it to reach the 7th rank, where they attack pawns and trap the king.",
      side: "white",
      startFen: "r5k1/pp3ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Take the file, reach the 7th rank",
          moves: [
            {
              move: "Rc1",
              text: "The c-file is open: no pawns on it. Put your rook there first, before Black does.",
              squares: "c8:key",
              alternatives: [
                {
                  move: "Rd1",
                  note: "The d-file is also open; Rd1 is just as good.",
                },
                {
                  move: "Re1",
                  note: "The e-file is open too; Re1 is also good.",
                },
              ],
            },
            { move: "Kf8", text: "Black brings the king toward the centre." },
            {
              move: "Rc7",
              text: "Reach the 7th rank. The rook attacks b7 and keeps the black king and rook tied to defence.",
              squares: "b7:key f7:key",
            },
            { move: "b5", text: "Black moves the attacked pawn away." },
            {
              move: "Rb7",
              text: "Attack the pawn again from behind. Black's rook must stay passive to defend it.",
              squares: "b5:key",
            },
            { move: "a6", text: "Black defends b5 with a pawn." },
            {
              move: "Kf1",
              text: "Now bring the king. Plan: king to the centre and queenside while your rook keeps Black busy.",
            },
          ],
        },
      ],
      takeaways: [
        "Put your rooks on open files.",
        "Use the file to reach the 7th rank.",
        "A rook on the 7th attacks pawns and ties the enemy pieces down.",
      ],
    },
    {
      slug: "outposts",
      title: "Plan: knights on outposts",
      goal: "Learn the outpost: a square in the enemy half where no enemy pawn can attack your piece. A knight there is very strong. You will plant a knight on d5 and build around it.",
      side: "white",
      startFen: "r4rk1/pp2bppp/3p4/4p3/4P3/2N5/PPP2PPP/R4RK1 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Knight to d5, rooks to the d-file",
          moves: [
            {
              move: "Nd5",
              text: "Black has no c- or e-pawn that can ever attack d5. That makes it an outpost. The knight there hits e7, c7 and b6.",
              squares: "d5:good e7:key c7:key",
            },
            {
              move: "Bd8",
              text: "The bishop steps back. It cannot fight the d5 knight.",
            },
            {
              move: "Rad1",
              text: "Bring a rook to the d-file, behind the knight. It aims at the weak d6 pawn.",
              squares: "d6:key",
            },
            { move: "Rc8", text: "Black takes the c-file." },
            {
              move: "c3",
              text: "Guard the knight with a pawn and keep the black rook out of c2 and d4.",
              squares: "d4:key",
            },
            { move: "g6", text: "Black makes a waiting move." },
            {
              move: "Rd3",
              text: "Prepare to double rooks on the d-file. The knight on d5 and both rooks will press on d6.",
              squares: "d6:key",
            },
            { move: "f5", text: "Black tries to make play on the kingside." },
            { move: "exf5", text: "Take the pawn." },
            { move: "gxf5", text: "Black takes back." },
            {
              move: "Rfd1",
              text: "Double the rooks. Plan: keep the knight on d5 and win the d6 pawn. White is better.",
              squares: "d6:key",
            },
          ],
        },
      ],
      takeaways: [
        "An outpost is a square no enemy pawn can attack.",
        "A knight on an outpost in the enemy half is worth more than a bishop.",
        "Support it with a pawn and put rooks behind it.",
      ],
    },
    {
      slug: "trade-ahead",
      title: "Plan: trade pieces when ahead",
      goal: "Learn what to do when you are a piece up: trade pieces, not pawns. Fewer pieces means fewer chances for your opponent to fight back. Then bring your king forward.",
      side: "white",
      startFen: "3rk3/5ppp/8/8/8/2N5/5PPP/3R2K1 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Trade rooks, then use the king",
          moves: [
            {
              move: "Rxd8+",
              text: "You are a knight up. Trade the rooks: knight and pawns against pawns is an easy win.",
            },
            { move: "Kxd8", text: "Black takes back." },
            {
              move: "Kf1",
              text: "With rooks gone, the king is safe. Bring it to the centre.",
              squares: "e2:key",
            },
            { move: "Kd7", text: "Black's king comes forward too." },
            { move: "Ke2", text: "Keep coming." },
            { move: "Kd6", text: "Black's king tries to stop you." },
            {
              move: "Ne4+",
              text: "Check and push the king back. The knight is very active in the centre.",
            },
            { move: "Ke5", text: "The king steps forward." },
            {
              move: "Kd3",
              text: "Bring the king up. Plan: create a passed pawn on the kingside and use the knight to stop Black's king.",
            },
          ],
        },
      ],
      takeaways: [
        "When ahead in material, trade pieces, not pawns.",
        "In the endgame, the king becomes a strong piece: bring it to the centre.",
        "Make a passed pawn and push it.",
      ],
    },
    {
      slug: "worst-piece",
      title: "Plan: improve your worst piece",
      goal: "Learn a plan for quiet positions: find your worst piece and move it to a better square. A knight on the edge does little; bring it toward the centre and an outpost.",
      side: "white",
      startFen: "r4rk1/pp2bppp/3p4/4p3/4P3/N7/PPP2PPP/R4RK1 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "From a3 to d5",
          moves: [
            {
              move: "Nb5",
              text: "The a3 knight is your worst piece: on the edge it controls little. Move it. From b5 it hits d6 and a7.",
              squares: "d6:key a7:key",
            },
            { move: "Rfd8", text: "Black defends d6." },
            {
              move: "Nc3",
              text: "Head for d5. The knight goes via c3, the safest route.",
              squares: "d5:key",
            },
            { move: "Rac8", text: "Black takes the c-file." },
            {
              move: "Nd5",
              text: "The knight reaches the d5 outpost. From the edge to the best square on the board.",
              squares: "d5:good",
            },
            { move: "Bf8", text: "Black steps back." },
            {
              move: "c3",
              text: "Support the knight with a pawn. Plan: rooks to the d-file against d6. White is better.",
              squares: "d4:key",
            },
          ],
        },
      ],
      takeaways: [
        "In a quiet position, ask: which of my pieces is worst?",
        "Knights on the edge are weak: bring them toward the centre.",
        "Aim for an outpost and support it with a pawn.",
      ],
    },
  ],
};

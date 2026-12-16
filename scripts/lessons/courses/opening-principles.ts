import type { CourseSource } from "../../../src/lib/lessons/build";

export const openingPrinciples: CourseSource = {
  id: "opening-principles",
  title: "Opening principles",
  summary:
    "Six short rules for the first ten moves, each with a concrete example of how to punish the player who breaks it.",
  group: "principles",
  level: "beginner",
  order: 1,
  lessons: [
    {
      slug: "centre",
      title: "Take the centre",
      goal: "Learn why the first moves go to the middle of the board. You will put pawns on e4 and d4, bring your knights next to them, and see how to take the whole centre when the opponent ignores it.",
      side: "white",
      lines: [
        {
          id: "main",
          title: "Pawns and knights in the middle",
          moves: [
            {
              move: "e4",
              text: "Put a pawn in the centre. From e4 it controls d5 and f5, and it opens lines for your queen and your bishop on f1.",
              squares: "d5:key f5:key",
              alternatives: [
                { move: "d4", note: "The other centre pawn is just as good." },
              ],
              mistakes: [
                {
                  move: "g4",
                  why: "This pawn does nothing for the centre and opens the squares around your own king. Black simply takes the centre.",
                  refutation: "d5 h3 e5",
                },
              ],
            },
            { move: "e5", text: "Black also puts a pawn in the centre." },
            {
              move: "Nf3",
              text: "Develop a knight toward the centre. From f3 it attacks the pawn on e5 and guards d4.",
              squares: "e5:key d4:key",
              alternatives: [
                {
                  move: "Nc3",
                  note: "The other knight toward the centre is also good.",
                },
              ],
            },
            { move: "Nc6", text: "Black defends e5 with a knight." },
            {
              move: "d4",
              text: "Push your second centre pawn. It attacks e5, and if Black takes, you take back with a piece in the middle.",
              squares: "e5:key",
              alternatives: [
                {
                  move: "Bc4",
                  note: "Developing the bishop first is also fine.",
                },
              ],
              mistakes: [
                {
                  move: "Nxe5",
                  why: "The pawn on e5 is defended by the knight on c6. You lose a knight for a pawn.",
                  refutation: "Nxe5",
                },
              ],
            },
            { move: "exd4", text: "Black takes the pawn." },
            {
              move: "Nxd4",
              text: "Take back with the knight. It stands in the centre and you keep your pawn on e4.",
              mistakes: [
                {
                  move: "Qxd4",
                  why: "The knight on c6 attacks d4. After Nxd4 you get only a knight for your queen.",
                  refutation: "Nxd4 Nxd4",
                },
              ],
            },
            {
              move: "Nf6",
              text: "Black develops and attacks your pawn on e4.",
            },
            {
              move: "Nc3",
              text: "Defend e4 with your other knight. Your pawn and both knights control the centre, and you are ready to bring out the bishops and castle.",
              squares: "e4:key",
              alternatives: [
                { move: "Nxc6", note: "Trading knights first is also good." },
              ],
            },
          ],
        },
        {
          id: "punish",
          title: "Take everything if they let you",
          minEndEval: 80,
          moves: [
            { move: "e4", text: "Start with a centre pawn, as always." },
            {
              move: "h6",
              text: "Black moves an edge pawn. It does nothing for the centre.",
            },
            {
              move: "d4",
              text: "Black gave you a free move, so take more of the centre. Pawns on e4 and d4 control four central squares.",
              squares: "c5:key d5:key e5:key f5:key",
              alternatives: [
                { move: "Nf3", note: "Developing first is also good." },
                { move: "Nc3", note: "Developing first is also good." },
              ],
            },
            { move: "a6", text: "Another edge pawn." },
            {
              move: "Nc3",
              text: "Now develop. The knight defends e4 and controls d5.",
              squares: "d5:key e4:key",
              alternatives: [
                {
                  move: "c4",
                  note: "A third pawn in the centre is also strong.",
                },
              ],
            },
            { move: "g6", text: "Black prepares to put the bishop on g7." },
            {
              move: "Nf3",
              text: "Develop the other knight toward the centre. White has four pieces and pawns in the middle, Black has none.",
              alternatives: [
                {
                  move: "Be3",
                  note: "Developing the bishop first is also fine.",
                },
              ],
            },
            {
              move: "Bg7",
              text: "The bishop attacks your d4 pawn from far away.",
            },
            {
              move: "Be3",
              text: "Defend d4 and develop at the same time. Next you can play Qd2 and castle. You have a big, safe centre.",
              squares: "d4:key",
              alternatives: [
                { move: "Bc4", note: "The bishop on c4 is also active." },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "Start with a centre pawn: e4 or d4.",
        "Develop knights toward the centre, not to the edge.",
        "If your opponent wastes moves, take more of the centre and develop.",
      ],
    },
    {
      slug: "develop",
      title: "Develop knights and bishops",
      goal: "Learn to bring out a new knight or bishop with almost every move, toward the centre, and to castle soon after. Then see how to punish an opponent who moves pawns instead of pieces.",
      side: "white",
      lines: [
        {
          id: "main",
          title: "One new piece per move",
          moves: [
            {
              move: "e4",
              text: "A centre pawn first. It opens the way for your bishop on f1.",
            },
            { move: "e5", text: "Black answers in the centre." },
            {
              move: "Nf3",
              text: "Knights come out first, toward the centre. Nf3 develops and attacks e5.",
              squares: "e5:key",
              mistakes: [
                {
                  move: "Nh3",
                  why: "A knight on the edge controls few squares. It does not help the centre or attack anything.",
                  refutation: "d5 exd5 Bxh3 gxh3",
                },
              ],
            },
            { move: "Nc6", text: "Black develops and defends e5." },
            {
              move: "Bc4",
              text: "Develop the bishop to an active square. From c4 it aims at f7, the weakest square near the black king.",
              squares: "f7:key",
              alternatives: [
                {
                  move: "Bb5",
                  note: "Bb5 is the Spanish opening, also excellent.",
                },
              ],
            },
            {
              move: "Bc5",
              text: "Black also brings a bishop to an active square.",
            },
            {
              move: "Nc3",
              text: "Bring out your second knight. Each move a new piece: do not attack with one piece alone.",
              squares: "d5:key",
              alternatives: [
                { move: "d3", note: "Protecting e4 first is also good." },
                { move: "c3", note: "Preparing d4 is also good." },
                { move: "O-O", note: "Castling now is also good." },
              ],
              mistakes: [
                {
                  move: "Ng5",
                  why: "The knight jumps forward alone and nothing defends it. The black queen takes it.",
                  refutation: "Qxg5",
                },
                {
                  move: "Nxe5",
                  why: "The pawn on e5 is defended by the knight on c6. You give a knight for a pawn.",
                  refutation: "Nxe5",
                },
              ],
            },
            { move: "Nf6", text: "Black develops the last knight." },
            {
              move: "d3",
              text: "Defend e4 with a pawn and open the way for the bishop on c1.",
              arrows: "c1g5",
              alternatives: [
                { move: "O-O", note: "Castling first is also fine." },
              ],
              mistakes: [
                {
                  move: "Nxe5",
                  why: "e5 is still defended by the knight on c6. Taking it loses a piece for a pawn.",
                  refutation: "Nxe5",
                },
              ],
            },
            { move: "d6", text: "Black does the same." },
            {
              move: "O-O",
              text: "Castle. The king is safe and the rook on f1 can join the game.",
              alternatives: [
                {
                  move: "Na4",
                  note: "Chasing the bishop is also playable, but castling is simpler.",
                },
              ],
            },
            { move: "O-O", text: "Black castles too." },
            {
              move: "Bg5",
              text: "The last bishop comes out. It pins the knight on f6: if the knight moves, you take the queen. All your knights and bishops are now developed.",
              squares: "f6:key d8:key",
            },
          ],
        },
        {
          id: "punish",
          title: "Punish pawn moves instead of pieces",
          minEndEval: 200,
          moves: [
            { move: "e4", text: "A centre pawn first." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            {
              move: "f6",
              text: "Black defends e5 with a pawn instead of a piece. This blocks the knight on g8 and opens the black king.",
              opponentMistake: true,
            },
            {
              move: "Nxe5",
              text: "Give the knight for a pawn! If Black takes it, your queen gets to the weak black king.",
              arrows: "d1h5",
              squares: "e8:key",
            },
            {
              move: "fxe5",
              text: "Black takes the knight. That is a big error.",
              opponentMistake: true,
            },
            {
              move: "Qh5+",
              text: "Check. If Black plays g6, Qxe5+ wins the rook on h8. So the king must walk out.",
              squares: "e8:key e5:key",
            },
            { move: "Ke7", text: "The king steps forward." },
            {
              move: "Qxe5+",
              text: "Take the pawn with check. The king cannot hide.",
            },
            { move: "Kf7", text: "The king runs to f7." },
            {
              move: "Bc4+",
              text: "Develop with check. Now the bishop joins the attack.",
              squares: "f7:key",
              alternatives: [
                {
                  move: "Qd5+",
                  note: "Another check also keeps the attack going.",
                },
              ],
            },
            { move: "d5", text: "Black blocks with a pawn." },
            {
              move: "Bxd5+",
              text: "Take it with check. You have three pawns for the knight, and the black king stands in the open with no defenders.",
            },
            {
              move: "Kg6",
              text: "The king hides on g6. White has a winning attack.",
            },
          ],
        },
      ],
      takeaways: [
        "Bring out knights and bishops first, one new piece per move.",
        "Knights go toward the centre, bishops to open lines.",
        "Pawn moves near your king, like f6, can cost the game.",
      ],
    },
    {
      slug: "castle",
      title: "Castle early",
      goal: "Learn to castle early so your king is safe and your rook joins the game. Then see how a king left in the middle, on a file with no pawns, can cost the queen.",
      side: "white",
      lines: [
        {
          id: "main",
          title: "Castle in five moves",
          moves: [
            { move: "e4", text: "Centre pawn first." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            {
              move: "Bc4",
              text: "Develop the bishop. Now the squares between your king and rook on h1 are empty, so you can castle next.",
              squares: "f1:key g1:key",
            },
            { move: "Nf6", text: "Black develops and attacks e4." },
            {
              move: "d3",
              text: "Protect e4 with a pawn. Calm and solid.",
              squares: "e4:key",
            },
            { move: "Be7", text: "Black develops the bishop." },
            {
              move: "O-O",
              text: "Castle. In one move the king goes behind a wall of pawns and the rook comes toward the centre.",
              arrows: "e1g1 h1f1",
              alternatives: [
                {
                  move: "Nc3",
                  note: "Developing first is fine, but do not wait long.",
                },
              ],
              mistakes: [
                {
                  move: "Kf1",
                  why: "Moving the king by hand loses the right to castle. Your rook on h1 stays stuck in the corner for many moves.",
                  refutation: "d5 exd5 Nxd5",
                },
              ],
            },
            { move: "O-O", text: "Black castles too." },
            {
              move: "Re1",
              text: "The rook comes to e1 behind your e-pawn. It defends e4 and will be ready when the e-file opens.",
              squares: "e4:key",
              alternatives: [
                { move: "Nc3", note: "Developing the knight is also good." },
              ],
            },
            { move: "d6", text: "Black opens the way for the bishop on c8." },
            {
              move: "c3",
              text: "This pawn takes d4 and b4 away from the black knight and prepares d4 later. Next you can play Nbd2.",
              squares: "d4:key b4:key",
            },
          ],
        },
        {
          id: "punish",
          title: "Punish a king left in the middle",
          minEndEval: 300,
          moves: [
            { move: "e4", text: "Centre pawn first." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            {
              move: "Nf6",
              text: "Black attacks your pawn instead of defending.",
            },
            {
              move: "Nxe5",
              text: "Take the pawn. Now the e-file between the kings is getting open.",
            },
            {
              move: "Nxe4",
              text: "Black copies you and takes e4. Both kings are still on their first squares.",
            },
            {
              move: "Qe2",
              text: "Put your queen on the e-file, in line with the black king. It also attacks the knight on e4.",
              squares: "e8:key e4:key",
              alternatives: [
                { move: "d4", note: "A centre pawn is also fine." },
              ],
            },
            {
              move: "Nf6",
              text: "Black saves the knight but forgets the king on e8. Black had to play Qe7.",
              opponentMistake: true,
            },
            {
              move: "Nc6+",
              text: "Discovered check! Your knight moves away and the queen on e2 now checks the king. The knight also attacks the queen on d8.",
              arrows: "e2e8:best",
              squares: "d8:key",
            },
            {
              move: "Qe7",
              text: "Black must block the check and gives up the queen.",
            },
            {
              move: "Nxe7",
              text: "Take the queen. You won a queen for a knight because Black's king was still on the open e-file.",
            },
            { move: "Bxe7", text: "Black takes back, but White is far ahead." },
          ],
        },
      ],
      takeaways: [
        "Clear the squares between king and rook, then castle.",
        "Castling makes your king safe and brings a rook toward the centre.",
        "A king on a file with no pawns can be checked from far away.",
      ],
    },
    {
      slug: "same-piece",
      title: "Do not move the same piece twice",
      goal: "Learn why each opening move should bring a new piece into play, and how to gain time when your opponent moves the same piece again and again.",
      side: "white",
      lines: [
        {
          id: "knight-twice",
          title: "Punish the knight that moves twice",
          minEndEval: 80,
          moves: [
            { move: "e4", text: "Centre pawn first." },
            { move: "e5", text: "Black answers in the centre." },
            { move: "Nf3", text: "Develop and attack e5.", squares: "e5:key" },
            { move: "Nc6", text: "Black defends e5." },
            {
              move: "Bc4",
              text: "Develop the bishop toward f7.",
              squares: "f7:key",
            },
            {
              move: "Nd4",
              text: "Black moves the same knight again and leaves e5 without a defender. This wastes time.",
              opponentMistake: true,
            },
            {
              move: "Nxd4",
              text: "Trade the knight that moved twice. Black has spent three moves on it and gets nothing.",
              arrows: "f3d4",
              alternatives: [
                { move: "O-O", note: "Castling first is also good." },
              ],
              mistakes: [
                {
                  move: "Nxe5",
                  why: "Qg5 attacks your knight and g2 at once, and you lose time. If you keep grabbing with Nxf7, Black mates in a few moves.",
                  refutation: "Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#",
                },
              ],
            },
            { move: "exd4", text: "Black takes back with the pawn." },
            {
              move: "O-O",
              text: "Castle. Black has no piece developed, you have a bishop out and a safe king.",
              alternatives: [
                { move: "d3", note: "Protecting e4 first is also good." },
              ],
            },
            { move: "Nf6", text: "Black finally develops and attacks e4." },
            {
              move: "Re1",
              text: "The rook defends e4 and takes the e-file, in line with the black king.",
              arrows: "e4e8",
              squares: "e4:key",
            },
            { move: "d6", text: "Black opens the way for the bishop on c8." },
            {
              move: "c3",
              text: "Attack the pawn on d4. You will win it back or get a big centre, and you are well ahead in development.",
              squares: "d4:key",
            },
          ],
        },
        {
          id: "queen-twice",
          title: "Gain time against a wandering queen",
          moves: [
            { move: "e4", text: "Centre pawn first." },
            { move: "d5", text: "Black attacks your pawn at once." },
            { move: "exd5", text: "Take the pawn." },
            {
              move: "Qxd5",
              text: "Black takes back with the queen, which comes out very early.",
            },
            {
              move: "Nc3",
              text: "Develop with a threat. The knight attacks the queen, so Black must move it again.",
              squares: "d5:key",
            },
            { move: "Qa5", text: "The queen moves for the second time." },
            {
              move: "d4",
              text: "Take the centre. This also opens the way for your bishop on c1.",
              alternatives: [
                { move: "Nf3", note: "Developing first is also good." },
              ],
            },
            { move: "Nf6", text: "Black develops." },
            { move: "Nf3", text: "Develop the knight toward the centre." },
            { move: "Bf5", text: "Black develops the bishop." },
            {
              move: "Bc4",
              text: "Develop the bishop to an active square. You already have three pieces out.",
              alternatives: [
                { move: "Ne5", note: "Jumping into e5 is also strong." },
                {
                  move: "Bd2",
                  note: "Bd2 is also good: it hides the knight from the queen.",
                },
              ],
            },
            { move: "e6", text: "Black opens the way for the other bishop." },
            {
              move: "Bd2",
              text: "Develop the last bishop. It also protects your knight on c3, which the queen on a5 is watching.",
              squares: "c3:key",
            },
            { move: "c6", text: "Black makes room for the queen to retreat." },
            {
              move: "Qe2",
              text: "Move the queen up one square. Next you castle on either side. You are ahead in development because Black's queen moved twice.",
              alternatives: [
                {
                  move: "Ne4",
                  note: "Attacking the queen again is also strong.",
                },
              ],
            },
          ],
        },
      ],
      takeaways: [
        "In the opening, each move should bring out a new piece.",
        "When a piece moves twice, the opponent gets a free move.",
        "Develop with threats to make your opponent waste time.",
      ],
    },
    {
      slug: "queen-early",
      title: "Do not bring the queen out early",
      goal: "Play the black side against an early queen attack. Learn to defend the f7 square, develop with threats, and make the white queen move again and again.",
      side: "black",
      lines: [
        {
          id: "main",
          title: "Defend calmly and develop",
          moves: [
            { move: "e4", text: "White starts with the king's pawn." },
            { move: "e5", text: "Answer in the centre." },
            {
              move: "Qh5",
              text: "White brings the queen out on move two. It attacks e5 and f7.",
            },
            {
              move: "Nc6",
              text: "Defend e5 with a knight. Now the queen has nothing to take.",
              squares: "e5:key",
              alternatives: [
                { move: "d6", note: "Defending with a pawn also works." },
              ],
              mistakes: [
                {
                  move: "g6",
                  why: "Kicking the queen leaves e5 undefended. Qxe5+ checks the king and attacks the rook on h8.",
                  refutation: "Qxe5+ Qe7 Qxh8",
                },
              ],
            },
            {
              move: "Bc4",
              text: "White brings the bishop to c4. Now queen and bishop both attack f7: Qxf7 would be mate.",
            },
            {
              move: "g6",
              text: "Block the queen's path to f7 and attack the queen at the same time.",
              squares: "f7:key h5:key",
              mistakes: [
                {
                  move: "Nf6",
                  why: "It attacks the queen but does not defend f7. Qxf7 is checkmate.",
                  refutation: "Qxf7#",
                },
              ],
            },
            {
              move: "Qf3",
              text: "The queen moves again and aims at f7 down the f-file.",
            },
            {
              move: "Nf6",
              text: "f7 is attacked again. The knight blocks the f-file and develops a piece.",
              arrows: "f3f7:bad",
              squares: "f7:key",
              mistakes: [
                {
                  move: "Bg7",
                  why: "It develops but forgets f7. Qxf7 is checkmate.",
                  refutation: "Qxf7#",
                },
              ],
            },
            {
              move: "Ne2",
              text: "White's knight cannot use f3, because the queen is standing there.",
            },
            {
              move: "Bg7",
              text: "Develop the bishop to g7. Your pieces are coming out, while White keeps moving the queen.",
              alternatives: [
                {
                  move: "d6",
                  note: "Opening the way for the c8 bishop first is also fine.",
                },
              ],
            },
            { move: "Nbc3", text: "White develops the other knight." },
            {
              move: "d6",
              text: "Open the line for your bishop on c8.",
              arrows: "c8g4",
              alternatives: [
                { move: "O-O", note: "Castling first is also good." },
              ],
            },
            { move: "d3", text: "White opens the way for the bishop on c1." },
            {
              move: "Bg4",
              text: "Develop with a threat. The bishop attacks the queen, so White must move it a third time.",
              squares: "f3:key",
              alternatives: [{ move: "O-O", note: "Castling is also good." }],
            },
            {
              move: "Qg3",
              text: "The queen moves again. Black is well developed and can castle next.",
            },
          ],
        },
        {
          id: "punish",
          title: "Punish the queen that keeps moving",
          minEndEval: 250,
          moves: [
            { move: "e4", text: "White starts with the king's pawn." },
            { move: "e5", text: "Answer in the centre." },
            { move: "Qh5", text: "The queen comes out early." },
            { move: "Nc6", text: "Defend e5.", squares: "e5:key" },
            { move: "Bc4", text: "White threatens Qxf7 mate again." },
            {
              move: "g6",
              text: "Block and attack the queen.",
              squares: "h5:key",
            },
            { move: "Qf3", text: "The queen aims at f7 once more." },
            {
              move: "Nf6",
              text: "Block the f-file and develop.",
              arrows: "f3f7:bad",
            },
            {
              move: "Qb3",
              text: "The queen moves a third time to attack f7 from b3. This leaves c2 weak.",
              opponentMistake: true,
            },
            {
              move: "Nd4",
              text: "Attack the queen with a new piece. The knight also threatens Nxc2+, attacking king and rook at once.",
              squares: "c2:key b3:key",
            },
            {
              move: "Bxf7+",
              text: "White takes on f7 with check, hoping for an attack.",
            },
            {
              move: "Ke7",
              text: "Step out of check. The bishop on f7 is now attacked by your king.",
              squares: "f7:key",
            },
            { move: "Qc4", text: "The queen defends the bishop." },
            {
              move: "b5",
              text: "Attack the queen. If it takes b5, it stops guarding f7 and you take the bishop.",
              squares: "c4:key",
            },
            { move: "Qd3", text: "The queen moves yet again." },
            {
              move: "Kxf7",
              text: "Take the bishop. Black is a piece up, and White's queen has moved five times while the rest of White's army is asleep.",
            },
          ],
        },
      ],
      takeaways: [
        "Against an early queen, first defend f7 and e5.",
        "Develop with threats so the queen must move again.",
        "Every queen move is a move White does not use to develop.",
      ],
    },
    {
      slug: "connect-rooks",
      title: "Connect the rooks",
      goal: "Learn the last step of development. After the knights and bishops are out and the king has castled, move the queen up one square so the rooks see each other, then put them on open files.",
      side: "white",
      lines: [
        {
          id: "main",
          title: "Finish development",
          startMoves:
            "e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6 Bd3 d5 exd5 cxd5",
          moves: [
            {
              move: "O-O",
              text: "Your knight and one bishop are out. Castle first: the king is safe and the rook leaves the corner.",
              alternatives: [
                { move: "Qe2+", note: "A check first is also fine." },
              ],
            },
            { move: "O-O", text: "Black castles too." },
            {
              move: "Bg5",
              text: "Develop your last bishop. It pins the knight on f6: if the knight moves, the queen on d8 is lost.",
              squares: "d8:key",
              alternatives: [
                { move: "h3", note: "A quiet move to stop Bg4 is also good." },
                {
                  move: "Qf3",
                  note: "Connecting the rooks first is also good.",
                },
              ],
            },
            { move: "c6", text: "Black supports the pawn on d5." },
            {
              move: "Qf3",
              text: "Move the queen off the first row. Now nothing stands between your rooks: they are connected and protect each other.",
              arrows: "a1f1",
              alternatives: [
                { move: "h3", note: "Making room for the king is also fine." },
              ],
            },
            {
              move: "Be7",
              text: "Black puts the bishop between the knight and the queen.",
            },
            {
              move: "Rae1",
              text: "Put a rook on the e-file, which has no pawns on it. Both rooks now work in the centre and your development is complete.",
              squares: "e7:key",
              alternatives: [
                { move: "Rfe1", note: "The other rook to e1 is just as good." },
              ],
            },
          ],
        },
        {
          id: "opera",
          title: "Morphy's Opera Game",
          startMoves:
            "e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5",
          moves: [
            {
              move: "Nxb5",
              text: "This famous game is from 1858. White is fully developed, Black's king and rooks have not moved. Open lines with a knight sacrifice.",
              squares: "e8:key h8:bad",
            },
            {
              move: "cxb5",
              text: "Black takes the knight.",
              opponentMistake: true,
            },
            {
              move: "Bxb5+",
              text: "Check. The bishop and the queen now attack along the open lines.",
              squares: "e8:key",
            },
            { move: "Nbd7", text: "Black blocks with the knight." },
            {
              move: "O-O-O",
              text: "Castle long. The king is safe and the rook lands on d1, aiming at the knight on d7. That knight cannot move: it blocks the check.",
              squares: "d7:key",
            },
            {
              move: "Rd8",
              text: "Black defends d7. The rook on h8 is still asleep.",
            },
            {
              move: "Rxd7",
              text: "Give the rook for the knight to open the d-file for your other rook.",
            },
            { move: "Rxd7", text: "Black takes back." },
            {
              move: "Rd1",
              text: "Bring the second rook. White uses every piece, Black's rook on h8 and bishop on f8 never moved.",
              squares: "d7:key",
            },
            {
              move: "Qe6",
              text: "Black defends d7 again, but this allows a quick finish.",
              opponentMistake: true,
            },
            { move: "Bxd7+", text: "Take on d7 with check." },
            {
              move: "Nxd7",
              text: "The knight takes back.",
              opponentMistake: true,
            },
            {
              move: "Qb8+",
              text: "Give the queen! It forces the knight away from d7.",
              squares: "d8:key",
            },
            { move: "Nxb8", text: "Black must take." },
            {
              move: "Rd8#",
              text: "Checkmate with the rook. Connected rooks and fast development beat an army that stayed at home.",
            },
          ],
        },
      ],
      takeaways: [
        "After the knights, bishops and castling, lift the queen one square.",
        "Connected rooks belong on files with few or no pawns.",
        "A side with all pieces in play beats a side whose rooks never moved.",
      ],
    },
  ],
};

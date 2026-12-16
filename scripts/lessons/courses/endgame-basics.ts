import type { CourseSource } from "../../../src/lib/lessons/build";

export const endgameBasics: CourseSource = {
  id: "endgame-basics",
  title: "Basic checkmates and endgames",
  summary:
    "The endgames every player must know: mate with queen, rook or two rooks, the back-rank mate, the square of the pawn, the opposition, and the Lucena and Philidor positions.",
  group: "endgames",
  level: "beginner",
  order: 1,
  lessons: [
    {
      slug: "queen-mate",
      title: "King and queen against king",
      goal: "Learn to mate with king and queen. You shrink the king's box with your queen, bring your own king close, and give mate on the edge without ever allowing stalemate.",
      side: "white",
      startFen: "8/8/8/4k3/8/8/8/3QK3 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Shrink the box, then mate",
          moves: [
            {
              move: "Qd7",
              text: "Build a box. The queen on d7 keeps the black king out of the d-file and the 7th rank. It now lives in a small area.",
              squares: "d7:key",
            },
            { move: "Kf4", text: "The king looks for space." },
            {
              move: "Ke2",
              text: "The queen cannot mate alone. Walk your king toward the black king.",
              squares: "e3:key",
            },
            { move: "Ke5", text: "The king stays in the middle of its box." },
            { move: "Ke3", text: "Keep coming closer." },
            { move: "Kf6", text: "The king steps away from your king." },
            { move: "Kf4", text: "Follow it." },
            { move: "Kg6", text: "The king runs toward the corner." },
            {
              move: "Qe6+",
              text: "Check and shrink the box again. Now the king must go back toward the h-file.",
            },
            { move: "Kh7", text: "The king reaches the edge." },
            {
              move: "Kf5",
              text: "Bring the king closer. Always check that the black king still has a move: if it has none and is not in check, it is stalemate, a draw.",
            },
            { move: "Kg7", text: "The king moves along." },
            { move: "Qd7+", text: "Check and push it into the corner." },
            { move: "Kh6", text: "The king goes to h6." },
            {
              move: "Qa7",
              text: "A quiet move that leaves the king one square, h5. Qf7 here would be stalemate: the king would have no square and no check.",
              squares: "h5:hint",
            },
            { move: "Kh5", text: "The only move." },
            {
              move: "Qh7#",
              text: "Checkmate! Your king on f5 covers g4, g5 and g6, and the queen covers the rest.",
            },
          ],
        },
      ],
      takeaways: [
        "Use the queen to shrink the king's box; do not chase it with checks.",
        "Bring your own king close: the queen cannot mate alone.",
        "Before each queen move, make sure the black king still has a move.",
      ],
    },
    {
      slug: "rook-mate",
      title: "King and rook against king",
      goal: "Learn to mate with king and rook. You cut the king off on the edge with the rook, bring your king opposite it, and give check along the edge.",
      side: "white",
      startFen: "4k3/8/8/4K3/8/8/8/7R w - - 0 1",
      lines: [
        {
          id: "edge",
          title: "King opposite, then check",
          moves: [
            {
              move: "Ke6",
              text: "Put your king opposite the black king. This is called the opposition: the kings face each other with one square between.",
              squares: "e7:key",
            },
            { move: "Kf8", text: "The king steps aside." },
            {
              move: "Rg1",
              text: "A quiet rook move. It takes the g-file away, so the king must step back in front of your king.",
              squares: "g8:key",
            },
            { move: "Ke8", text: "The only move." },
            {
              move: "Rg8#",
              text: "Checkmate! The rook checks along the 8th rank and your king covers d7, e7 and f7.",
            },
          ],
        },
        {
          id: "cut-off",
          title: "Cut off, then walk the king",
          startFen: "8/4k3/8/4K3/8/8/8/7R w - - 0 1",
          moves: [
            {
              move: "Rh7+",
              text: "Check and push the king to the 8th rank. Now the rook keeps it there.",
              squares: "a7:key",
            },
            { move: "Kf8", text: "The king goes to the edge." },
            {
              move: "Ra7",
              text: "Move the rook far away from the king, but stay on the 7th rank so the king cannot come back.",
            },
            { move: "Ke8", text: "The king walks along the edge." },
            { move: "Kd6", text: "Bring your king up." },
            { move: "Kf8", text: "The king runs the other way." },
            { move: "Ke6", text: "Follow it, one square in front." },
            { move: "Kg8", text: "The king keeps running." },
            { move: "Kf6", text: "Follow." },
            { move: "Kh8", text: "The king reaches the corner." },
            {
              move: "Kg6",
              text: "Step in front of the king. It has only g8 left.",
            },
            { move: "Kg8", text: "The only move." },
            {
              move: "Ra8#",
              text: "Checkmate! The rook checks along the 8th rank, and your king on g6 covers f7, g7 and h7.",
            },
          ],
        },
      ],
      takeaways: [
        "Cut the king off on the edge with the rook.",
        "Bring your king opposite the black king, then check along the edge.",
        "If the king attacks your rook, move the rook far away on the same line.",
      ],
    },
    {
      slug: "two-rooks",
      title: "The two-rook ladder mate",
      goal: "Learn to mate with two rooks without your king. The rooks take turns: one checks, the other holds the line, and the king is pushed rank by rank to the edge.",
      side: "white",
      startFen: "8/8/8/4k3/8/8/8/R3K2R w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Step by step to the edge",
          moves: [
            {
              move: "Ra4",
              text: "The a-rook holds the 4th rank: the black king cannot go below it.",
              squares: "h4:key",
            },
            { move: "Kf5", text: "The king walks toward your h-rook." },
            {
              move: "Rh5+",
              text: "Check from the other rook. Now the king must go up to the 6th rank or higher.",
            },
            { move: "Kg6", text: "The king attacks your h5 rook." },
            {
              move: "Rc5",
              text: "Move the rook far from the king, but stay on the 5th rank. The king stays shut out of ranks 1 to 5.",
              squares: "h5:key",
            },
            { move: "Kf6", text: "The king steps away." },
            {
              move: "Ra6+",
              text: "Check one rank higher. The ladder goes up.",
            },
            { move: "Ke7", text: "The king goes to the 7th rank." },
            { move: "Rc7+", text: "Check again, one rank higher." },
            {
              move: "Kd8",
              text: "The king reaches the edge and attacks your c7 rook.",
            },
            {
              move: "Rh7",
              text: "Move the rook far away along the 7th rank. It still keeps the king on the 8th rank.",
              squares: "a7:key",
            },
            { move: "Kc8", text: "The king walks along." },
            {
              move: "Ra8#",
              text: "Checkmate! One rook checks on the 8th rank, the other covers the 7th.",
            },
          ],
        },
      ],
      takeaways: [
        "One rook holds a rank, the other checks one rank higher.",
        "If the king attacks a rook, move it to the far side on the same rank.",
        "Repeat until the king is on the edge, then mate.",
      ],
    },
    {
      slug: "back-rank",
      title: "The back-rank mate",
      goal: "Learn the back-rank mate: a king behind its own pawns, with no escape square, is mated by a rook or queen on the back rank. You will also learn to remove the defender of the back rank.",
      side: "white",
      startFen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
      lines: [
        {
          id: "simple",
          title: "A rook reaches the back rank",
          moves: [
            {
              move: "Rd8#",
              text: "Checkmate! The black king is shut in by its own pawns on f7, g7 and h7. Nothing can block or take the rook.",
              squares: "f7:bad g7:bad h7:bad",
            },
          ],
        },
        {
          id: "defender",
          title: "Remove the defender",
          startFen: "2r1r1k1/5ppp/8/8/8/8/4QPPP/2R1R1K1 w - - 0 1",
          moves: [
            {
              move: "Qxe8+",
              text: "Sacrifice the queen! Take the rook on e8 with check. Black must take back, and then your rook mates on e8.",
              arrows: "e1e8",
            },
            {
              move: "Rxe8",
              text: "The c8 rook takes the queen. Nothing else can.",
            },
            {
              move: "Rxe8#",
              text: "Checkmate! The king is stuck behind its pawns, and the last defender is gone.",
            },
          ],
        },
      ],
      takeaways: [
        "A king behind three unmoved pawns can be mated on the back rank.",
        "If a piece guards the back rank, trade it off or lure it away.",
        "For your own king, a pawn move like h3 gives it an escape square.",
      ],
    },
    {
      slug: "square",
      title: "The square of the pawn",
      goal: "Learn a quick way to know if a king can catch a passed pawn: draw a square from the pawn to its promotion rank. If the king cannot step into the square, the pawn wins the race.",
      side: "white",
      startFen: "8/8/8/5k2/P7/8/8/7K w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Count the square, then run",
          moves: [
            {
              move: "a5",
              text: "After a5, the square of the pawn is a5, d5, d8 and a8. The black king on f5 cannot step into it, so the pawn wins the race.",
              squares: "a5:key d5:key d8:key a8:key",
              mistakes: [
                {
                  move: "Kg2",
                  why: "Wasting a move lets the black king reach the square. Ke5 and then Kd6 catches the pawn.",
                  refutation: "Ke5 a5 Kd6",
                },
              ],
            },
            {
              move: "Ke6",
              text: "The king runs, but it is one step too slow. Every move loses.",
            },
            {
              move: "a6",
              text: "Keep running. The square shrinks with every pawn move.",
            },
            { move: "Kd6", text: "The king chases." },
            { move: "a7", text: "One more step." },
            { move: "Kc7", text: "Too late." },
            {
              move: "a8=Q",
              text: "A new queen. Now mate with king and queen.",
            },
          ],
        },
      ],
      takeaways: [
        "Draw a square from the pawn to its last rank.",
        "If the king can step into the square, it catches the pawn.",
        "Push at once; a waiting move can let the king in.",
      ],
    },
    {
      slug: "opposition",
      title: "King and pawn: the opposition",
      goal: "Learn to win with king and pawn against king. Your king walks in front of the pawn, takes the opposition, and the pawn follows behind it to promotion.",
      side: "white",
      startFen: "8/8/4k3/8/4K3/8/4P3/8 b - - 0 1",
      lines: [
        {
          id: "main",
          title: "King first, pawn second",
          moves: [
            {
              move: "Kd6",
              text: "Black must move and gives way. Every black move loses here.",
            },
            {
              move: "Kf5",
              text: "Go around the king. Your king in front of the pawn is worth more than pushing the pawn.",
              squares: "f6:key",
            },
            { move: "Kd5", text: "The king attacks your pawn's path." },
            {
              move: "e4+",
              text: "Now push with check. The pawn is safe: your king guards it from f5.",
            },
            {
              move: "Kd6",
              text: "The king steps back. Black is lost whatever it plays.",
            },
            {
              move: "Kf6",
              text: "Your king goes to the 6th rank, in front of the pawn. These are key squares: once your king stands there, the pawn will queen.",
              squares: "d6:key e6:key f6:key",
            },
            {
              move: "Kd7",
              text: "The king tries to block from the front, but every move loses.",
            },
            {
              move: "e5",
              text: "Now the pawn moves up behind the king. This is the simple plan; keeping the king active with Kf7 also wins.",
              alternatives: [
                {
                  move: "Kf7",
                  note: "Kf7, keeping the black king away, wins too.",
                },
              ],
            },
            { move: "Ke8", text: "The king goes in front of the pawn." },
            {
              move: "Ke6",
              text: "Take the opposition: kings face each other with one square between, and Black must move away.",
              squares: "e7:key",
            },
            { move: "Kf8", text: "The king has to step aside." },
            {
              move: "Kd7",
              text: "Take e8 away from the king. The pawn now walks e6, e7 and e8 with your king's help.",
              arrows: "e5e8",
            },
          ],
        },
      ],
      takeaways: [
        "In king and pawn endings, the king leads and the pawn follows.",
        "Reach a key square on the 6th rank in front of the pawn and you win.",
        "Opposition: kings face each other with one square between; the side not to move wins the standoff.",
      ],
    },
    {
      slug: "lucena",
      title: "The Lucena position: build a bridge",
      goal: "Learn to win the most important rook endgame: your pawn is on the 7th rank, your king is in front of it, and the enemy king is cut off. You build a bridge with your rook to hide your king from the checks.",
      side: "white",
      startFen: "1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Push the king away, then build the bridge",
          moves: [
            {
              move: "Rd1+",
              text: "Check first and push the black king one more file away from the pawn.",
            },
            { move: "Ke7", text: "The king steps away." },
            {
              move: "Rd4",
              text: "Put the rook on the 4th rank. This is the bridge: later it will block the checks on the b-file.",
              squares: "b4:key",
            },
            { move: "Ra1", text: "Black waits." },
            {
              move: "Kc7",
              text: "Step out from in front of the pawn. The b8 square is free for the pawn now.",
            },
            { move: "Rc1+", text: "Black starts checking." },
            { move: "Kb6", text: "Walk toward your rook." },
            {
              move: "Rb1+",
              text: "Black keeps checking. Every black move loses here; checks are the most stubborn try.",
            },
            {
              move: "Kc6",
              text: "Keep walking toward the rook on d4.",
            },
            {
              move: "Rc1+",
              text: "Another check. A quiet king move would lose a bit slower, but Black is lost anyway.",
            },
            { move: "Kb5", text: "The king comes next to the bridge square." },
            {
              move: "Rb1+",
              text: "One more check.",
            },
            {
              move: "Rb4",
              text: "The bridge! The rook blocks the check and the checks are over. Next the pawn queens.",
              squares: "b4:good",
            },
          ],
        },
      ],
      takeaways: [
        "Lucena: king in front of the pawn on the 7th, enemy king cut off.",
        "Check to push the king further away, then put your rook on the 4th rank.",
        "Walk your king out and block the checks with the rook: the bridge.",
      ],
    },
    {
      slug: "philidor",
      title: "The Philidor position: how to draw",
      goal: "Learn the drawing method in a rook and pawn endgame when your king stands in front of the pawn. Keep your rook on the 6th rank until the pawn steps onto it, then check from behind. Here you play the defending side.",
      side: "black",
      startFen: "4k3/8/r7/3KP3/8/8/8/7R b - - 0 1",
      lines: [
        {
          id: "main",
          title: "Rook on the 6th, then checks from behind",
          moves: [
            {
              move: "Rb6",
              text: "Keep the rook on the 6th rank. It stops the white king from reaching d6, e6 or f6.",
              squares: "h6:key",
              alternatives: [{ move: "Kf7", note: "Kf7 also holds." }],
            },
            { move: "Rh7", text: "White's rook takes the 7th rank." },
            {
              move: "Ra6",
              text: "Just wait on the 6th rank. White has no way forward without pushing the pawn.",
            },
            {
              move: "e6",
              text: "White pushes. Now the pawn stands on the 6th, and the white king has no shelter in front of it.",
            },
            {
              move: "Ra1",
              text: "Now go behind. Your rook checks from far away, and the white king cannot hide from it.",
              squares: "a8:key",
            },
            { move: "Kd6", text: "White's king comes forward." },
            {
              move: "Rd1+",
              text: "Check from behind.",
            },
            { move: "Ke5", text: "The king steps back." },
            {
              move: "Re1+",
              text: "Keep checking. The king can never escape the checks, so it is a draw.",
            },
          ],
        },
      ],
      takeaways: [
        "Philidor: keep your king in front of the pawn and your rook on the 6th rank.",
        "When the pawn reaches the 6th rank, send the rook back and check from behind.",
        "Checks from far away are hard to escape.",
      ],
    },
  ],
};

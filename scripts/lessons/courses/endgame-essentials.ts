import type { CourseSource } from "../../../src/lib/lessons/build";

export const endgameEssentials: CourseSource = {
  id: "endgame-essentials",
  title: "Key endgame ideas",
  summary:
    "Pawn endgames are decided by king placement. Learn the key squares, the squares your king must reach to promote a pawn by force.",
  group: "endgames",
  level: "beginner",
  order: 2,
  lessons: [
    {
      slug: "key-squares",
      title: "Key squares: where the king must go",
      goal: "Learn the key squares in a king and pawn endgame. For a pawn on the 4th rank they are the three squares two ranks in front of it. If your king reaches one, the pawn promotes, whoever moves first.",
      side: "white",
      startFen: "8/3k4/8/2K5/3P4/8/8/8 w - - 0 1",
      lines: [
        {
          id: "main",
          title: "Take the key square e6",
          moves: [
            {
              move: "Kd5",
              text: "Do not push the pawn. Walk the king in front of it toward the key squares c6, d6 and e6. From d5 it can reach both c6 and e6.",
              arrows: "d5c6 d5e6",
              squares: "c6:key d6:key e6:key",
              mistakes: [
                {
                  move: "d5",
                  why: "Pushing the pawn too early lets the black king stand in front of it and gives a draw.",
                  refutation: "Kc7 d6+ Kd7 Kd5 Kd8",
                },
                {
                  move: "Kb5",
                  why: "The king goes the wrong way, away from the key squares. Black's king holds the draw.",
                  refutation: "Kd6 Kc4 Kc6",
                },
              ],
            },
            { move: "Kc7", text: "Black's king heads to the other side." },
            {
              move: "Ke6",
              text: "The king reaches a key square. From here it escorts the pawn: with the king on the key squares the pawn always promotes.",
              arrows: "d5e6:best",
              squares: "e6:good d6:key",
            },
            {
              move: "Kb6",
              text: "The black king cannot stop the plan from here.",
            },
            {
              move: "Kd7",
              text: "The king steps ahead of the pawn, to the 7th rank. Now the pawn can advance with its king in front.",
              squares: "d7:good",
            },
            { move: "Kb7", text: "Black waits." },
            {
              move: "d5",
              text: "Now the pawn can go: the king stays ahead of it and protects the squares in front. The pawn marches to d8.",
              arrows: "d4d5:best",
            },
          ],
        },
      ],
      takeaways: [
        "Key squares for a pawn on the 4th rank: the three squares two ranks in front of it.",
        "Bring the king to a key square before you push the pawn.",
        "Pushing the pawn first lets the defending king block it and draw.",
      ],
    },
  ],
};

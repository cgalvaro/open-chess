# Repertoire

`/repertoire?side=white|black&view=build|train&moves=e4,c5&practice=1`. The address holds the side, the view and the line on the board. Pure logic is in `src/lib/repertoire`, the interface in `src/sections/repertoire`.

## Records

- Collection `repertoire`: one mutable record per move, latest wins. The id is `side:positionKey:uci`, so two devices that add the same move write the same record, and a position reached by two move orders is one position. Data: `{ v, side, key, uci, addedAt, mainAt?, note? }`.
- The owner's move at a position is the one with the latest `mainAt`. Any other own moves there are set aside: kept with their lines, not trained, and one press makes them the main move again.
- Removing a move also removes what only it leads to. Positions another move order still reaches stay. `applyChange` returns the inverse change, which is the undo.

## Training cards

Cards are in `srsCards` with `kind: "repertoire"` and the id `repertoire:<move id>`, not on the move record. Training on one device and editing on another then never overwrite each other, and a move that is removed and added again keeps its schedule. A card is written with the first graded answer; a move without a card is new.

- Intervals in days: 1, 3, 7, 16, 35, 75, 150. A miss is due tomorrow and halves the box. A right answer before the due date does not advance it; a miss still counts.
- A new move is shown first and asked later from memory. A miss shows the move, asks for it on the board, and asks again later in the session.
- Every session starts at the first move. Where the opponent has a choice, only replies that lead to an open question are played, each as often as masters play it.
- Each graded answer is stored at once and marks the day in `activity` with kind `repertoire`.

## Coverage, gaps and map

Coverage after move M is the probability that the owner still had an answer on each of the first M moves, with the opponent choosing replies at the frequencies of the bundled master games. Replies outside those games are not counted. Where the master games run out while the line is still in the repertoire, it counts as covered and the page says how much that is.

A gap is a reply (or a position) without an answer; the list is ordered by the probability of meeting it. The map draws the same numbers: one row per move, the width of a cell is its probability. Branches too narrow to draw are joined.

## In your games

Each saved game is compared with the current repertoire. The departure is where the game left it for good, so a different move order that comes back is not one. Games count when the owner's name is known.

## PGN

Import reads several games and variations into one side, up to move 20, and comments become notes. Where a file gives the owner two moves, the first is the main move. Nothing is ever removed by an import. Export writes one game with variations.

## Starters

The openings are chosen by hand in `tools/recipes.ts`; every other move is the most played one in the explorer data. Regenerate from the repository root with `npx tsx src/lib/repertoire/tools/makeStarters.ts`. `starters.test.ts` checks that every line is legal and backed by the data.

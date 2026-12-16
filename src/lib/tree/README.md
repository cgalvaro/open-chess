# Move tree (`src/lib/tree`)

A variation tree for the analysis board, with PGN import and export that keep variations, comments and NAGs. Pure TypeScript, no UI, no React. chess.js is used only to check legality and compute FENs and SAN.

Import everything from `@/lib/tree`.

## Data model

- `GameTree`: `{ headers, root, result }`. `headers` is a plain record in insertion order. `result` is `"1-0" | "0-1" | "1/2-1/2" | "*"` and is written as the `Result` header on export.
- `TreeNode`:
  - `id`: the path of UCI moves from the root, for example `"/e2e4/e7e5"`. The root id is `ROOT_ID` (`"/"`), never an empty string.
  - `ply`: half-moves since the standard game start, taken from the FEN counters. The root of a normal game is 0, 1. e4 is 1. Odd plies are white moves, the move number is `Math.ceil(ply / 2)`.
  - `fen`: position after the move (the starting position on the root).
  - `move`: `{ san, uci, from, to, promotion? }`, absent on the root.
  - `comment`: text after the move. On the root, the comment before the first move.
  - `startingComment`: text before the first move of a variation, as in `( {Better is} 12... Nf6 )`.
  - `nags`: numbers, for example 1 for `!`, 4 for `??`, 14 for `+=`.
  - `children`: the first child is the main continuation, the others are variations in order.

Rules worth knowing:

- Ids are stable. Promoting, reordering or deleting siblings never changes the id of a surviving node, so a cursor stored as an id stays valid unless its own subtree is deleted.
- A node never has two children with the same move. Playing an existing move navigates to it.
- Transpositions are not merged: the same FEN reached by two move orders gives two nodes.
- Every update returns a new `GameTree` and copies only the nodes on the path from the root to the change. Untouched subtrees keep their object identity, and an operation that changes nothing returns the very same tree object. This is what jotai and the React Compiler need. Never mutate nodes.
- Chess960 and null moves are not supported.

## API

### Build and edit

```ts
import { createTree, playMove, addLine, ROOT_ID } from "@/lib/tree";

let tree = createTree(); // or createTree(fen, headers)
let cursor = ROOT_ID;

// SAN, UCI or { from, to, promotion } are all accepted.
({ tree, nodeId: cursor } = playMove(tree, cursor, "e4"));
({ tree, nodeId: cursor } = playMove(tree, cursor, { from: "e7", to: "e5" }));

// An engine PV in UCI, added from the current node. Existing moves are
// followed, the rest becomes a new variation. Validated before any change.
const { tree: withLine, nodeId: lineEnd } = addLine(tree, cursor, [
  "g1f3",
  "b8c6",
  "f1b5",
]);
```

- `playMove(tree, nodeId, move): { tree, nodeId }`
- `addLine(tree, nodeId, moves): { tree, nodeId }` (nodeId is the last move of the line)
- `promoteVariation(tree, id)`: one step up, at the deepest branch point on the path. No-op on the main line.
- `makeMainLine(tree, id)`: every branch on the path becomes the first child.
- `deleteNode(tree, id)`: removes the node and its subtree. Throws on the root. Use `cursorAfterDelete(cursorId, deletedId)` to fix the cursor.
- `deleteChildren(tree, id)`: removes everything after a node.
- `setComment`, `setStartingComment` (empty string clears), `setNags`, `setMoveAssessment(tree, id, nag | undefined)` (replaces only !, ?, !!, ??, !?, ?!).
- `setHeader(tree, key, value | undefined)`, `setResult(tree, result)`.
- Lower level: `getNode`, `requireNode`, `updateNode(tree, id, fn)`, `childId`, `parentIdOf`, `isSameOrDescendant`, `applyMove(fen, move)`.

### Navigate

All take the tree and a node id and return an id or `undefined` when there is nowhere to go.

- `previousId` (parent), `nextId` (main continuation), `firstId()` (root), `lastId` (end of the current line), `mainLineEndId(tree)`.
- `nextSiblingId`, `previousSiblingId`: switch between alternatives to the same move.

### Lines

- `getPath(tree, id)`: nodes from the root to the node.
- `getLineMoves`, `getLineFens`: moves and FENs of that path.
- `getMainLine`, `getMainLineMoves`, `getMainLineFens`: the same for the main line.
- `isOnMainLine`, `mainLineIndex(tree, id)` (index into `getMainLineFens`, also into `GameEval.positions`), `mainLineIdAt(tree, index)`.
- `walkTree`, `countMoves`.

### Move list render model

```ts
const { rootComment, rows } = buildMoveList(tree);
// rows: [{ key, depth, parentId, isVariationStart, moves: MoveToken[] }]
```

Rows are emitted in PGN order. A variation to a move is a row at `depth + 1` right after the row holding that move, then the parent line continues in a new row. Each `MoveToken` has `nodeId`, `san`, `ply`, `moveNumber`, `isWhite`, `numberLabel` (`"12."`, `"12..."` or undefined when no number is needed), `nags`, `comment`, `startingComment`, `isMainLine`. Use `nagToGlyph(nag)` for display. For `1. e4 e5 (1... c5 2. Nf3) 2. Nf3` the rows are:

```
1. e4 e5            depth 0
  1... c5 2. Nf3    depth 1
2. Nf3              depth 0
```

### PGN

```ts
const tree = parsePgn(text); // first game only
const text = writePgn(tree); // { maxWidth, headers, comments, variations }
const games = splitPgnGames(bigText); // one string per game
```

The parser reads headers (with escaped quotes), `{}` and `;` comments, `%` escape lines, NAGs as `$n`, suffixes (`!`, `?`, `!!`, `??`, `!?`, `?!`) and text glyphs (`=`, `+=`, `=+`, `+/-`, `-/+`, `+-`, `-+`), nested variations, move numbers with or without dots or spaces (or none at all), `0-0` castling, results, and a custom start through the `FEN` header. Lichess `[%eval]` and `[%clk]` commands stay in the comment text verbatim. A variation that repeats an existing move is merged into that move. Errors are `PgnParseError` with a character `offset`.

The writer produces standard PGN: the Seven Tag Roster headers that are present come first (Result is always written when there are headers), `SetUp` and `FEN` when the start is not the standard position, suffixes for NAGs 1 to 6 and `$n` for the rest, lines wrapped at 80 characters (a long comment is never split). chess.js reads the output (main line, headers, comments). A `}` inside a comment is dropped. A `startingComment` on a node that is no longer a variation start (after a promotion) is written before the move and reads back as part of the previous move's comment.

Round trip is tested: `parsePgn(writePgn(parsePgn(x)))` equals `parsePgn(x)` on every fixture in `fixtures/` and on generated trees.

### chess.js interop

- `treeFromChess(chess)`: main line, headers, starting position and comments from a chess.js game.
- `chessAtNode(tree, id)`: a chess.js game at the node with the full history from the root, the tree headers and the comments on the path. `history()`, `pgn()`, `isCheckmate()` all work.
- `chessForMainLine(tree)`: the same at the end of the main line (what `gameAtom` holds today).
- `getEvaluateParams(tree, id?)`: `{ fens, uciMoves }` for the main line (default) or the path to a node. Same output as `getEvaluateGameParams(chessForMainLine(tree))` from `src/lib/chess.ts`, and it also works for a game with no moves.

### Errors

All extend `TreeError`: `IllegalMoveError` (`fen`, `move`), `NodeNotFoundError` (`nodeId`), `InvalidFenError` (`fen`), `PgnParseError` (`offset`).

### Cost

On a synthetic 3,400-move tree (22 KB PGN, 449 rows) measured in vitest on the dev container: parse about 230 ms (chess.js SAN parsing dominates, about 65 µs per move), write about 5 ms, `buildMoveList` about 10 ms, `playMove` at ply 200 about 0.2 ms. A normal annotated game parses in a few milliseconds.

### Adapters (`adapters.ts`)

Glue for code that still speaks chess.js or URLs:

- `loadTree(pgn)`: `parsePgn`, falling back to chess.js for odd inputs it accepts (main line and comments). Old saved games load either way.
- `applyChessToTree(tree, chess)`: what writing a chess.js game to the board means. Same start: follow or add moves from the root, cursor on the last one. Another start: replace the tree.
- `mainLineKey(tree)` and `reviewStillValid({ rootFen, key }, tree)`: a review stays valid while the main line still begins with the reviewed line.
- `linePgn(tree, id)`: one line (start to node, then its main continuation) as PGN without variations.
- `treeFromLink({ fen, pgn, moves, ply })`: a position or line passed in the address (`/analysis?pgn=`, `?fen=`, `?moves=e4,c6`, optional `?ply=`).
- `neighbourLineId(tree, id, -1 | 1)`: the up and down keys. The nearest alternative in that direction at the branch point of the current line, then at the branches above it.

## Integration plan for `src/sections/analysis`

Done (December 2026): `states.ts` holds `treeAtom` and `cursorAtom`, `gameAtom` and `boardAtom` are derived views, the move list is `src/sections/analysis/moveTree`, and saving writes `writePgn(tree)`. Kept below for the reasoning.

The goal is to replace `gameAtom` plus `boardAtom` with one tree and one cursor, while keeping the shared `Board` component and the review pipeline unchanged in a first pass.

1. State (`states.ts`):
   - Add `treeAtom = atom<GameTree>(createTree())` and `cursorAtom = atom<NodeId>(ROOT_ID)`.
   - Add `currentNodeAtom = atom((get) => getNode(get(treeAtom), get(cursorAtom)) ?? get(treeAtom).root)`.
   - Replace `gameAtom` by a read-only derived atom `atom((get) => chessForMainLine(get(treeAtom)))` so the review, the graph, saving and "copy PGN" keep working on the main line without changes. Later move them to the tree directly.
   - Replace `boardAtom` by a writable derived atom:
     - read: `chessAtNode(get(treeAtom), get(cursorAtom))`
     - write(newChess): if the new game's starting FEN equals the tree root FEN, take `newChess.history({ verbose: true })` as UCI moves, run `addLine(tree, ROOT_ID, uciMoves)`, set `treeAtom` to the result and `cursorAtom` to the returned id. Otherwise (a new game was loaded) set `treeAtom` to `treeFromChess(newChess)` and the cursor to `mainLineEndId` or `ROOT_ID`.
     - This keeps `Board` (`PrimitiveAtom<Chess>`) and `useChessActions` working: playing a move adds or follows a child, `undoMove` and `resetToStartingPosition` become cursor moves because `addLine` only follows existing children for a prefix. Type it as `WritableAtom<Chess, [Chess], void>` or cast where `PrimitiveAtom<Chess>` is required.
     - Later, switch `Board` to take a FEN and an `onMove` that calls `playMove` directly, and drop the derived Chess.
2. Loading (`panelHeader/loadGame.tsx`, `hooks/useGameData.ts`, the `gameId`, `lichessGameId` and `postMessage` paths): call `parsePgn(pgn)` instead of `getGameFromPgn`, set `treeAtom`, set the cursor to `ROOT_ID` (today the board starts at the initial position). Catch `PgnParseError` and fall back to chess.js `loadPgn` plus `treeFromChess` for odd inputs chess.js accepts.
3. Navigation (`panelToolbar/useBoardNavigation.ts`): `first` sets `ROOT_ID`, `prev` sets `previousId`, `next` sets `nextId`, `last` sets `lastId(tree, cursor)` (end of the current line, so it no longer discards a variation; use `mainLineEndId` if the button means "end of game"). `canPrev`, `canNext`, `canLast` are just "the result is defined and different from the cursor". Add up and down arrows for `previousSiblingId` and `nextSiblingId`.
4. Move list (`panelBody/classificationTab/movesPanel`): render `buildMoveList(tree).rows`, indent by `row.depth`, highlight the token whose `nodeId === cursor`, set the cursor on click. Classification icons: for main line tokens use `gameEval.positions[token.ply - tree.root.ply]` (that is `mainLineIndex`); variation tokens have none until per-node evals exist. Context menu actions: `promoteVariation`, `makeMainLine`, `deleteNode` (then `cursorAfterDelete`), comment and NAG editing.
5. Engine lines (`analysisTab/engineLines/lineEvaluation.tsx`): replace `addMoves(line.pv.slice(0, i + 1))` on `boardAtom` with `addLine(tree, cursor, line.pv.slice(0, i + 1))`, then set both atoms. Engine PVs are UCI, which `addLine` accepts as is.
6. Current position (`hooks/useCurrentPosition.ts`): replace the "board history is a prefix of game history" test with `mainLineIndex(tree, cursor)`. When defined, read `gameEval.positions[index]` and `[index - 1]` as today. When undefined (a variation), use `savedEvalsAtom[node.fen]` or evaluate live, and classify the last move from the parent node's FEN and the node's FEN. `lastMove` comes from `currentNode.move`; the opening lookup walks `getPath(tree, cursor)` backwards using `node.fen`.
7. Game review (`panelHeader/analyzeButton.tsx`, `review/*`, `graphTab`): feed `getEvaluateParams(tree)` to `evaluateGame` instead of `getEvaluateGameParams(game)`. `GameEval.positions[i]` stays indexed by main line position. `useJumpToClassification` maps an index back to a node with `mainLineIdAt(tree, i)`. The review of a variation can reuse the same call with `getEvaluateParams(tree, nodeId)`.
8. Saving (`panelToolbar/saveButton.tsx`, storage): store `writePgn(tree)` as the game PGN so variations, comments and NAGs persist. Existing readers that use chess.js still read the main line. `formatGameToDatabase` can keep taking `chessForMainLine(tree)` for headers and metadata.
9. Promoting a variation changes the main line, so it invalidates `gameEvalAtom` (indices shift). Either clear it or re-key it by FEN (`savedEvalsAtom` already is), as AUDIT section 5 item 4 suggests.
10. Remove `boardAtom`, `gameAtom` and the replay helpers once every consumer reads the tree.

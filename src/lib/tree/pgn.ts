import { Chess } from "chess.js";
import { IllegalMoveError, InvalidFenError, PgnParseError } from "./errors";
import { nagToSuffix, SUFFIX_TO_NAG } from "./nag";
import {
  applyMove,
  isWhitePly,
  moveNumberOfPly,
  normalizeFen,
  STARTING_FEN,
} from "./position";
import { createRootNode, isGameResult, makeNode } from "./tree";
import { GameResult, GameTree, TreeNode } from "./types";

// Lexer

type Token =
  | { type: "header"; key: string; value: string; offset: number }
  | { type: "comment"; text: string; offset: number }
  | { type: "open"; offset: number }
  | { type: "close"; offset: number }
  | { type: "nag"; value: number; offset: number }
  | { type: "move"; san: string; offset: number }
  | { type: "result"; value: GameResult; offset: number };

const HEADER_RE = /\[\s*([A-Za-z0-9_]+)\s*"((?:[^"\\]|\\.)*)"\s*\]/y;
const RESULT_RE = /(1-0|0-1|1\/2-1\/2|\*)(?=[\s()[\]{};]|$)/y;
const MOVE_NUMBER_RE = /\d+\s*\.+/y;
const DOTS_RE = /\.+/y;
const SYMBOL_RE = /[A-Za-z0-9_+#=:-]+/y;
const SUFFIX_RE = /[!?]+/y;
const NAG_RE = /\$(\d+)/y;
// Evaluation symbols some editors write as text instead of $n.
const GLYPH_RE = /(\+\/-|-\/\+|\+=|=\+|\+-|-\+|=)(?=[\s()[\]{};]|$)/y;
const GLYPH_TO_NAG: Readonly<Record<string, number>> = {
  "=": 10,
  "+=": 14,
  "=+": 15,
  "+/-": 16,
  "-/+": 17,
  "+-": 18,
  "-+": 19,
};

const matchAt = (
  re: RegExp,
  text: string,
  i: number
): RegExpExecArray | null => {
  re.lastIndex = i;
  return re.exec(text);
};

const NULL_MOVES = new Set(["--", "Z0", "z0", "null", "0000", "@@@@"]);

const tokenize = (text: string): Token[] => {
  const tokens: Token[] = [];
  let i = 0;
  const n = text.length;

  while (i < n) {
    const c = text[i];

    if (/\s/.test(c)) {
      i += 1;
      continue;
    }

    // Escape line: "%" in the first column.
    if (c === "%" && (i === 0 || text[i - 1] === "\n")) {
      const end = text.indexOf("\n", i);
      i = end < 0 ? n : end + 1;
      continue;
    }

    if (c === ";") {
      const end = text.indexOf("\n", i);
      const stop = end < 0 ? n : end;
      tokens.push({
        type: "comment",
        text: text.slice(i + 1, stop),
        offset: i,
      });
      i = stop;
      continue;
    }

    if (c === "{") {
      const end = text.indexOf("}", i + 1);
      if (end < 0) throw new PgnParseError("Unterminated comment", i);
      tokens.push({ type: "comment", text: text.slice(i + 1, end), offset: i });
      i = end + 1;
      continue;
    }

    if (c === "[") {
      const m = matchAt(HEADER_RE, text, i);
      if (!m) throw new PgnParseError("Malformed header", i);
      const value = m[2].replace(/\\(["\\])/g, "$1");
      tokens.push({ type: "header", key: m[1], value, offset: i });
      i += m[0].length;
      continue;
    }

    if (c === "(") {
      tokens.push({ type: "open", offset: i });
      i += 1;
      continue;
    }

    if (c === ")") {
      tokens.push({ type: "close", offset: i });
      i += 1;
      continue;
    }

    if (c === "$") {
      const m = matchAt(NAG_RE, text, i);
      if (!m) throw new PgnParseError("Malformed NAG", i);
      tokens.push({ type: "nag", value: parseInt(m[1], 10), offset: i });
      i += m[0].length;
      continue;
    }

    const result = matchAt(RESULT_RE, text, i);
    if (result) {
      tokens.push({
        type: "result",
        value: result[1] as GameResult,
        offset: i,
      });
      i += result[0].length;
      continue;
    }

    const number = matchAt(MOVE_NUMBER_RE, text, i);
    if (number) {
      i += number[0].length;
      continue;
    }

    const dots = matchAt(DOTS_RE, text, i);
    if (dots) {
      i += dots[0].length;
      continue;
    }

    const glyph = matchAt(GLYPH_RE, text, i);
    if (glyph) {
      tokens.push({ type: "nag", value: GLYPH_TO_NAG[glyph[1]], offset: i });
      i += glyph[0].length;
      continue;
    }

    const suffixOnly = matchAt(SUFFIX_RE, text, i);
    if (suffixOnly) {
      const nag = SUFFIX_TO_NAG[suffixOnly[0]];
      if (nag) tokens.push({ type: "nag", value: nag, offset: i });
      i += suffixOnly[0].length;
      continue;
    }

    const symbol = matchAt(SYMBOL_RE, text, i);
    if (symbol) {
      const offset = i;
      i += symbol[0].length;
      tokens.push({ type: "move", san: symbol[0], offset });
      const suffix = matchAt(SUFFIX_RE, text, i);
      if (suffix) {
        const nag = SUFFIX_TO_NAG[suffix[0]];
        if (nag) tokens.push({ type: "nag", value: nag, offset: i });
        i += suffix[0].length;
      }
      continue;
    }

    throw new PgnParseError(`Unexpected character "${c}"`, i);
  }

  return tokens;
};

// Parser

type MutableNode = {
  -readonly [K in keyof TreeNode]: K extends "children"
    ? MutableNode[]
    : K extends "nags"
      ? number[]
      : TreeNode[K];
};

const appendText = (current: string | undefined, text: string): string =>
  current ? `${current} ${text}` : text;

const normalizeSan = (san: string): string =>
  san.replace(/^0-0-0/, "O-O-O").replace(/^0-0/, "O-O");

/**
 * Parses the first game of a PGN text into a move tree, keeping variations,
 * comments and NAGs. Move numbers are optional and ignored. A variation that
 * repeats an existing move is merged into that move's subtree.
 * Throws PgnParseError on malformed input or an illegal move.
 */
export const parsePgn = (pgn: string): GameTree => {
  const tokens = tokenize(
    // Files written on Windows end their lines with \r\n.
    pgn.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
  );
  const headers: Record<string, string> = {};
  let pos = 0;

  while (pos < tokens.length) {
    const token = tokens[pos];
    if (token.type !== "header") break;
    headers[token.key] = token.value;
    pos += 1;
  }

  const variant = headers.Variant?.toLowerCase();
  if (variant && variant !== "standard" && variant !== "from position") {
    throw new PgnParseError(`Unsupported variant "${headers.Variant}"`, 0);
  }

  let rootFen = STARTING_FEN;
  if (headers.FEN) {
    try {
      rootFen = normalizeFen(headers.FEN);
    } catch (error) {
      if (error instanceof InvalidFenError) {
        throw new PgnParseError(`Invalid FEN header "${headers.FEN}"`, 0);
      }
      throw error;
    }
    headers.FEN = rootFen;
  }

  const root = createRootNode(rootFen) as MutableNode;
  const parents = new Map<MutableNode, MutableNode>();
  let result: GameResult | undefined;

  // `cursor` is the node the next move is played from.
  let cursor: MutableNode = root;
  // True right after "(" until the first move of the variation.
  let variationStart = false;
  let pendingStartComment: string | undefined;
  const stack: MutableNode[] = [];
  const board = new Chess(rootFen);

  for (; pos < tokens.length; pos += 1) {
    const token = tokens[pos];

    if (token.type === "header") break; // Next game.

    if (token.type === "result") {
      if (stack.length === 0) {
        result = token.value;
        break;
      }
      continue;
    }

    if (token.type === "comment") {
      const text = token.text.trim();
      if (!text) continue;
      if (variationStart) {
        pendingStartComment = appendText(pendingStartComment, text);
      } else {
        cursor.comment = appendText(cursor.comment, text);
      }
      continue;
    }

    if (token.type === "nag") {
      if (
        cursor !== root &&
        !variationStart &&
        !cursor.nags.includes(token.value)
      ) {
        cursor.nags.push(token.value);
      }
      continue;
    }

    if (token.type === "open") {
      const parent = parents.get(cursor);
      if (!parent || variationStart) {
        throw new PgnParseError(
          "Variation without a move to replace",
          token.offset
        );
      }
      stack.push(cursor);
      cursor = parent;
      variationStart = true;
      pendingStartComment = undefined;
      continue;
    }

    if (token.type === "close") {
      const back = stack.pop();
      if (!back) throw new PgnParseError('Unmatched ")"', token.offset);
      cursor = back;
      variationStart = false;
      pendingStartComment = undefined;
      continue;
    }

    // Move
    if (NULL_MOVES.has(token.san)) {
      throw new PgnParseError("Null moves are not supported", token.offset);
    }
    let step: ReturnType<typeof applyMove>;
    try {
      step = applyMove(cursor.fen, normalizeSan(token.san), board);
    } catch (error) {
      if (error instanceof IllegalMoveError) {
        throw new PgnParseError(
          `Illegal move "${token.san}" in position ${cursor.fen}`,
          token.offset
        );
      }
      throw error;
    }

    let child = cursor.children.find((c) => c.move?.uci === step.move.uci);
    if (!child) {
      child = makeNode(cursor as TreeNode, step.move, step.fen) as MutableNode;
      child.nags = [];
      child.children = [];
      cursor.children.push(child);
      parents.set(child, cursor);
    }
    if (variationStart && pendingStartComment) {
      child.startingComment = appendText(
        child.startingComment,
        pendingStartComment
      );
    }
    variationStart = false;
    pendingStartComment = undefined;
    cursor = child;
  }

  const headerResult = headers.Result;
  const finalResult: GameResult =
    result ?? (headerResult && isGameResult(headerResult) ? headerResult : "*");
  if (headers.Result !== undefined) headers.Result = finalResult;

  return { headers, root: root as TreeNode, result: finalResult };
};

/**
 * Splits a text holding several PGN games into one string per game.
 * A game starts at a header line that follows movetext.
 */
export const splitPgnGames = (text: string): string[] => {
  const games: string[] = [];
  let current: string[] = [];
  let inMoves = false;
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("[") && inMoves) {
      games.push(current.join("\n").trim());
      current = [];
      inMoves = false;
    }
    if (trimmed && !trimmed.startsWith("[")) inMoves = true;
    current.push(line);
  }
  const last = current.join("\n").trim();
  if (last) games.push(last);
  return games;
};

// Serializer

export interface PgnWriteOptions {
  /** Wrap movetext at this width. 0 disables wrapping. Default 80. */
  maxWidth?: number;
  /** Write the header section. Default true. */
  headers?: boolean;
  /** Write comments. Default true. */
  comments?: boolean;
  /** Write variations. Default true. With false only the main line is written. */
  variations?: boolean;
}

const ROSTER = ["Event", "Site", "Date", "Round", "White", "Black", "Result"];

const escapeHeader = (value: string): string =>
  value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

/** Comments cannot contain "}". It is dropped. */
const commentToken = (text: string): string =>
  `{ ${text.replace(/}/g, "").trim()} }`;

const writeHeaders = (tree: GameTree): string[] => {
  const headers: Record<string, string> = { ...tree.headers };
  if (Object.keys(headers).length > 0 || tree.result !== "*") {
    headers.Result = tree.result;
  }
  if (tree.root.fen !== STARTING_FEN) {
    headers.SetUp = "1";
    headers.FEN = tree.root.fen;
  }
  const keys = [
    ...ROSTER.filter((key) => key in headers),
    ...Object.keys(headers).filter((key) => !ROSTER.includes(key)),
  ];
  return keys.map((key) => `[${key} "${escapeHeader(headers[key])}"]`);
};

const moveText = (node: TreeNode, forceNumber: boolean): string => {
  const move = node.move;
  if (!move) return "";
  const number = moveNumberOfPly(node.ply);
  let prefix = "";
  if (isWhitePly(node.ply)) prefix = `${number}. `;
  else if (forceNumber) prefix = `${number}... `;
  let suffix = "";
  const nags = [...node.nags];
  const first = nags[0] !== undefined ? nagToSuffix(nags[0]) : undefined;
  if (first) {
    suffix = first;
    nags.shift();
  }
  return [prefix + move.san + suffix, ...nags.map((nag) => `$${nag}`)].join(
    " "
  );
};

const writeMovetext = (
  tree: GameTree,
  options: Required<PgnWriteOptions>
): string[] => {
  const out: string[] = [];

  // Writes one move and returns true when the next move needs its number.
  const writeMove = (node: TreeNode, forceNumber: boolean): boolean => {
    if (options.comments && node.startingComment) {
      out.push(commentToken(node.startingComment));
      forceNumber = true;
    }
    out.push(moveText(node, forceNumber));
    if (options.comments && node.comment) {
      out.push(commentToken(node.comment));
      return true;
    }
    return false;
  };

  // Writes the continuation of `parent`: its main child, the variations to
  // that child, then onwards along first children.
  const writeContinuation = (parent: TreeNode, forceNumber: boolean) => {
    let node = parent;
    let force = forceNumber;
    while (node.children.length > 0) {
      const [main, ...alternatives] = node.children;
      force = writeMove(main, force);
      if (options.variations) {
        for (const alternative of alternatives) {
          out.push("(");
          const next = writeMove(alternative, true);
          writeContinuation(alternative, next);
          out.push(")");
          force = true;
        }
      }
      node = main;
    }
  };

  if (options.comments && tree.root.comment) {
    out.push(commentToken(tree.root.comment));
  }
  writeContinuation(tree.root, true);
  out.push(tree.result);
  return out;
};

const wrap = (tokens: string[], maxWidth: number): string => {
  // Join "(" and ")" to their neighbours, then wrap on spaces between tokens.
  const words: string[] = [];
  for (const token of tokens) {
    const previous = words[words.length - 1];
    if (previous !== undefined && previous.endsWith("(")) {
      words[words.length - 1] = previous + token;
    } else if (token === ")" && previous !== undefined) {
      words[words.length - 1] = previous + token;
    } else {
      words.push(token);
    }
  }
  if (maxWidth <= 0) return words.join(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && line.length + 1 + word.length > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.join("\n");
};

/**
 * Writes a tree as standard PGN: headers, then the movetext with comments
 * in braces, NAGs (1 to 6 as suffixes, others as $n) and variations in
 * parentheses, ending with the result. Lichess reads all of it; chess.js
 * reads the main line, headers and comments.
 */
export const writePgn = (
  tree: GameTree,
  options: PgnWriteOptions = {}
): string => {
  const opts: Required<PgnWriteOptions> = {
    maxWidth: options.maxWidth ?? 80,
    headers: options.headers ?? true,
    comments: options.comments ?? true,
    variations: options.variations ?? true,
  };
  const movetext = wrap(writeMovetext(tree, opts), opts.maxWidth);
  const headerLines = opts.headers ? writeHeaders(tree) : [];
  return headerLines.length > 0
    ? `${headerLines.join("\n")}\n\n${movetext}\n`
    : `${movetext}\n`;
};

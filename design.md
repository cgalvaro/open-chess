# Design: Open Chess

The one description of the interface. Every screen reads it first. Change it on purpose: this file is the rule, and the token test guards the parts that can be measured.

## Voice

A good chess book, laid open on a table in a tournament hall. The materials are the game's own: boxwood and ebony pieces, green cloth, cream paper, the roman type of old tournament bulletins. The page is quiet and wide; the board and the pieces are what you look at.

Principles:

1. The page is paper, not a stack of boxes. Content sits straight on it and is grouped by space. A frame is the exception, and it needs a reason.
2. One left edge. Titles, text, rows and controls of a column start on the same line. Nothing is indented by a padding that belongs to an invisible box.
3. The board is the picture. Where a card would hold an icon, show the position.
4. One photograph opens a place. Real pieces, real light, edge to edge, and the one action of the screen on it.
5. Movement explains. A thing moves because it came from somewhere, went somewhere or changed; never to decorate.
6. A sentence before a number, and never an invented number.

## Tokens

`src/theme/tokens.ts` is the source. `src/theme/cssVars.ts` writes it as the one token block: `:root` is light (the default mode, also with scripting off) and `[data-theme="dark"]` carries the derived dark values. The MUI theme (`src/theme/muiTheme.ts`) maps onto the same values. Never write a colour or a font family anywhere else; derived shades use `color-mix()` on token variables.

Colour roles (`--color-*`):

- `paper`, `paper-2`, `paper-3`: the page and two steps into it (row hover, then pressed rows, tracks and tags). A cool, almost neutral paper, never beige.
- `surface`: menus, dialogs, fields and the few framed cards. `inset`: wells.
- `ink`, `ink-2`, `muted`: headings, body, secondary text.
- `rule`, `rule-2`: field edges and frames, then the faint line between rows.
- `accent` with `accent-ink`, `accent-soft`, `accent-soft-ink`: the deep chess green. The main action on paper, the current selection, links.
- `error`, `error-soft`, `error-soft-ink`, `on-solid`, `success`, `warning`, `scrim`, `eval-white`, `eval-black`.
- `wood`, `wood-ink`, `room`: the room the photographs are taken in. In light it is a bright room whose ground is the paper itself and whose action is the green; in dark it is a dark room and the action is boxwood. Never a dark photograph on the light page.
- `baize`: the sidebar. Pale green cloth in light, deep green in dark; its words use the roles of the mode.

`tokens.test.ts` guards contrast (ink at least 12, muted and the green at least 4.5 on every paper step, wood on the room and its ink on wood at least 4.5), one hue for the accent across modes, near-neutral paper and ink, and quality glyphs on their fills.

Mode: with nothing stored the app is light. The "useDarkMode" key holds `true`, `false` or `"system"`, resolved by the init script before paint.

## Type

- **Old Standard** (`--font-display`): page titles, section titles and large figures, always at 400. Size makes it loud, not weight. Never under 20 px and never bold: small and bold it turns rough.
- **Libre Franklin** (`--font-body`): everything you read or press. Body 400, labels, row titles and buttons 600.
- **IBM Plex Mono** (`--font-outlier`): evaluations, clocks, ECO codes and code.
- Scale: 13, 15, 16, 20, 26, 36, 50, 66 px (`--text-xs` to `--text-4xl`). Reading sizes sit close together, titles jump.
- Sentence case, one colour per heading. Figures use tabular numerals.
- Text needs room. Never let a column squeeze a phrase to one or two words per line: shorten the words, move them under, or give them the width. "Not rated yet" is one line or it is somewhere else.

## Space, shape and frames

- Spacing `--space-3xs` 2 to `--space-4xl` 144 px. Regions part by `--region-gap`, groups inside a region by 12 to 24.
- Corners are almost square: 2 px for small marks, 3 for controls and cards, 4 for dialogs.
- Two levels only: the page, and what truly floats over it (menus, dialogs, sheets, the command palette), which has the one soft shadow (`--elev-overlay`). Nothing stands on a coloured edge.
- A vertical line may part a main column from a side column. No rule under a title, none beside it, none between regions.
- Reading pages cap at `--container` (1200 px); board workspaces take the width. Everything works from 390 px to a wide desktop.

## Photographs

`Scene` opens Home, Play, Puzzles, Learn, Coach, Repertoire and Games. The six pictures in `public/scenes` (start, opening, tactic, endgame, review, outpost), each rendered twice, by day (`-day`) and by night, are ours: turned pieces modelled and lit in `scripts/scenes`, a small path tracer that runs in the browser (how to run it is at the top of `render.js`). No stock photographs and no downloaded models.

- The picture runs from the sidebar to the window's edge and melts into `room`; the words stand on that plain ground, never on a piece. `FRAMING` in `Scene.tsx` says how far each picture moves and where it is clear.
- Words: at most one plain line above the title (`SceneContext`: the day, the course, what the numbers come from), the title, one short paragraph, one `wood` button and at most one quiet one. The title says what is true or what to do now, not the name of the page.
- One scene per screen, at the top. Never next to a board, never behind a table.
- On phones the picture is above and the words below, still on `room`.

## Recipes

### Region

`Section`: a title in the roman, an optional muted note or `TextLink` at the right end of the same baseline, then the content.

### Rows

`RowList` and `RowItem` for lists, `GameRow` for games, `DataTable` for columns, `GamesTable` for saved games.

- 64 px (compact 48), the text on the column's left edge. The hover wash bleeds 12 px past the text on both sides, so the text itself never moves in.
- A `rule-2` line between rows, none before the first or after the last.
- Titles 16 px at 600, the meta line under it at 15 px muted, one line where it fits.
- A row leads with something that helps recognition: a result, a piece, a small board. Not an icon in a tinted square.

### Card

For the few things that are an object of their own (a dialog's option, a bot, a saved position). `surface` with a 1 px `rule` frame, no shadow. Never a card in a card, never a page made of cards, never a card for a plain statistic: set the figure on the page.

### Results

`ResultBadge`: a flat square with "+", "=" or "−". Never colour alone.

### Sticky action bar

`StickyActionBar` holds a screen's main action. On phones it is fixed above the bottom tab bar, clear of the safe-area insets, on the page colour with a hairline above, and leaves a spacer so the last content is never hidden.

### Empty states

`EmptyState`, or a `Scene` when the whole page is empty: what will be here, and the one step that starts it.

## Movement

Durations and easings are tokens (`--dur-*`, `--ease-*`), the shared classes are in `src/theme/motion.css`, the helpers in `src/lib/motion`.

- Between pages: a view transition, short and with little travel (`viewTransition.ts`).
- Arriving: `.oc-rise` for the blocks of a page, a few tens of ms apart (`enterDelay`), `.oc-scene` for the photograph.
- Changing: `.oc-swap` for text that is replaced, `.oc-fill` for bars, `.oc-draw` for lines, `.oc-arrow` for arrows on a board.
- Answering: `.oc-pop` for a badge, `.oc-land` for a piece, `.oc-shake` for a wrong move.
- Only `transform`, `opacity`, `clip-path` and `stroke-dashoffset`. Never `transition: all`, never a loop, nothing that delays a control: every button works from the first frame.
- With `prefers-reduced-motion` things are simply there.

## Sound

`src/lib/soundSynth.ts` makes the sounds at run time: the short, dry tock of online chess, a light hard piece on a hollow board heard from close by, over in some fifty milliseconds. It is a crowd of unrelated resonances, never a few pure tones: those ring like a toy. A capture is sharper (two contacts almost together), castling is two tocks, check adds a brief high note, an illegal move is two muted taps. No room, no long tail. Each has four takes that differ by a hair. They are our own synthesis: never copy or sample another site's sound files. Volume and switch in Settings.

## Controls

- Buttons: 44 px (48 on touch), small 36 (44 on touch), hero 56; 16 px at 600. Flat fills, 3 px corners. A press moves the button 1 px.
- Primary (`contained`): green on paper, `color="wood"` on a photograph (green by day, boxwood by night). One per screen; a dialog counts as its own screen.
- Secondary (`outlined`): a frame and no fill. Destructive: the red fill, or red text on the secondary. Text buttons for the quiet third.
- `TextLink`: green at 600, underline on hover. Never an arrow glued to a label.
- Fields: label above, a frame, 42 px tall (46 on touch), focus is the green outline.
- Tabs: muted labels at 600, the selected one in ink over a 2 px indicator.
- Every control has hover, focus-visible (2 px ring), active and disabled; hit targets reach 44 px.

## Command palette

Ctrl K (Cmd K) or Search opens it anywhere: pages, actions, courses and lessons, puzzle themes, saved games. At rest it shows what to do, then recent games, then pages. Arrows move, Enter opens, Escape closes. On phones it fills the screen.

## Figurine notation

Every move shown to the owner goes through `MoveText` (one move) or `MoveSequence` (a line of moves):

- K, Q, R, B and N become a small piece of the moving side from `public/piece/<figurineSet>` (chessnut), through `assetPath`, sized to the text. Pawns have none. Castling, captures, check and mate marks stay text.
- The letter stays in the DOM, visually hidden, so copy and screen readers get plain SAN.
- In dark mode a black figurine gets a thin light halo (`--figurine-halo`) so its shape reads.
- The Settings switch "Move notation" (`notationStyleAtom`) swaps figurines for letters everywhere.
- Moves sit in the reading face. A move out of its line carries its number, with three dots for Black (`moveNumberLabel(ply, true)`).
- Engine lines use `EngineLine`: an `EvalChip` then the line; each line is its own row, the first move a button when it can be played.

## Chess rules

- The board is green and cream (`--sq-light`, `--sq-dark`), in the accent's hue family and quieter than a toy green. Other presets stay in Settings; an unknown stored preset falls back to green. In dark mode squares keep 86% of their colour mixed with the paper.
- Last move and selection are warm yellow tints; legal-move dots a dark translucent green; check a flat red tint. Arrows: best a deep green, idea orange, alternative blue, bad red.
- Pieces: chessnut (Apache-2.0), at 90% of the square. Only sets with a verified permissive licence stay in `public/piece` (see `THIRD_PARTY_NOTICES.md`). A stored set that no longer exists reads as chessnut.
- Player strips: the side's king on a small light-square tile (or the avatar), the name at 600 that gives way first on a narrow strip, the rating muted, the pieces taken and the material lead after the name, the clock on the right. The running clock is ink-filled and carries a clock glyph.
- Evaluation bar: White's share in `eval-white` over `eval-black`, a hairline at equality, the figure in mono on the leading side; on a mate it shows the result.
- Promotion: the four pieces float in one column on the promotion file over a scrim; queen first, Escape cancels.
- Move quality is state: a fill from `--q-*` always with its glyph (`!!`, star, `!`, check, book, `?!`, `?`, `??`) and its word where there is room.
- A game the owner did not play shows its score in mono.
- Until a number exists say "Not rated yet", "Not yet" or draw an empty state.

## Board workspaces

Analysis, Play, Puzzles, lessons and the repertoire builder share one stage: the board on the left, paired with the panel, the panel scrolling inside the screen height. Under 960 px one column: board, toolbar, then tabs.

- Analysis panel, top to bottom: the header (facts, Load and Analyse), the verdict (quality glyph, one sentence with figurine moves, evaluation before and after, Next error with its N key), the reason for the error in one sentence (`ReasonText`), both players as rows (accuracy, "Played like", error counts that jump to the next one), the moves, the engine lines, the toolbar. Space parts them; no boxes.
- Both players' accuracy is in view without scrolling from 1280 by 800 up; the engine scrolls on short screens.
- Phones: tabs Review, Engine and Moves (and Explorer).
- Play panel: a line about the game, the status in words, the actions, then the moves with the newest in the green tint.
- Dialogs part their groups by space and a heading, never a rule.

## Coach

`/coach` turns reviewed games into sentences: which habit costs the most, when it happens, where on the board, with the owner's own positions as proof. Every claim links to the move it comes from, and a claim needs enough cases before it is made. See `docs/INSIGHTS.md`.

## Shell

The sidebar is cloth (`baize`), pale in light and deep in dark: the mark and "Open Chess" in the roman, Search, then Home, Play, Puzzles and Learn, then My games, Openings and Analysis, then Settings, the mode switch and the status in words. The current place is a soft green patch (`accent-soft`) with the word in its ink. Board workspaces and widths 960 to 1199 use the 76 px rail, with a label under each icon.

Two places hold two pages each, shown as tabs over the page (`SectionTabs`): My games has Games and Coach, Openings has Repertoire and Explorer. Every tab says what it is for in a few words; phones show the names alone. A new study page joins one of these before it earns a line in the menu.

Under 960: a top bar (mark, section name, search, settings) and a five-tab bottom bar with a More sheet, 68 px plus the safe-area inset. The current tab has a soft green pill behind its icon and a bolder label.

## Icons

One line set, `UiIcon`: 24 px grid, 1.6 stroke, round caps. Only where they help recognition: navigation, status, a control without room for words. No emoji, no icon as decoration, no icon in a tinted square.

## Do not

- No page made of rounded cards. No cartoon or mascot art. No coloured lower edges.
- No gradients (the fade of a photograph into the room is the one exception), no glows.
- No coloured line at the side or the edge of an item to mark it (current page, note, quote, variation): use a fill, weight or indent.
- No rule beside or under a title; no text indented from its title.
- No italic or coloured word inside a heading; no tracked uppercase or eyebrow labels; no middle-dot meta strings; no decorative dots.
- No phrase stacked one word per line.
- No literal colour or font family outside `tokens.ts`; no `transition: all`; no animating width, height, top or left.
- No invented number, no emoji as an icon.

## Kit

`src/components/ui` holds the kit and `/dev/ui` shows it in both modes.

Legacy variable names (`--bg`, `--text`, `--line` and kin) still resolve to these roles for code not yet restyled; new code uses the names above.

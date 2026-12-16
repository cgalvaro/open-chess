# Design: Open Chess

The one description of the interface. Every screen reads it first. Change it on purpose: this file is the rule, and the token test guards the parts that can be measured.

## Voice

Quietly rich, never busy. Warm paper, a calm chess green, one reading face, airy rows, a few soft panels, real boards and small data marks that carry real numbers. Minimal is the starting point, not the goal: a screen should look like a place the owner wants to open every day, not a wireframe and not a pile of boxes.

## Tokens

`src/theme/tokens.ts` is the source. `src/theme/cssVars.ts` writes it as the one token block: `:root` is light (the default mode, also with scripting off) and `[data-theme="dark"]` carries the derived dark values. The MUI theme (`src/theme/muiTheme.ts`) maps onto the same values. Never write a colour or a font family anywhere else; derived shades use `color-mix()` on token variables.

Colour roles (`--color-*`), light then dark:

- `paper` oklch(98.8% 0.005 85), dark 18.5%: the page, a warm off-white.
- `paper-2` 96.3%, dark 22%: soft panels, the sidebar, row hover.
- `paper-3` 93.2%, dark 26%: pressed rows, tracks, tags at rest.
- `ink` 22%, `ink-2` 34%, `muted` 49% (dark 94%, 85.5%, 70%): headings, body, secondary text. A hint of warmth (chroma at most 0.015).
- `rule` 88.5% for field edges, `rule-2` 93.8% for the faint row separator.
- `accent` oklch(49% 0.1 152), dark 75%: the chess green. `accent-ink` is the paper. `accent-soft` and `accent-soft-ink` are the selection tint and its text.
- `error`, `error-soft`, `error-soft-ink`, `success`, `warning`, `scrim`, `eval-white`, `eval-black`.

Measured contrast (WCAG), guarded by `tokens.test.ts`: ink on paper 16.7 light and 15.6 dark; muted on paper-3 5.1 and 5.8; the green as text on paper 5.8 and 8.8, and paper text on the green button 5.8 and 8.8; soft tint text 10.3 and 9.8. The test also checks every role in both modes, the green's hue range and its single hue across modes, near-neutral paper and ink, dark surfaces getting lighter as they rise, quality glyphs on their fills, eval chips and board coordinates.

Mode: with nothing stored the app is light. The "useDarkMode" key holds `true`, `false` or `"system"` ("Match the device", resolved by the init script before paint). The sidebar toggle switches light and dark.

## Type

- Epilogue (self-hosted) for everything you read; IBM Plex Mono only for evaluations, clocks, ECO codes and code.
- Scale in px: 13 (`--text-xs`, column labels, captions), 15 (`--text-sm`, row text and meta), 16 (`--text-md`, body and row titles), 19 (`--text-lg`, region headings), 23 (`--text-xl`, lead headings), 29 (`--text-2xl`, page titles and big figures), 36.
- Headings are Epilogue 600, sentence case, one colour, light negative tracking. Hierarchy comes from size and colour steps (ink, ink-2, muted), not from weight or rules. Body 400, row titles 500, emphasis 600.
- Figures use tabular numerals.

## Space and shape

- Spacing `--space-3xs` 2 to `--space-4xl` 144 px. Regions part by `--region-gap` (64 px), groups inside a region by 24 to 40.
- Radii: `--radius-sm` 6 (result letters, chips), `--radius-control` 10 (buttons, fields, rows), `--radius-card` 14 (menus, option tiles), `--radius-panel` 18 (soft panels, dialogs).
- Reading pages cap at `--container` (1200 px); board workspaces take the width. Works from 390 px to wide desktops.

## Recipes

### Region

A plain heading (`Section`, or a heading in a `Panel`) with an optional muted note or `TextLink` on the right, then the content. No rule under the heading, no rule between regions: whitespace parts them.

### Airy rows

Lists and tables are rows, not ruled tables. `RowList` and `RowItem` for lists, `DataTable` for columns, `GamesTable` for saved games.

- Row height `--row-h` 56 px (compact 44), inline padding `--row-pad-x` 12 px, rounded `--radius-control`.
- Interactive rows get a soft hover wash in `paper-2`; the current row takes the green tint.
- Separators: at most the faint inset `rule-2` hairline between rows; none around the hovered row.
- Column labels are 13 px, weight 500, muted, with no rule under them.
- Lists bleed by their padding so text lines up with the heading while the wash reaches past it.
- A row leads with something that helps recognition: a result letter, an icon on a paper step, a small board.

### Soft panel

`Panel` (or `Section tone="sunken"`): a filled paper step, `--radius-panel`, no border, no shadow, 24 px padding (16 on phones). Only where it groups something of another kind: the next action on Home, the review verdict, the engine block, a group of figures. Never a panel inside a panel (nested ones flatten), never border plus fill plus shadow, never every region of a screen. `tone="tint"` is the green tint, for the one thing to do now, used rarely.

## Controls

- Primary: the green fill with paper text, 40 px (small 32, large 46), Epilogue 600. One per screen; a dialog counts as its own screen.
- Secondary: paper fill with a `rule` edge; text buttons for the quiet third.
- `TextLink`: the green at 600, underline on hover. Never an arrow glued to a label.
- Fields: label above, 1 px `muted` edge on the root, focus is the green outline.
- Tabs: muted labels, the selected label in ink with a 2 px green indicator, no rule under the tab row.
- Tags (`StatusChip`): soft fills with a word: neutral paper, ok and accent the green tint, danger the red tint, warn the warning word.
- Option tiles (Settings): a paper-2 tile; chosen is the green ring, the tint and a check glyph.
- Every control has hover, focus-visible (2 px green ring), active and disabled; hit targets reach 44 px; motion is state only, transform and opacity, with a reduced-motion fallback.

## Figurine notation

Every move shown to the owner goes through `MoveText` (one move) or `MoveSequence` (a line of moves):

- K, Q, R, B and N become a small piece of the moving side from `public/piece/<figurineSet>` (chessnut), through `assetPath`, sized to the text (1.12 em, on the baseline). Pawns have none. Promotions show the promoted piece after `=`. Castling, captures, check and mate marks stay text.
- The letter stays in the DOM, visually hidden, so copy and screen readers get plain SAN.
- In dark mode a black figurine gets a thin light halo (`--figurine-halo`) so its shape reads.
- The Settings switch "Move notation" (`notationStyleAtom`, key "notation-style") swaps figurines for letters everywhere.
- Moves sit in the reading face; in a column of moves use tabular numerals. Move numbers are muted, moves have real gaps (0.7 em), the first move of a line is ink at 600.
- Engine lines use `EngineLine`: an `EvalChip` (light chip when White is better, dark when Black is, grey when level, and the sign says it too) then the line; each line is its own row, the first move a button when it can be played.

## Chess rules

- The board is green and cream (`--sq-light` oklch(93% 0.032 100), `--sq-dark` oklch(62% 0.075 140)), in the accent's hue family and quieter than a toy green. Other presets stay in Settings (wood, walnut, stone, slate, print); an unknown stored preset falls back to green. In dark mode squares keep 86% of their colour mixed with the paper.
- Last move and selection are warm yellow tints that read on green, cream, wood and stone; legal-move dots are a dark translucent green; check is a flat red tint, never a glow. Arrows: best a deep green, idea orange, alternative blue, bad red.
- Pieces: chessnut (Apache-2.0), flat and clear from 24 to 90 px on the green board, drawn at 90% of the square so the board breathes. Design change (A16): the house set was cburnett, which is GPLv2+ and so cannot ship under a permissive licence. Only sets with a verified permissive licence stay in `public/piece` (celtic, chessnut, fantasy, firi, kiwen-suwi, rhosgfx, spatial; see `THIRD_PARTY_NOTICES.md`); chessnut is the closest to cburnett (flat fills, a dark outline, the same classic silhouettes) and is also the figurine set. A stored set that no longer exists reads as chessnut. The CC BY-ND sets chicago, iowa and oslo can come back if the owner wants them.
- Player strips: the side's king on a small light-square tile (or the avatar), the name at 600 that gives way first on a narrow strip, the rating muted, the pieces taken and the material lead right after the name, the clock on the right. The running clock is ink-filled and carries a clock glyph; the other sits on a paper step.
- Evaluation bar: White's share in `eval-white` over `eval-black`, a hairline at equality, the figure in mono on the leading side; on a mate it shows the result (1-0 or 0-1).
- Promotion: the four pieces float in one column on the promotion file over a scrim, the only shadow on the board; hover and focus take the green tint, queen first, Escape cancels.
- Move quality is state: a fill from `--q-*` always with its glyph (`!!`, star, `!`, check, book, `?!`, `?`, `??`) and its word where there is room.
- Results are letters on soft fills: W green tint, L red tint, D paper. Never colour alone. A game the owner did not play shows its score in mono.
- Data marks carry real numbers only: accuracy bars, sparklines, the winning-chances bar of a key moment, the week strip of days with a saved game. Until a number exists say "Not rated", "Not yet" or draw an empty state.

## Board workspaces

Analysis and Play share one stage: the board on the left, paired with the side panel (the board sits at the end of its column, next to the panel), the panel scrolling inside the screen height. Under 960 px one column: board, toolbar, then tabs.

- Analysis panel, top to bottom: the header (title at 600, facts, Load and Analyze), the verdict in a soft `Panel` (quality glyph, one sentence with figurine moves, evaluation before and after as `EvalChip`s, Next error with its N key), the summary of both players as airy rows (king tile, name, "Played like", `AccuracyBar`, the error counts as soft tinted buttons that jump to the next one), the moves as figurine rows (muted numbers, quality glyph after errors and brilliant moves, the current move in the green tint), the engine in a soft `Panel` (engine and depth quietly above, then one spaced row per line: `EvalChip` and `MoveSequence`, every move a button that plays the line up to it), then the toolbar (soft 40 px navigation squares, key hints, flip, save to Games, copy PGN).
- The summary always sits right under the verdict, so both players' accuracy is in view without scrolling from 1280 by 800 up; the engine block below is what scrolls inside the panel on short screens. Under 940 px of height the moves list keeps seven rows, under 820 px rows tighten to 30 px and it keeps eight.
- Phones: tabs Review (verdict, graph, summary, then the game header), Engine and Moves.
- Play panel: the title and a line about the game, the one action (Start a game, or Review this game after the end), the setup as a soft panel of facts with icons, then the moves as figurine rows with the newest in the green tint. While a game runs: a status tag in words, Take back and Resign.
- Dialogs (load a game, engine settings, new game) part their groups by space and an icon with a heading, never a rule; list rows in them are airy rows.

## Shell

Sidebar on paper-2 with no border: the mark (four squares in the green) and "Open Chess" at 600, the Train group (Home, Play, Puzzles, Learn) and the Study group (Analysis, Explorer, Games) parted by space, then Settings, the mode switch and the status in words. The current item takes the green tint with the icon in the green. Board workspaces and widths 960 to 1199 use the 64 px icon rail. Under 960: a top bar (mark, section name, mode, settings) and a five-tab bottom bar whose current tab sits in a small green pill, with a More sheet.

## Icons

One line set, `UiIcon`: 24 px grid, 1.6 stroke, round caps. Use them where they help recognition: navigation, plan rows, empty states, settings sections, feature facts. No emoji, no icon for decoration alone.

## Do not

- No gradients, glows or shadows at rest; shadows only under menus and dialogs, none in dark.
- No italic or coloured word inside a heading; no tracked uppercase or eyebrow labels; no middle-dot meta strings; no decorative dots.
- No card inside a card, no heavy borders, no ruled-table look (ink rule under a heading, hairline under every row).
- No literal colour or font family outside `tokens.ts`; no `transition: all`; no animating width, height, top or left.
- No invented number, no emoji as an icon.

## Kit

`src/components/ui`: `PageHeader`, `Section`, `TextLink`, `Panel`, `RowList`, `RowItem`, `DataTable`, `MoveText`, `MoveSequence`, `EngineLine`, `EvalChip`, `AccuracyBar`, `ProgressBar`, `SegmentedProgress`, `StatTile`, `Sparkline`, `ResultTile`, `QualityBadge`, `StatusChip`, `EmptyState`, `KeyHint`, `WeekStrip`, `MiniBoard`, `UiIcon`, typography (`Label`, `Prose`, `Notation`, `CardTitle`, `ItemTitle`, `Meta`, `VisuallyHidden`) and the pure SAN helpers (`parseSan`, `moveNumberLabel`, `sideOfPly`). `/dev/ui` shows every one in both modes.

Legacy variable names (`--bg`, `--text`, `--line` and kin) still resolve to these roles for code not yet restyled; new code uses the names above.

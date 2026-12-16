# Design: Open Chess

The one description of the interface. Every screen reads it first. Change it on purpose: this file is the rule, and the token test guards the parts that can be measured.

## Voice

Solid, tactile, confident. The owner uses the app on a phone and it must feel built, not sketched: things you can press look pressable, cards stand on the page, numbers are big and heavy, and small flat chess illustrations give each place a face. Warm paper, a calm chess green, one reading face, real boards and data marks that carry real numbers. Structure stays calm (whitespace between regions, one main action per screen); sturdiness comes from surfaces, edges and weight, never from decoration (no gradients, no glows).

Principles:

1. Three surface levels, always readable apart: the page (`paper`), raised cards (`surface` on a solid edge) and recessed wells (`inset`).
2. Pressable means raised: buttons and pressable cards stand on a hard lower edge and drop onto it when pressed.
3. One hero action per screen, big and in thumb reach (`size="hero"`, `StickyActionBar` on phones).
4. Figures are the heroes of a tile: big, bold, tabular.
5. Every place has a face: a spot illustration on hero cards and empty states.

## Tokens

`src/theme/tokens.ts` is the source. `src/theme/cssVars.ts` writes it as the one token block: `:root` is light (the default mode, also with scripting off) and `[data-theme="dark"]` carries the derived dark values. The MUI theme (`src/theme/muiTheme.ts`) maps onto the same values. Never write a colour or a font family anywhere else; derived shades use `color-mix()` on token variables.

Colour roles (`--color-*`), light then dark:

- `paper` oklch(95.2% 0.008 85), dark 16%: the page, a warm paper a clear step below the cards.
- `surface` 99.4%, dark 22.5%: raised cards, tiles, secondary buttons, menus, dialogs, the bottom bar.
- `edge` 84.5%, dark 10.5%: the solid lower edge under raised neutral surfaces.
- `inset` 91.8%, dark 14%: recessed wells (progress tracks, segmented controls, the inset card).
- `paper-2` 93%, dark 20.5%: the sidebar, row hover. `paper-3` 90.2%, dark 25%: pressed rows, tags at rest.
- `ink` 21%, `ink-2` 33%, `muted` 46.5% (dark 94%, 85.5%, 71%): headings, body, secondary text. A hint of warmth (chroma at most 0.015).
- `rule` 86.5% for field edges and the row separator, `rule-2` 91.5% for the hairline ring of a raised card.
- `accent` oklch(49% 0.1 152), dark 75%: the chess green. `accent-ink` is its text, `accent-edge` (36%, dark 52%) its solid lower edge. `accent-soft`, `accent-soft-ink` and `accent-soft-edge` are the green card and the selection tint.
- `error`, `error-edge`, `error-soft`, `error-soft-ink`, `on-solid` (text and glyphs on the solid green, red and grey), `success`, `warning`, `scrim`, `eval-white`, `eval-black`.
- Illustration roles (`illo-*`, see Illustration): `line`, `cream` and `ink` (white and black pieces), `gold`, `sky` and `green` (supporting hues), each fill with its darker `-edge`, and `spot` behind a scene.

Measured contrast (WCAG), guarded by `tokens.test.ts`: ink on paper and on surface at least 12 in both modes; muted on every paper step and on surface at least 4.5; the green as text on paper and surface, and its text on the green button, at least 4.5; `on-solid` on the green, red and draw grey at least 4.5; surface against paper above 1.12 so cards read as cards; every edge darker than its face; illustration outlines at least 4.5 on every illustration fill. The test also checks every role in both modes, the green's hue range and its single hue across modes, near-neutral paper, surface and ink, dark surfaces getting lighter as they rise, quality glyphs on their fills, eval chips and board coordinates.

Mode: with nothing stored the app is light. The "useDarkMode" key holds `true`, `false` or `"system"` ("Match the device", resolved by the init script before paint). The sidebar toggle switches light and dark.

## Type

- Epilogue (self-hosted) for everything you read; IBM Plex Mono only for evaluations, clocks, ECO codes and code.
- Scale in px: 13 (`--text-xs`, column labels, captions), 15 (`--text-sm`, meta), 16 (`--text-md`, body, row titles, buttons), 19 (`--text-lg`, region headings, hero buttons), 23 (`--text-xl`, lead headings), 29 (`--text-2xl`, page titles and tile figures), 36, 44 (`--text-4xl`, a single hero figure).
- Weights: page titles and region headings (`CardTitle`) 700 (`--title-weight`), item headings 600; figures 700 (`--figure-weight`); buttons 700; row titles and labels 600; body 400. Headings are sentence case, one colour, light negative tracking.
- Figures use tabular numerals, in Epilogue. IBM Plex Mono stays for evaluations, clocks and codes only.

## Space and shape

- Spacing `--space-3xs` 2 to `--space-4xl` 144 px. Regions part by `--region-gap` (40 px), groups inside a region by 12 to 24.
- Radii: `--radius-sm` 6 (result badges, chips), `--radius-control` 12 (fields, rows, small buttons), `--radius-button` 14 (buttons; hero 16), `--radius-card` 20 (cards, tiles, menus), `--radius-panel` 20 (dialogs, sheets).

## Elevation

Three steps, all solid, from `elevation` in `tokens.ts`:

- Flat (`--elev-flat`): the page and anything on it with no surface of its own (headings, prose, rows outside a card).
- Raised (`--elev-raised`): a `surface` fill, a 1 px `rule-2` hairline ring and a hard 3 px lower edge in `edge` (an offset shadow with no blur). Cards, tiles, the chosen segment of a toggle. Buttons use a 4 px edge (`--edge-button`) in their own edge colour (`accent-edge`, `error-edge`, `edge`).
- Overlay (`--elev-overlay`): menus, dialogs, sheets. A rule ring plus one soft drop in light; in dark the ring and a solid edge, never a blur.

Rules: a surface takes exactly one step. The raised recipe is the one place fill, ring and edge combine; nothing else gets a border plus a fill plus a shadow. Edges are always solid and always below (never a glow, never a coloured halo). A raised element reserves its edge in layout (`margin-bottom: var(--edge-card)` or `--edge-button`) so stacks never touch. Pressed: the face moves down by `--edge-press` (2 px) with `transform` and the edge shrinks by as much, so the bottom stays put; with reduced motion the edge still shrinks, without the movement.
- Reading pages cap at `--container` (1200 px); board workspaces take the width. Works from 390 px to wide desktops.

## Recipes

### Region

A plain heading (`Section`, or a heading in a `Card`) with an optional muted note or `TextLink` on the right, then the content. No rule under the heading, no rule between regions: whitespace parts them.

### Rows

Lists and tables are rows. `RowList` and `RowItem` for lists, `GameRow` for game history, `DataTable` for columns, `GamesTable` for saved games. A list of rows usually sits in a `Card` (`padding="sm"`, `bleed={false}`).

- Row height `--row-h` 64 px (compact 48), inline padding `--row-pad-x` 12 px, rounded `--radius-control`.
- Interactive rows get a hover wash in `paper-2` and a pressed step in `paper-3`; the current row takes the green tint.
- Separators: a clear 1 px `rule` between rows, inset by the row padding; hidden around the hovered row.
- Row titles are 16 px at 600; column labels 13 px at 600, muted, with no rule under them.
- A row leads with something that helps recognition: a `ResultBadge`, an icon on a paper step, a small board.
- `GameRow`: the result badge, the opponent at 600 with the rating muted beside it, the time class as an icon plus its word and a short meta line, and on the right the owner's accuracy (a 19 px figure at 700 over the word "Accuracy") or a Review action. The whole row is a link when it has `href`; otherwise only the Review action is.

### Card

`Card` is the raised surface: `surface`, the raised elevation, `--radius-card`, 24 px padding (16 on phones). Tones: `raised` (default), `flat` (no edge, for a card on a card-coloured context), `inset` (a recessed well) and `tint` (the green card on its `accent-soft-edge`, for the one thing to do now, at most one per screen). With `href` or `onClick` the whole card is pressable: hover wash, a 2 px drop onto its edge when pressed, a focus ring; never a second control inside a pressable card.

- Hero card: `illustration` puts a spot illustration beside the content (the illustration area takes its natural size, the copy the rest).
- `Panel` and `Section tone="sunken" | "accent"` are cards under their old names (raised and tint).
- Never a card inside a card: a nested one flattens to plain content. Not every region is a card: headings, prose and the board sit on the page.

### Tiles

`Tile` is a card with one big figure: an optional icon in a green-tint square, an optional corner fact ("+12"), the figure (29 px at 700, tabular), its label at 600 ("Rapid"), an optional muted line and an optional 8 px progress bar. Without a figure it shows a word ("Not yet", "Not rated"), never an invented number. `TileRow` lays tiles side by side: an even grid on wide screens, a sideways scroller on phones with the next tile peeking at the screen edge and scroll snap.

### Results

`ResultBadge` is a solid square with a drawn glyph: "+" won on the green, "=" drawn on the muted grey, "−" lost on the red, each with an inner lower edge, `on-solid` glyph and the word as its accessible name. `ResultTile` (W, L, D on soft fills) stays for dense tables.

### Sticky action bar

`StickyActionBar` holds a screen's main action (one hero button, or two split evenly). On phones it is fixed above the bottom tab bar, clear of the safe-area insets, on the page colour with a hairline above, and leaves a spacer so the last content is never hidden; on wider screens it sticks to the foot of the content.

## Illustration

Spot illustrations (`Illustration name=...`, `src/components/ui/illustrations`) give each place a face: puzzles, play, learn, review, games, explorer, and the empty states emptyGames, offline and allDone. They are our own, drawn by hand in inline SVG; never trace or imitate another product's art, mascots or characters.

- Built from one kit of parts (`parts.tsx`): stylised pieces (pawn, knight, bishop, rook, king), small boards in the board tokens, rounded squares, sparkles, stars, a round `spot` behind the scene and a flat ground shadow.
- Flat fills from the `illo-*` roles only, a 3 px `illo-line` outline with round joins, depth from a solid copy of the shape dropped 3 to 6 px in the fill's darker `-edge`. No gradients, no blur, no glow, no text inside a scene.
- One subject, at most two supporting marks. White pieces are cream, black pieces ink. Readable from 64 to 160 px (default 120).
- Every colour is a CSS variable, so scenes follow light and dark with no second drawing.
- Decorative by default (`aria-hidden`); pass `title` only when the picture says something the text does not.
- Where: hero cards, empty states (`EmptyState illustration`), the top of a feature's landing screen. Not in rows, not next to the board, not more than one per screen region.

## Controls

- Buttons are chunky and raised: 44 px (48 on touch), small 36 (44 on touch), large 52 (54), hero 56 (60); Epilogue 700 at 16 px (hero 19); `--radius-button`.
- Primary (`variant="contained"`): the green fill with `accent-ink` text on its 4 px `accent-edge`. One per screen; a dialog counts as its own screen. The main action of a screen is `size="hero"`, full width on phones, usually in a `StickyActionBar`.
- Secondary (`variant="outlined"`): a solid `surface` with a `rule` border on the neutral `edge`. Destructive: the red fill on `error-edge`, or red text on the secondary.
- Pressed: the face drops 2 px and the edge shrinks (see Elevation). Disabled: no edge, a flat `paper-3` (or `paper-2`) face, muted text, already sitting low; never just faded.
- Text buttons for the quiet third: no fill, a wash on hover.
- `TextLink`: the green at 600, underline on hover. Never an arrow glued to a label.
- Fields: label above, 1 px `muted` edge on a `surface` root, 42 px tall (46 on touch), focus is the green outline.
- Segmented toggles: an `inset` well; the chosen segment is a raised `surface` at 700.
- Tabs: muted labels at 600, the selected label in ink at 700 with a 3 px green indicator, no rule under the tab row.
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
- Results are glyphs on solid squares (`ResultBadge`: "+" won, "=" drawn, "−" lost) or, in dense tables, letters on soft fills (W green tint, L red tint, D paper). Never colour alone. A game the owner did not play shows its score in mono.
- Data marks carry real numbers only: accuracy bars, sparklines, the winning-chances bar of a key moment, the week strip of days with a saved game. Until a number exists say "Not rated", "Not yet" or draw an empty state.

## Board workspaces

Analysis and Play share one stage: the board on the left, paired with the side panel (the board sits at the end of its column, next to the panel), the panel scrolling inside the screen height. Under 960 px one column: board, toolbar, then tabs.

- Analysis panel, top to bottom: the header (title at 600, facts, Load and Analyze), the verdict in a `Panel` card (quality glyph, one sentence with figurine moves, evaluation before and after as `EvalChip`s, Next error with its N key), the summary of both players as rows (king tile, name, "Played like", `AccuracyBar`, the error counts as soft tinted buttons that jump to the next one), the moves as figurine rows (muted numbers, quality glyph after errors and brilliant moves, the current move in the green tint), the engine in a `Panel` card (engine and depth quietly above, then one spaced row per line: `EvalChip` and `MoveSequence`, every move a button that plays the line up to it), then the toolbar (soft 40 px navigation squares, key hints, flip, save to Games, copy PGN).
- The summary always sits right under the verdict, so both players' accuracy is in view without scrolling from 1280 by 800 up; the engine block below is what scrolls inside the panel on short screens. Under 940 px of height the moves list keeps seven rows, under 820 px rows tighten to 30 px and it keeps eight.
- Phones: tabs Review (verdict, graph, summary, then the game header), Engine and Moves.
- Play panel: the title and a line about the game, the one action (Start a game, or Review this game after the end), the setup as a card of facts with icons, then the moves as figurine rows with the newest in the green tint. While a game runs: a status tag in words, Take back and Resign.
- Dialogs (load a game, engine settings, new game) part their groups by space and an icon with a heading, never a rule; list rows in them are rows.

## Shell

Sidebar on paper-2 with no border: the mark (four squares in the green) and "Open Chess" at 600, the Train group (Home, Play, Puzzles, Learn) and the Study group (Analysis, Explorer, Games) parted by space, then Settings, the mode switch and the status in words. The current item takes the green tint with the icon in the green. Board workspaces and widths 960 to 1199 use the 64 px icon rail.

Under 960: a top bar (mark, section name, mode, settings) and a five-tab bottom bar with a More sheet. The bottom bar is 68 px plus the safe-area inset (left, right and bottom), on `surface` with a `rule` line above. Each tab is a full-height target with a 24 px icon over a 12 px label at 600. The current tab is unmistakable three ways: its icon is filled into a solid green pill (56 by 32, `accent-ink` icon at a heavier stroke, on its `accent-edge`), its label is ink at 700, and a short green indicator sits on the bar's top edge. Pressing a tab scales the pill slightly (transform only).

## Icons

One line set, `UiIcon`: 24 px grid, 1.6 stroke, round caps. Use them where they help recognition: navigation, plan rows, empty states, settings sections, feature facts. No emoji, no icon for decoration alone.

## Do not

- No gradients or glows. No blurred shadow at rest: raised things stand on a solid edge; the only soft drop is the overlay step, in light only.
- No italic or coloured word inside a heading; no tracked uppercase or eyebrow labels; no middle-dot meta strings; no decorative dots.
- No card inside a card, no border plus fill plus shadow outside the raised recipe, no ruled-table look (ink rule under a heading, a full-width rule under every row).
- No literal colour or font family outside `tokens.ts`; no `transition: all`; no animating width, height, top or left.
- No invented number, no emoji as an icon.

## Kit

`src/components/ui`: `PageHeader`, `Section`, `TextLink`, `Card`, `Tile`, `TileRow`, `Panel`, `RowList`, `RowItem`, `GameRow`, `ResultBadge`, `StickyActionBar`, `Illustration`, `DataTable`, `MoveText`, `MoveSequence`, `EngineLine`, `EvalChip`, `AccuracyBar`, `ProgressBar`, `SegmentedProgress`, `StatTile`, `Sparkline`, `ResultTile`, `QualityBadge`, `StatusChip`, `EmptyState`, `KeyHint`, `WeekStrip`, `MiniBoard`, `UiIcon`, typography (`Label`, `Prose`, `Notation`, `CardTitle`, `ItemTitle`, `Meta`, `VisuallyHidden`) and the pure SAN helpers (`parseSan`, `moveNumberLabel`, `sideOfPly`). `/dev/ui` shows every one in both modes.

Legacy variable names (`--bg`, `--text`, `--line` and kin) still resolve to these roles for code not yet restyled; new code uses the names above.

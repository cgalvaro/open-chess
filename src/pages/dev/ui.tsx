import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Menu,
  MenuItem,
  Slider,
  Switch,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import Head from "next/head";
import { ReactNode, useState } from "react";
import {
  AccuracyBar,
  Card,
  CardTitle,
  GameRow,
  Illustration,
  ILLUSTRATION_NAMES,
  ResultBadge,
  StickyActionBar,
  Tile,
  TileRow,
  DataTable,
  EmptyState,
  EngineLine,
  EvalChip,
  MoveSequence,
  MoveText,
  Panel,
  RowItem,
  RowList,
  ItemTitle,
  KeyHint,
  Label,
  Meta,
  MiniBoard,
  Notation,
  PageHeader,
  ProgressBar,
  Prose,
  QualityBadge,
  ResultTile,
  Section,
  SegmentedProgress,
  Sparkline,
  StatTile,
  StatusChip,
  TextLink,
  UI_ICON_NAMES,
  UiIcon,
  WeekStrip,
} from "@/components/ui";
import { MOVE_QUALITIES } from "@/theme/tokens";

/*
 * Hidden visual QA page: every kit component and control state, light and
 * dark side by side. Not linked from the navigation. Values here are
 * fixtures for QA only and read as samples.
 */

const Columns = styled("div")({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  "@media (max-width: 1199px)": { gridTemplateColumns: "minmax(0, 1fr)" },
});

const Pane = styled("div")({
  background: "var(--color-paper)",
  color: "var(--color-ink-2)",
  padding: "var(--space-lg)",
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-xl)",
  minWidth: 0,
  "@media (max-width: 599px)": { padding: "var(--space-md) 0" },
});

const Row = styled("div")({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "var(--space-sm)",
});

const Swatches = styled("div")({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))",
  gap: "var(--space-xs)",
  "& div": {
    height: 48,
    borderRadius: "var(--radius-sm)",
    boxShadow: "inset 0 0 0 1px var(--color-rule-2)",
    display: "flex",
    alignItems: "flex-end",
    padding: "var(--space-2xs) var(--space-xs)",
    fontSize: "var(--text-xs)",
  },
});

const SAMPLE_ROWS: {
  name: string;
  opening: string;
  acc: number;
  outcome: "win" | "loss" | "draw";
}[] = [
  { name: "Sample player", opening: "Italian Game", acc: 84, outcome: "win" },
  {
    name: "Another sample",
    opening: "Caro-Kann Defence",
    acc: 71,
    outcome: "draw",
  },
];

const ITALIAN =
  "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R b KQkq - 0 4";

const SWATCHES = [
  "paper",
  "paper-2",
  "paper-3",
  "surface",
  "inset",
  "edge",
  "accent-edge",
  "rule",
  "muted",
  "ink-2",
  "ink",
  "accent",
  "accent-soft",
  "error",
  "error-soft",
  "illo-cream",
  "illo-ink",
  "illo-gold",
  "illo-sky",
  "illo-green",
  "illo-spot",
];

function Group({ name, children }: { name: string; children: ReactNode }) {
  return (
    <Section title={name} titleAs="h3">
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {children}
      </div>
    </Section>
  );
}

function Showcase({ mode }: { mode: "dark" | "light" }) {
  const [tab, setTab] = useState(0);
  const [on, setOn] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [slider, setSlider] = useState(16);
  const [view, setView] = useState("moves");
  const [menu, setMenu] = useState<HTMLElement | null>(null);

  return (
    <Pane data-theme={mode}>
      <PageHeader
        title={mode === "dark" ? "Dark" : "Light"}
        description="Every kit component and control state."
        actions={
          <Button variant="contained">
            Primary action
            <KeyHint keys={["P"]} tone="onAccent" />
          </Button>
        }
      />

      <Group name="Colour roles">
        <Swatches>
          {SWATCHES.map((s) => (
            <div
              key={s}
              style={{
                background: `var(--color-${s})`,
                color: [
                  "ink",
                  "ink-2",
                  "muted",
                  "accent",
                  "error",
                  "accent-edge",
                  "illo-ink",
                ].includes(s)
                  ? "var(--color-surface)"
                  : "var(--color-ink)",
              }}
            >
              {s}
            </div>
          ))}
        </Swatches>
      </Group>

      <Group name="Type">
        <h1
          style={{
            fontSize: "var(--text-display)",
            letterSpacing: "var(--tracking-display)",
          }}
        >
          Page title at 29
        </h1>
        <CardTitle>Region heading at 19</CardTitle>
        <ItemTitle>Item heading at 16</ItemTitle>
        <Prose>
          Body text in Epilogue at 16 on 1.6. A move named in prose stays in the
          reading face; <em>emphasis is weight</em>, never italic, and{" "}
          <em className="warn">14.Nxe5</em> takes the mistake colour.
        </Prose>
        <Meta>Secondary text a step smaller, muted.</Meta>
        <Label>Label, sentence case, untracked</Label>
        <Row>
          <Notation>1.e4 e5 2.Nf3 Nc6 3.Bc4</Notation>
          <Notation tone="current">Bc5</Notation>
          <Notation tone="faint">C50</Notation>
          <Notation>+0.34</Notation>
        </Row>
      </Group>

      <Group name="Controls">
        <Row>
          <Button variant="contained">Primary</Button>
          <Button variant="outlined">Secondary</Button>
          <Button variant="text">Text</Button>
          <Button variant="outlined" color="error">
            Delete
          </Button>
        </Row>
        <Row>
          <Button variant="contained" disabled>
            Disabled
          </Button>
          <Button variant="outlined" disabled>
            Disabled
          </Button>
          <Button variant="outlined" size="small">
            Small
          </Button>
          <Button variant="contained" size="large">
            Large
          </Button>
          <Button variant="contained" size="small">
            Small
          </Button>
          <Tooltip title="Flip board">
            <Button
              variant="outlined"
              aria-label="Flip board"
              sx={{ minWidth: 36, px: 0 }}
            >
              <UiIcon name="flip" size={17} />
            </Button>
          </Tooltip>
        </Row>
        <Row>
          <TextLink href="/games">A text link</TextLink>
          <Button variant="text" onClick={(e) => setMenu(e.currentTarget)}>
            Open menu
          </Button>
          <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
            <MenuItem selected onClick={() => setMenu(null)}>
              Stockfish 18 Lite
            </MenuItem>
            <MenuItem onClick={() => setMenu(null)}>Stockfish 18</MenuItem>
            <MenuItem disabled>Maia (not installed)</MenuItem>
          </Menu>
          <Button variant="outlined" onClick={() => setDialog(true)}>
            Open dialog
          </Button>
        </Row>
        <Row>
          <ToggleButtonGroup
            exclusive
            value={view}
            onChange={(_, v) => v && setView(v)}
            aria-label="Panel"
          >
            <ToggleButton value="moves">Moves</ToggleButton>
            <ToggleButton value="engine">Engine</ToggleButton>
            <ToggleButton value="graph">Graph</ToggleButton>
          </ToggleButtonGroup>
          <Switch
            checked={on}
            onChange={(e) => setOn(e.target.checked)}
            slotProps={{ input: { "aria-label": "Show arrows" } }}
          />
        </Row>
        <Tabs
          value={tab}
          onChange={(_, v: number) => setTab(v)}
          aria-label="Sample tabs"
        >
          <Tab label="All" />
          <Tab label="To review" />
          <Tab label="Reviewed" />
        </Tabs>
        <Slider
          value={slider}
          min={8}
          max={24}
          step={1}
          marks
          onChange={(_, v) => setSlider(v as number)}
          aria-label="Depth"
          valueLabelDisplay="auto"
          sx={{ maxWidth: 320 }}
        />
      </Group>

      <Group name="Hero button and action bar">
        <Button variant="contained" size="hero" fullWidth>
          Play
        </Button>
        <Row>
          <Button variant="outlined" size="hero">
            Secondary hero
          </Button>
          <Button variant="contained" size="hero" disabled>
            Disabled
          </Button>
        </Row>
        <Meta>
          Press any button: the face drops onto its solid edge. With reduced
          motion the edge still shrinks, without the movement.
        </Meta>
        <StickyActionBar placement="inline" label="Sample main action">
          <Button variant="outlined" size="large">
            Settings
          </Button>
          <Button variant="contained" size="large">
            Play
          </Button>
        </StickyActionBar>
      </Group>

      <Group name="Elevation">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 12,
          }}
        >
          <Card tone="inset" padding="md">
            <Meta>Inset: a recessed well</Meta>
          </Card>
          <Card tone="flat" padding="md">
            <Meta>Flat: a surface, no edge</Meta>
          </Card>
          <Card padding="md">
            <Meta>Raised: on its solid edge</Meta>
          </Card>
        </div>
      </Group>

      <Group name="Cards and tiles">
        <Card
          href="/play"
          tone="tint"
          illustration={<Illustration name="play" size={112} />}
        >
          <CardTitle as="h4">Your next opponent</CardTitle>
          <Meta style={{ marginTop: 6 }}>
            A pressable hero card with a spot illustration. The whole card is
            the link.
          </Meta>
        </Card>
        <Card illustration={<Illustration name="puzzles" size={104} />}>
          <CardTitle as="h4">Daily puzzles</CardTitle>
          <Meta style={{ marginTop: 6 }}>12 left today</Meta>
          <div style={{ marginTop: 12 }}>
            <ProgressBar value={40} height={8} label="Sample puzzles done" />
          </div>
        </Card>
        <TileRow aria-label="Sample ratings">
          <Tile
            icon="clock"
            value={814}
            label="Rapid"
            corner="+12"
            href="/play"
          />
          <Tile
            icon="bolt"
            value={702}
            label="Blitz"
            corner="−8"
            href="/play"
          />
          <Tile icon="puzzle" value={1290} label="Puzzles" progress={64} />
          <Tile
            icon="bullet"
            label="Bullet"
            emptyValue="Not rated"
            sub="Play one game"
          />
        </TileRow>
        <Card href="/learn" padding="md">
          <Row style={{ justifyContent: "space-between" }}>
            <Row>
              <UiIcon name="learn" size={22} />
              <ItemTitle as="span">A pressable card row</ItemTitle>
            </Row>
            <UiIcon name="chevronRight" size={20} />
          </Row>
        </Card>
      </Group>

      <Group name="Game history">
        <Row>
          <ResultBadge outcome="win" />
          <ResultBadge outcome="draw" />
          <ResultBadge outcome="loss" />
          <ResultBadge outcome="win" size={24} />
          <Meta>Won, drawn, lost: a glyph on a solid square.</Meta>
        </Row>
        <Card padding="sm">
          <RowList aria-label="Sample games" bleed={false}>
            <GameRow
              href="/games"
              outcome="win"
              opponent="Sample player"
              rating={1480}
              timeClass="rapid"
              meta="Italian Game, Today"
              accuracy={84.2}
            />
            <GameRow
              href="/games"
              outcome="loss"
              opponent="Another sample with a long name"
              rating={1522}
              timeClass="blitz"
              meta="Caro-Kann Defence, Yesterday"
            />
            <GameRow
              outcome="draw"
              opponent="Bot level 4"
              timeClass="daily"
              meta="London System, 3 days ago"
              reviewHref="/analysis"
            />
          </RowList>
        </Card>
      </Group>

      <Group name="Illustrations">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
            gap: 12,
          }}
        >
          {ILLUSTRATION_NAMES.map((n) => (
            <figure
              key={n}
              style={{
                margin: 0,
                display: "grid",
                justifyItems: "center",
                gap: 4,
              }}
            >
              <Illustration name={n} size={112} />
              <Meta as="figcaption">{n}</Meta>
            </figure>
          ))}
        </div>
        <Row>
          <Illustration name="review" size={64} />
          <Illustration name="games" size={64} />
          <Illustration name="allDone" size={64} />
          <Meta>At 64 px</Meta>
        </Row>
        <EmptyState
          size="card"
          title="No saved games yet"
          description="Play a bot or import from chess.com or Lichess."
          illustration={<Illustration name="emptyGames" size={140} />}
          actions={<Button variant="contained">Import a game</Button>}
        />
      </Group>

      <Group name="Fields">
        <TextField label="Lichess username" placeholder="Username" />
        <TextField
          label="Repository"
          defaultValue="chess progress"
          error
          helperText="Repository names cannot contain spaces. Use chess-progress."
        />
        <TextField
          label="Branch"
          defaultValue="main"
          disabled
          helperText="Set after the first sync"
        />
        <TextField select label="Engine" defaultValue="lite">
          <MenuItem value="lite">Stockfish 18 Lite</MenuItem>
          <MenuItem value="full">Stockfish 18</MenuItem>
        </TextField>
      </Group>

      <Group name="Tags">
        <Row>
          <StatusChip label="Reviewed" variant="ok" />
          <StatusChip label="Not built yet" />
          <StatusChip label="Saved" variant="solid" />
          <StatusChip label="Offline" variant="warn" />
          <StatusChip label="Problem" variant="danger" />
        </Row>
      </Group>

      <Group name="Figures">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 16,
          }}
        >
          <StatTile
            label="Sample rating"
            value={1480}
            delta={38}
            sub="in 30 days"
            size="md"
            sparkline={
              <Sparkline
                data={[1442, 1450, 1446, 1461, 1470, 1480]}
                width={64}
                height={24}
              />
            }
          />
          <StatTile label="Sample accuracy" value="84.2" size="md" />
          <StatTile
            label="Puzzle rating"
            emptyValue="Not rated"
            sub="Set by your first puzzles"
            size="md"
          />
        </div>
        <ProgressBar value={62} label="Sample progress" />
        <SegmentedProgress total={6} done={2} label="Sample lesson" />
        <WeekStrip
          days={[
            { label: "M", state: "done" },
            { label: "T", state: "done" },
            { label: "W", state: "missed" },
            { label: "T", state: "today" },
            { label: "F", state: "future" },
            { label: "S", state: "future" },
            { label: "S", state: "future" },
          ]}
        />
      </Group>

      <Group name="Move quality and results">
        <Row>
          {MOVE_QUALITIES.map((q) => (
            <QualityBadge key={q} quality={q} withLabel />
          ))}
        </Row>
        <Row>
          <ResultTile outcome="win" />
          <ResultTile outcome="draw" />
          <ResultTile outcome="loss" />
          <Meta>Win, draw, loss: a letter, never a colour alone.</Meta>
        </Row>
      </Group>

      <Group name="Figurine notation">
        <Row>
          <MoveText san="Nf3" side="w" />
          <MoveText san="Nbxd7+" side="b" />
          <MoveText san="exd8=Q#" side="w" />
          <MoveText san="O-O-O" side="b" />
          <MoveText san="Kxe2" side="w" />
          <MoveText san="Bb5" side="w" notation="letters" />
        </Row>
        <MoveSequence
          moves={["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O"]}
          startPly={0}
          wrap
        />
      </Group>

      <Group name="Engine lines">
        <Panel padding="md">
          <EngineLine
            evaluation={{ cp: 502 }}
            moves={["Rd1", "Qc5", "Bxf6", "Bd6", "Bxd7+", "Kxd7", "Bg7"]}
            startPly={26}
            onPlayFirst={() => undefined}
          />
          <EngineLine
            evaluation={{ cp: -173 }}
            moves={["Bxf6", "Qxf6", "Bxd7+", "Kxd7", "Qb7+", "Ke6"]}
            startPly={27}
            onPlayFirst={() => undefined}
          />
          <EngineLine
            evaluation={{ mate: 3 }}
            moves={["Qa4", "Qd6", "c3", "Ke7"]}
            startPly={26}
          />
          <EngineLine
            evaluation={{ cp: 0 }}
            moves={["Kg1", "Kg8"]}
            startPly={60}
          />
        </Panel>
        <Row>
          <EvalChip cp={34} size="sm" />
          <EvalChip cp={-120} size="sm" />
          <EvalChip mate={-2} size="sm" />
        </Row>
      </Group>

      <Group name="Rows and tables">
        <Card padding="sm">
          <RowList aria-label="Sample rows" bleed={false}>
            <RowItem
              href="/games"
              leading={<ResultTile outcome="win" />}
              title="Sample player"
              meta="Italian Game, Today"
              trailing={<AccuracyBar value={84} />}
            />
            <RowItem
              href="/games"
              leading={<ResultTile outcome="loss" />}
              title="Another sample"
              meta="Caro-Kann Defence, Yesterday"
              trailing={<StatusChip label="To review" size="sm" />}
            />
            <RowItem
              leading={<UiIcon name="puzzle" size={20} />}
              title="A static row with an icon"
              meta="No hover wash: nothing to open"
              current
            />
          </RowList>
        </Card>
        <DataTable
          label="Sample table"
          rows={SAMPLE_ROWS}
          getKey={(r) => r.name}
          rowHref={() => "/games"}
          columns={[
            {
              id: "res",
              header: "",
              width: "28px",
              render: (r) => <ResultTile outcome={r.outcome} />,
            },
            {
              id: "name",
              header: "Opponent",
              width: "minmax(0, 1fr)",
              render: (r) => r.name,
            },
            {
              id: "op",
              header: "Opening",
              width: "minmax(0, 1fr)",
              hideBelow: 480,
              render: (r) => r.opening,
            },
            {
              id: "acc",
              header: "Accuracy",
              width: "112px",
              numeric: true,
              render: (r) => <AccuracyBar value={r.acc} />,
            },
          ]}
        />
      </Group>

      <Group name="Panel (a card)">
        <Panel>
          <CardTitle as="h4">A panel</CardTitle>
          <Meta style={{ marginTop: 8 }}>
            Panel is a raised Card kept under its old name: a surface on its
            solid edge. A panel inside it flattens.
          </Meta>
          <Panel padding="md">
            <Meta>Nested: flattened to plain content.</Meta>
          </Panel>
        </Panel>
        <Panel tone="tint" padding="md">
          <Meta>The tint tone, for the one thing to do now.</Meta>
        </Panel>
      </Group>

      <Group name="Board and empty state">
        <Row style={{ alignItems: "flex-start" }}>
          <MiniBoard
            fen={ITALIAN}
            size={160}
            coordinates
            lastMove={["c2", "c3"]}
          />
          <MiniBoard
            fen={ITALIAN}
            size={160}
            highlights={["d2"]}
            arrows={[{ from: "d2", to: "d4" }]}
          />
        </Row>
        <EmptyState
          size="inline"
          title="No saved games yet"
          description="Import from chess.com or Lichess, or paste a PGN."
          actions={<TextLink href="/games">Import a game</TextLink>}
        />
      </Group>

      <Group name="Icons">
        <Row>
          {UI_ICON_NAMES.map((n) => (
            <span key={n} title={n} style={{ color: "var(--color-ink-2)" }}>
              <UiIcon name={n} size={20} />
            </span>
          ))}
        </Row>
      </Group>

      <Dialog
        open={dialog}
        onClose={() => setDialog(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete this game?</DialogTitle>
        <DialogContent>
          The game and its review will be removed from this device.
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDialog(false)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => setDialog(false)}
          >
            Delete game
          </Button>
        </DialogActions>
      </Dialog>
    </Pane>
  );
}

export default function UiShowcase() {
  return (
    <>
      <Head>
        <title>UI kit, Open Chess</title>
        <meta name="robots" content="noindex" />
      </Head>
      <Columns>
        <Showcase mode="light" />
        <Showcase mode="dark" />
      </Columns>
    </>
  );
}
